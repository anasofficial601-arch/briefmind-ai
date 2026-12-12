import { GoogleGenAI, ThinkingLevel, Type, type Schema } from "@google/genai";
import {
  buildDeterministicBrief,
  type GenerateBriefInput,
} from "@/lib/ai/generateBrief";
import type { BriefAiModel } from "@/types/database";

export type { BriefAiModel };

export interface StructuredBriefResult {
  summary: string;
  deliverables: string[];
  estimated_timeline: string;
  aiModel: BriefAiModel;
}

const GEMINI_MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
] as const;

const BRIEF_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description:
        "A crisp 2-3 sentence executive brief tailored to the client, category, tone, and project goal.",
    },
    deliverables: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      minItems: "5",
      maxItems: "5",
      description:
        "Exactly 5 specific, actionable project deliverables written as concise strings.",
    },
    estimated_timeline: {
      type: Type.STRING,
      description: 'Realistic delivery timeline string (e.g. "2–3 Weeks", "4–6 Weeks").',
    },
  },
  required: ["summary", "deliverables", "estimated_timeline"],
  propertyOrdering: ["summary", "deliverables", "estimated_timeline"],
};

const SYSTEM_INSTRUCTION =
  "You are a senior creative director and technical product strategist at BriefMind AI. " +
  "Generate a tailored, concrete project brief grounded strictly in the provided project title, client/brand, category, tone, and goal. " +
  "Write summary as 2-3 crisp, non-generic sentences matching the requested tone. " +
  "Provide exactly 5 specific, actionable project deliverables (no numbering prefixes like '1.'). " +
  "Provide a realistic estimated_timeline string such as '2–3 Weeks' or '6–8 Weeks'.";

function parseGeminiResponse(
  rawText: string | undefined
): Omit<StructuredBriefResult, "aiModel"> | null {
  if (!rawText) return null;

  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const summary =
      typeof parsed.summary === "string" ? parsed.summary.trim() : "";
    const estimatedTimeline =
      typeof parsed.estimated_timeline === "string"
        ? parsed.estimated_timeline.trim()
        : "";
    const deliverables = Array.isArray(parsed.deliverables)
      ? parsed.deliverables
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.replace(/^\d+[.)]\s*/, "").trim())
          .filter(Boolean)
          .slice(0, 5)
      : [];

    if (!summary || !estimatedTimeline || deliverables.length === 0) {
      return null;
    }

    return {
      summary,
      deliverables,
      estimated_timeline: estimatedTimeline,
    };
  } catch {
    return null;
  }
}

/**
 * Server-only helper that synthesizes a structured project brief with Google Gemini
 * (`gemini-3.5-flash-lite` primary, `gemini-3.8-flash` retry fallback) and falls back
 * gracefully to a deterministic generator if GEMINI_API_KEY is missing or rate-limited.
 */
export async function generateStructuredBrief({
  title,
  clientName,
  category,
  tone,
  goal,
}: GenerateBriefInput): Promise<StructuredBriefResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return {
      ...buildDeterministicBrief({ title, clientName, category, tone, goal }),
      aiModel: "fallback",
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  const prompt = [
    `Project Title: ${title}`,
    `Client / Brand: ${clientName}`,
    `Category: ${category}`,
    `Requested Tone: ${tone}`,
    `Project Goal: ${goal}`,
  ].join("\n");

  for (const model of GEMINI_MODEL_CANDIDATES) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.4,
          responseMimeType: "application/json",
          responseSchema: BRIEF_RESPONSE_SCHEMA,
          ...(model === "gemini-3.8-flash"
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          abortSignal: AbortSignal.timeout(10000),
        },
      });

      const structured = parseGeminiResponse(response.text);
      if (structured) {
        return {
          ...structured,
          aiModel: model,
        };
      }
    } catch (error) {
      console.warn(
        `[BriefMind AI] Gemini model "${model}" failed; trying next fallback.`,
        error instanceof Error ? error.message : error
      );
    }
  }

  return {
    ...buildDeterministicBrief({ title, clientName, category, tone, goal }),
    aiModel: "fallback",
  };
}

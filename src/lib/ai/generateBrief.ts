export interface GenerateBriefInput {
  title: string;
  clientName: string;
  category: string;
  tone: string;
  goal: string;
}

export interface GeneratedBriefContent {
  summary: string;
  deliverables: string[];
  estimated_timeline: string;
  provider: "openai" | "deterministic";
}

interface CategoryBlueprint {
  timeline: string;
  focusArea: string;
  deliverables: (input: GenerateBriefInput, normalizedGoal: string) => string[];
}

const CATEGORY_BLUEPRINTS: Record<string, CategoryBlueprint> = {
  "SaaS MVP": {
    timeline: "6–8 Weeks",
    focusArea: "core multi-tenant product architecture, authentication, and core user workflows",
    deliverables: ({ clientName, title }, goal) => [
      `Product architecture & Postgres data schema tailored for ${clientName}'s ${title} MVP`,
      "Multi-user authentication, workspace onboarding, and role-based access control",
      `Core end-to-end user workflow engineered to ${goal}`,
      "Interactive SaaS dashboard UI with responsive design system and empty/error states",
      "Production deployment pipeline, telemetry instrumentation, and QA launch checklist",
    ],
  },
  "Landing Page": {
    timeline: "2–3 Weeks",
    focusArea: "high-clarity messaging hierarchy, visual storytelling, and conversion architecture",
    deliverables: ({ clientName, title }, goal) => [
      `Conversion copywriting & above-the-fold positioning narrative for ${clientName}`,
      `Custom dark/light visual design system and hero showcase for ${title}`,
      `Interactive product walkthrough and social-proof sections built to ${goal}`,
      "Lead-capture form integration, analytics events, and CRM webhook routing",
      "Core Web Vitals optimization, technical SEO metadata, and mobile polish",
    ],
  },
  "AI Automation": {
    timeline: "4–5 Weeks",
    focusArea: "deterministic workflow orchestration, prompt reliability, and human-in-the-loop controls",
    deliverables: ({ clientName, title }, goal) => [
      `Workflow audit & structured LLM pipeline specification for ${clientName}`,
      `Prompt engineering, JSON schema validation, and fallback guardrails for ${title}`,
      `Automated trigger/webhook integration engineered to ${goal}`,
      "Human-in-the-loop review queue with status approvals and audit logging",
      "Latency monitoring, rate-limit protection, and operator runbook documentation",
    ],
  },
  "Brand Campaign": {
    timeline: "4–6 Weeks",
    focusArea: "cohesive creative direction, multi-channel assets, and launch sequencing",
    deliverables: ({ clientName, title }, goal) => [
      `Campaign creative strategy, voice pillars, and messaging playbook for ${clientName}`,
      `Hero visual identity kit and modular social/display templates for ${title}`,
      `Multi-channel rollout calendar and ad copy variants designed to ${goal}`,
      "Dedicated campaign landing experience with UTM attribution tracking",
      "Post-launch performance scorecard and creative iteration recommendations",
    ],
  },
  "Mobile App": {
    timeline: "6–8 Weeks",
    focusArea: "thumb-friendly navigation, offline resilience, and native-feeling interactions",
    deliverables: ({ clientName, title }, goal) => [
      `Mobile user journey map & interactive Figma prototype for ${clientName}`,
      `Cross-platform component library and gesture navigation for ${title}`,
      `Authenticated API sync, push notifications, and core screens built to ${goal}`,
      "Device-matrix QA testing across iOS and Android viewports",
      "App Store & Play Store submission assets, privacy review, and release rollout",
    ],
  },
};

function cleanGoalPhrase(goal: string): string {
  const trimmed = goal.trim().replace(/[.!?\s]+$/, "");
  if (!trimmed) return "deliver measurable business impact";
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

function cleanGoalSentence(goal: string): string {
  const trimmed = goal.trim().replace(/[.!?\s]+$/, "");
  if (!trimmed) return "Deliver measurable business impact";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function buildToneNarrative(
  input: GenerateBriefInput,
  focusArea: string
): string {
  const goalSentence = cleanGoalSentence(input.goal);
  const goalPhrase = cleanGoalPhrase(input.goal);

  switch (input.tone) {
    case "Technical & Detailed":
      return `${input.title} for ${input.clientName} establishes an engineering-led ${input.category} delivery plan centered on ${focusArea}. The primary system objective is to ${goalPhrase} through modular implementation phases, clear acceptance criteria, and verifiable quality gates. Scope spans architecture alignment, iterative delivery milestones, instrumentation, and production readiness validation.`;

    case "Bold & Conversion-Focused":
      return `${input.title} positions ${input.clientName} for breakout momentum with a high-impact ${input.category} initiative focused on ${focusArea}. Designed around a single North Star—${goalSentence.toLowerCase()}—this engagement prioritizes speed-to-value, sharp user-facing differentiation, and measurable conversion lift across every touchpoint.`;

    case "Executive & Crisp":
    default:
      return `${input.title} aligns ${input.clientName} around a focused ${input.category} execution roadmap built on ${focusArea}. The engagement directly targets the core objective: ${goalSentence}. Each milestone is structured for rapid stakeholder review, transparent scope boundaries, and predictable delivery.`;
  }
}

export function buildDeterministicBrief(
  input: GenerateBriefInput
): GeneratedBriefContent {
  const blueprint = CATEGORY_BLUEPRINTS[input.category] ?? {
    timeline: "4–6 Weeks",
    focusArea: "structured scope definition, rapid iteration, and measurable outcomes",
    deliverables: ({ clientName, title }: GenerateBriefInput, goal: string) => [
      `Discovery synthesis & project charter for ${clientName}'s ${title}`,
      `Core architecture and milestone execution roadmap built to ${goal}`,
      "Design & implementation review checkpoints with stakeholder sign-off",
      "Production QA verification, analytics instrumentation, and launch handoff",
    ],
  };

  const normalizedGoal = cleanGoalPhrase(input.goal);

  return {
    summary: buildToneNarrative(input, blueprint.focusArea),
    deliverables: blueprint.deliverables(input, normalizedGoal),
    estimated_timeline: blueprint.timeline,
    provider: "deterministic",
  };
}

function parseOpenAiPayload(rawContent: string): Omit<GeneratedBriefContent, "provider"> | null {
  try {
    const parsed = JSON.parse(rawContent) as Record<string, unknown>;
    const summary =
      typeof parsed.summary === "string" ? parsed.summary.trim() : "";
    const estimatedTimeline =
      typeof parsed.estimated_timeline === "string"
        ? parsed.estimated_timeline.trim()
        : "";
    const deliverables = Array.isArray(parsed.deliverables)
      ? parsed.deliverables
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, 5)
      : [];

    if (!summary || !estimatedTimeline || deliverables.length < 4) {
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

export async function generateBriefContent(
  input: GenerateBriefInput
): Promise<GeneratedBriefContent> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  if (!apiKey) {
    return buildDeterministicBrief(input);
  }

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.5,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'You are a senior creative and technical project strategist. Return strictly valid JSON with keys: "summary" (2-3 concise sentences matching the requested tone), "deliverables" (array of 4 to 5 concrete, tailored deliverable strings), and "estimated_timeline" (e.g. "4–6 Weeks").',
          },
          {
            role: "user",
            content: JSON.stringify({
              title: input.title,
              clientName: input.clientName,
              category: input.category,
              tone: input.tone,
              goal: input.goal,
            }),
          },
        ],
      }),
    });

    if (!response.ok) {
      return buildDeterministicBrief(input);
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) {
      return buildDeterministicBrief(input);
    }

    const parsed = parseOpenAiPayload(content);
    if (!parsed) {
      return buildDeterministicBrief(input);
    }

    return {
      ...parsed,
      provider: "openai",
    };
  } catch {
    return buildDeterministicBrief(input);
  }
}

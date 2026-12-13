"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock3,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Loader2,
  Lock,
  Mail,
  User,
} from "lucide-react";
import BrandMark from "@/components/BrandMark";
import { createClient } from "@/lib/supabase/client";

type AuthMode = "signin" | "signup";

const BRIEF_PREVIEW_DELIVERABLES = [
  "Brand Strategy & Messaging Matrix",
  "Interactive Launch Landing System",
  "Design Tokens & Component Kit",
] as const;

const WORKSPACE_HIGHLIGHTS = [
  {
    icon: FileText,
    label: "10-second brief structuring",
  },
  {
    icon: Layers,
    label: "Versioned approval workflows",
  },
] as const;

const INPUT_BASE_CLASS =
  "w-full rounded-md border border-[#E4E4E7] bg-white pl-9 py-2 text-sm text-[#09090B] placeholder:text-[#71717A] transition-colors focus:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/20 disabled:opacity-60";

export default function LoginPage() {
  const router = useRouter();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMessage(null);
    setNoticeMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setNoticeMessage(null);

    const normalizedEmail = email.trim();
    if (!normalizedEmail || !password) {
      setErrorMessage("Please enter both your email address and password.");
      return;
    }

    if (mode === "signup" && password.length < 6) {
      setErrorMessage("Password must be at least 6 characters long.");
      return;
    }

    setIsLoading(true);

    try {
      const supabase = createClient();

      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (error) {
          setErrorMessage(error.message);
          return;
        }

        router.push("/dashboard");
        router.refresh();
        return;
      }

      const trimmedFullName = fullName.trim();
      const trimmedWorkspaceName = workspaceName.trim();

      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            ...(trimmedFullName ? { full_name: trimmedFullName } : {}),
            ...(trimmedWorkspaceName
              ? { workspace_name: trimmedWorkspaceName }
              : {}),
          },
        },
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      if (data.session) {
        router.push("/dashboard");
        router.refresh();
        return;
      }

      setNoticeMessage(
        "Account created! Check your email inbox to confirm your address, then sign in."
      );
      setMode("signin");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to authenticate right now. Please try again.";
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full bg-white text-[#09090B]">
      {/* Left editorial showcase panel */}
      <section className="relative hidden lg:flex lg:w-[52%] flex-col justify-between border-r border-[#E4E4E7] bg-[#F4F4F5] p-10 xl:p-14 overflow-hidden">
        {/* Subtle grid pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(24,24,27,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(24,24,27,0.045)_1px,transparent_1px)] bg-[length:36px_36px]"
        />

        {/* Brand logo */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-8" />
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-semibold tracking-tight text-[#09090B]">
                BriefMind AI
              </span>
              <span className="rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                Workspace
              </span>
            </div>
          </div>
        </div>

        {/* Hero tagline + crisp brief preview card */}
        <div className="relative z-10 my-auto py-10 space-y-8 max-w-xl">
          <div className="space-y-3.5">
            <div className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs font-medium text-[#52525B] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
              <span>Structured Client Brief Workspace</span>
            </div>

            <h1 className="font-display text-3xl xl:text-[2.35rem] font-semibold leading-[1.14] tracking-tight text-[#09090B]">
              Turn rough client ideas into structured project briefs in seconds
            </h1>

            <p className="text-sm xl:text-[15px] leading-relaxed text-[#52525B] max-w-lg">
              Transform scattered Slack threads, discovery notes, and call
              summaries into review-ready project briefs with clear scope,
              deliverables, and approval workflows.
            </p>
          </div>

          {/* Crisp white brief preview card */}
          <div className="rounded-lg border border-[#E4E4E7] bg-white p-5 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_-12px_rgba(0,0,0,0.08)]">
            <div className="flex items-start justify-between gap-4 border-b border-[#E4E4E7] pb-3.5">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-medium text-[#2563EB] tabular-nums">
                    BRF-042
                  </span>
                  <span className="text-[#71717A] text-xs">·</span>
                  <span className="font-mono text-[11px] text-[#52525B]">
                    Acme Studio
                  </span>
                </div>
                <h2 className="font-display text-base font-semibold text-[#09090B]">
                  Q3 Brand Refresh &amp; Web Launch
                </h2>
              </div>

              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Approved
              </span>
            </div>

            <div className="space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                Objective
              </p>
              <p className="text-xs leading-relaxed text-[#52525B]">
                Reposition Acme Studio for enterprise design teams with a
                high-converting launch site and unified visual language.
              </p>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                Key Deliverables
              </p>
              <div className="flex flex-wrap gap-1.5">
                {BRIEF_PREVIEW_DELIVERABLES.map((item) => (
                  <span
                    key={item}
                    className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 text-[11px] text-[#09090B]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2.5 border-t border-[#E4E4E7] text-[11px] text-[#52525B]">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
                  <span className="font-mono tabular-nums">4 wks</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
                  <span className="tabular-nums">Generated in 8.6s</span>
                </span>
              </div>

              <div className="flex items-center -space-x-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white bg-[#F4F4F5] font-mono text-[10px] font-medium text-[#09090B]">
                  AL
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white bg-[#E4E4E7] font-mono text-[10px] font-medium text-[#09090B]">
                  MK
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom capability bar */}
        <div className="relative z-10 flex items-center justify-between border-t border-[#E4E4E7] pt-5 text-xs text-[#52525B]">
          <div className="flex items-center gap-5">
            {WORKSPACE_HIGHLIGHTS.map(({ icon: Icon, label }) => (
              <span key={label} className="inline-flex items-center gap-1.5">
                <Icon className="h-3.5 w-3.5 text-[#52525B]" strokeWidth={1.75} />
                {label}
              </span>
            ))}
          </div>
          <span className="font-mono text-[11px] text-[#71717A]">
            Row-level isolated · Supabase RLS
          </span>
        </div>
      </section>

      {/* Right auth panel */}
      <main className="relative flex flex-1 flex-col items-center justify-center bg-white p-5 sm:p-10">
        <div className="w-full max-w-[400px] space-y-6">
          {/* Mobile brand header */}
          <div className="flex lg:hidden items-center justify-center gap-2.5">
            <BrandMark className="h-7 w-7" />
            <span className="font-display text-base font-semibold tracking-tight text-[#09090B]">
              BriefMind AI
            </span>
          </div>

          <div className="rounded-lg border border-[#E4E4E7] bg-white p-6 sm:p-8 space-y-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            {/* Heading */}
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold tracking-tight text-[#09090B]">
                {mode === "signin"
                  ? "Sign in to BriefMind"
                  : "Create your workspace"}
              </h2>
              <p className="text-xs sm:text-sm text-[#52525B]">
                {mode === "signin"
                  ? "Access your team briefs and approval pipeline."
                  : "Set up your BriefMind AI workspace in seconds."}
              </p>
            </div>

            {/* Segmented Sign In / Create Account Tab Switcher */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 rounded-md border border-[#E4E4E7] bg-[#F4F4F5] p-1"
            >
              {(
                [
                  { id: "signin", label: "Sign In" },
                  { id: "signup", label: "Create Account" },
                ] as const
              ).map((tab) => {
                const isActive = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => switchMode(tab.id)}
                    className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      isActive
                        ? "text-[#09090B]"
                        : "text-[#52525B] hover:text-[#09090B]"
                    }`}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId="auth-tab-indicator"
                        transition={{
                          type: "spring",
                          stiffness: 420,
                          damping: 34,
                        }}
                        className="absolute inset-0 rounded-[5px] bg-white border border-[#E4E4E7] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                      />
                    ) : null}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Inline status / error alerts */}
            {errorMessage ? (
              <div
                role="alert"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" strokeWidth={1.75} />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
            ) : null}

            {noticeMessage ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" strokeWidth={1.75} />
                <span className="leading-relaxed">{noticeMessage}</span>
              </div>
            ) : null}

            {/* Auth Form */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <AnimatePresence initial={false}>
                {mode === "signup" ? (
                  <motion.div
                    key="signup-fields"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className="space-y-4 overflow-hidden px-0.5 -mx-0.5 py-0.5 -my-0.5"
                  >
                    <div className="space-y-1.5">
                      <label
                        htmlFor="full-name"
                        className="flex items-center justify-between text-xs font-medium text-[#09090B]"
                      >
                        <span>Full Name</span>
                        <span className="font-mono text-[10px] text-[#71717A]">
                          Optional
                        </span>
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" strokeWidth={1.75} />
                        <input
                          id="full-name"
                          name="fullName"
                          type="text"
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Maya Lin"
                          disabled={isLoading}
                          className={`${INPUT_BASE_CLASS} pr-3.5`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="workspace-name"
                        className="flex items-center justify-between text-xs font-medium text-[#09090B]"
                      >
                        <span>Workspace Name</span>
                        <span className="font-mono text-[10px] text-[#71717A]">
                          Optional
                        </span>
                      </label>
                      <div className="relative">
                        <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" strokeWidth={1.75} />
                        <input
                          id="workspace-name"
                          name="workspaceName"
                          type="text"
                          autoComplete="organization"
                          value={workspaceName}
                          onChange={(e) => setWorkspaceName(e.target.value)}
                          placeholder="Northstar Creative"
                          disabled={isLoading}
                          className={`${INPUT_BASE_CLASS} pr-3.5`}
                        />
                      </div>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="block text-xs font-medium text-[#09090B]"
                >
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" strokeWidth={1.75} />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@studio.com"
                    disabled={isLoading}
                    className={`${INPUT_BASE_CLASS} pr-3.5`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="password"
                  className="block text-xs font-medium text-[#09090B]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" strokeWidth={1.75} />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete={
                      mode === "signin" ? "current-password" : "new-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === "signin"
                        ? "Enter your password"
                        : "Minimum 6 characters"
                    }
                    disabled={isLoading}
                    className={`${INPUT_BASE_CLASS} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#09090B] transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="group relative flex w-full items-center justify-center gap-2 rounded-md bg-[#18181B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#27272A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-65 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>
                      {mode === "signin"
                        ? "Signing in..."
                        : "Creating account..."}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {mode === "signin" ? "Sign In" : "Create Account"}
                    </span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
                  </>
                )}
              </button>
            </form>

            {/* Helper note */}
            <div className="border-t border-[#E4E4E7] pt-4 text-center">
              <p className="text-xs text-[#52525B]">
                Need a workspace?{" "}
                <button
                  type="button"
                  onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
                  className="font-medium text-[#2563EB] hover:text-[#1D4ED8] underline decoration-[#2563EB]/30 underline-offset-4 transition-colors cursor-pointer"
                >
                  {mode === "signin" ? "Create an account" : "Sign in instead"}
                </button>
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

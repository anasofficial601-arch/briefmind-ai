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
  Layers,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User,
  Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type AuthMode = "signin" | "signup";

const BRIEF_PREVIEW_DELIVERABLES = [
  "Brand Strategy & Messaging Matrix",
  "Interactive Launch Landing System",
  "Design Tokens & Component Kit",
] as const;

const WORKSPACE_HIGHLIGHTS = [
  {
    icon: Zap,
    label: "10-second AI structuring",
  },
  {
    icon: Layers,
    label: "Versioned approval workflows",
  },
] as const;

const INPUT_BASE_CLASS =
  "w-full rounded-xl border border-border bg-input pl-9 py-2.5 text-sm text-foreground placeholder:text-subtle transition-colors focus:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 disabled:opacity-60";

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
    <div className="relative flex min-h-screen w-full bg-canvas text-foreground overflow-hidden">
      {/* Left ambient showcase panel (hidden on mobile) */}
      <section className="relative hidden lg:flex lg:w-[52%] flex-col justify-between border-r border-border bg-canvas p-10 xl:p-14 overflow-hidden">
        {/* Ambient radial glow + subtle precision grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_18%_12%,rgba(99,102,241,0.22),transparent_65%),radial-gradient(ellipse_60%_50%_at_85%_85%,rgba(139,92,246,0.18),transparent_60%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[length:44px_44px] [mask-image:radial-gradient(ellipse_85%_85%_at_50%_45%,#000_55%,transparent_100%)]"
        />

        {/* Brand logo */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent-violet text-white shadow-lg shadow-accent/25 ring-1 ring-white/15">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div className="flex items-center gap-2.5">
              <span className="font-display text-lg font-semibold tracking-tight text-foreground">
                BriefMind AI
              </span>
              <span className="rounded-md border border-border bg-surface/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                Workspace
              </span>
            </div>
          </div>
        </div>

        {/* Hero tagline + floating preview card */}
        <div className="relative z-10 my-auto py-10 space-y-8 max-w-xl">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 px-3 py-1 text-xs font-medium text-muted backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_rgba(99,102,241,0.9)]" />
              <span>AI Creative &amp; Project Brief Engine</span>
            </div>

            <h1 className="font-display text-3xl xl:text-[2.35rem] font-semibold leading-[1.15] tracking-tight text-foreground">
              Turn rough client ideas into structured project briefs in 10
              seconds
            </h1>

            <p className="text-sm xl:text-[15px] leading-relaxed text-muted max-w-lg">
              Transform scattered Slack threads, discovery notes, and voice
              dumps into crisp, review-ready creative briefs with clear scope,
              deliverables, and approval workflows.
            </p>
          </div>

          {/* Floating generated brief preview card */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="relative"
          >
            <div
              aria-hidden="true"
              className="absolute -inset-px rounded-2xl bg-gradient-to-b from-accent/35 via-accent-violet/15 to-transparent blur-[1px]"
            />
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{
                duration: 6,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="relative surface-card rounded-2xl p-5 space-y-4 backdrop-blur-md"
            >
              {/* Card top row */}
              <div className="flex items-start justify-between gap-4 border-b border-border pb-3.5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-accent-hover">
                      BRF-042
                    </span>
                    <span className="text-subtle text-xs">·</span>
                    <span className="font-mono text-[11px] text-muted">
                      Acme Studio
                    </span>
                  </div>
                  <h2 className="font-display text-base font-semibold text-foreground">
                    Q3 Brand Refresh &amp; Web Launch
                  </h2>
                </div>

                <span className="badge-approved inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                  <CheckCircle2 className="h-3 w-3" />
                  Approved
                </span>
              </div>

              {/* Objective */}
              <div className="space-y-1.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-subtle">
                  Objective
                </p>
                <p className="text-xs leading-relaxed text-muted">
                  Reposition Acme Studio for enterprise design teams with a
                  high-converting interactive launch site and unified visual
                  language.
                </p>
              </div>

              {/* Deliverables */}
              <div className="space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-subtle">
                  Key Deliverables
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {BRIEF_PREVIEW_DELIVERABLES.map((item) => (
                    <span
                      key={item}
                      className="rounded-md border border-border bg-input px-2.5 py-1 text-[11px] text-foreground/90"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              {/* Meta footer */}
              <div className="flex items-center justify-between pt-2 border-t border-border text-[11px] text-muted">
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-subtle" />
                    <span className="font-mono">4 wks</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="h-3.5 w-3.5 text-review" />
                    <span>Generated in 8.6s</span>
                  </span>
                </div>

                <div className="flex items-center -space-x-1.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-surface bg-accent/25 font-mono text-[10px] font-medium text-indigo-200">
                    AL
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-surface bg-accent-violet/25 font-mono text-[10px] font-medium text-violet-200">
                    MK
                  </span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* Bottom capability bar */}
        <div className="relative z-10 flex items-center justify-between border-t border-border pt-5 text-xs text-muted">
          <div className="flex items-center gap-5">
            {WORKSPACE_HIGHLIGHTS.map(({ icon: Icon, label }) => (
              <span key={label} className="inline-flex items-center gap-1.5">
                <Icon className="h-3.5 w-3.5 text-accent-hover" />
                {label}
              </span>
            ))}
          </div>
          <span className="font-mono text-[11px] text-subtle">
            SOC2-ready · Supabase RLS
          </span>
        </div>
      </section>

      {/* Right auth panel */}
      <main className="relative flex flex-1 flex-col items-center justify-center p-6 sm:p-10">
        {/* Subtle mobile ambient top glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(99,102,241,0.16),transparent)] lg:hidden"
        />

        <div className="relative z-10 w-full max-w-[420px] space-y-6">
          {/* Mobile brand header */}
          <div className="flex lg:hidden items-center justify-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-accent-violet text-white shadow-md shadow-accent/25">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-semibold tracking-tight text-foreground">
              BriefMind AI
            </span>
          </div>

          <div className="surface-card rounded-2xl p-6 sm:p-8 space-y-6">
            {/* Heading */}
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
                {mode === "signin"
                  ? "Welcome back"
                  : "Create your workspace"}
              </h2>
              <p className="text-xs sm:text-sm text-muted">
                {mode === "signin"
                  ? "Sign in to access your team briefs and AI workspace."
                  : "Set up your BriefMind AI account in seconds."}
              </p>
            </div>

            {/* Segmented Sign In / Create Account Tab Switcher */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 rounded-xl border border-border bg-input p-1"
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
                    className={`relative rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      isActive
                        ? "text-foreground"
                        : "text-muted hover:text-foreground"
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
                        className="absolute inset-0 rounded-lg bg-surface-active border border-border shadow-sm"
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
                className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
            ) : null}

            {noticeMessage ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-approved mt-0.5" />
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
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="space-y-4 overflow-hidden px-0.5 -mx-0.5 py-0.5 -my-0.5"
                  >
                    <div className="space-y-1.5">
                      <label
                        htmlFor="full-name"
                        className="flex items-center justify-between text-xs font-medium text-foreground/90"
                      >
                        <span>Full Name</span>
                        <span className="font-mono text-[10px] text-subtle">
                          Optional
                        </span>
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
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
                        className="flex items-center justify-between text-xs font-medium text-foreground/90"
                      >
                        <span>Workspace Name</span>
                        <span className="font-mono text-[10px] text-subtle">
                          Optional
                        </span>
                      </label>
                      <div className="relative">
                        <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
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
                  className="block text-xs font-medium text-foreground/90"
                >
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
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
                  className="block text-xs font-medium text-foreground/90"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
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
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-subtle hover:text-foreground transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="group relative flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-violet px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-accent/25 transition-all hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-65 cursor-pointer"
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
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>

            {/* Helper note */}
            <div className="border-t border-border pt-4 text-center">
              <p className="text-xs text-muted">
                Sign in with Demo Account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("signup")}
                  className="font-medium text-accent-hover hover:text-indigo-300 underline decoration-accent/40 underline-offset-4 transition-colors cursor-pointer"
                >
                  Create your own in 3 seconds
                </button>
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

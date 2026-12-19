import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2, Sparkles, BookOpen, Languages, Target } from "lucide-react";
import { curriculumApi } from "../api/client";
import {
  LANGUAGE_OPTIONS,
  type AcademicStream,
  type LearningLevel,
  type PreferredLanguage,
  type Subject,
} from "../api/types";
import { AppearanceMenu } from "../components/AppearanceMenu";
import { GyaanaGuruLogo, HandDrawnUnderline } from "../components/GyaanaIcons";
import { useAuth } from "../context/AuthContext";

export function AuthOnboardingPage() {
  const {
    needsOnboarding,
    grades,
    health,
    backendError,
    login,
    register,
    createStudentProfile,
    startDemoStudent,
    startDemoWithProgress,
    logout,
    user,
  } = useAuth();

  const [tab, setTab] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Onboarding state
  const [displayName, setDisplayName] = useState(user?.full_name ?? "");
  const [gradeId, setGradeId] = useState("");
  const [stream, setStream] = useState<AcademicStream>("science");
  const [language, setLanguage] = useState<PreferredLanguage>("en");
  const [level, setLevel] = useState<LearningLevel>("intermediate");
  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [availableSubjects, setAvailableSubjects] = useState<Subject[]>([]);
  const [goals, setGoals] = useState("Build strong conceptual mastery for NEB exams");

  useEffect(() => {
    if (user?.full_name && !displayName) {
      setDisplayName(user.full_name);
    }
  }, [user, displayName]);

  useEffect(() => {
    if (!gradeId && grades.length > 0) {
      const g11 = grades.find((g) => g.grade_number === 11) ?? grades[0];
      setGradeId(g11.id);
      setStream(g11.available_streams.includes("science") ? "science" : g11.available_streams[0]);
    }
  }, [grades, gradeId]);

  const activeGrade = grades.find((g) => g.id === gradeId);

  useEffect(() => {
    if (!gradeId || !activeGrade) return;
    if (!activeGrade.available_streams.includes(stream)) {
      setStream(activeGrade.available_streams[0]);
      return;
    }
    let active = true;
    curriculumApi
      .subjects({ grade_id: gradeId, stream })
      .then((list) => {
        if (!active) return;
        setAvailableSubjects(list);
        setSubjectIds(list.slice(0, 2).map((s) => s.id));
      })
      .catch(() => {
        if (active) setAvailableSubjects([]);
      });
    return () => {
      active = false;
    };
  }, [gradeId, stream, activeGrade]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (tab === "login") {
        await login(email.trim(), password);
      } else {
        await register(email.trim(), password, fullName.trim() || undefined);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async (mode: "g12" | "g11" | "fresh") => {
    setBusy(true);
    setError(null);
    try {
      if (mode === "g12") {
        await startDemoWithProgress(12);
      } else if (mode === "g11") {
        await startDemoWithProgress(11);
      } else {
        await startDemoStudent();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not launch demo student.");
    } finally {
      setBusy(false);
    }
  };

  const handleOnboardingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!gradeId) {
      setError("Please select your grade.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createStudentProfile({
        display_name: displayName.trim(),
        grade_id: gradeId,
        stream,
        subject_ids: subjectIds,
        preferred_language: language,
        learning_level: level,
        academic_goals: goals
          .split("\n")
          .map((g) => g.trim())
          .filter(Boolean),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save student profile.");
    } finally {
      setBusy(false);
    }
  };

  const toggleSubject = (id: string) => {
    setSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="min-h-screen bg-background gyaana-hero-glow flex flex-col lg:flex-row">
      {/* Left editorial overview panel */}
      <div className="hidden lg:flex lg:w-[46%] relative overflow-hidden p-12 xl:p-16 flex-col justify-between border-r border-outline-variant/60 bg-surface/40 backdrop-blur-sm">
        <div className="pointer-events-none absolute -top-24 -left-20 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute bottom-10 -right-16 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />

        <div className="relative">
          <Link to="/" className="inline-flex items-center mb-14">
            <GyaanaGuruLogo className="w-11 h-11" showWordmark />
          </Link>

          <h1 className="font-display text-4xl xl:text-5xl font-extrabold tracking-tight leading-[1.12] text-on-surface mb-5">
            Understand the{" "}
            <span className="relative inline-block text-primary">
              why
              <HandDrawnUnderline className="absolute -bottom-1.5 left-0 text-accent/90" />
            </span>
            ,
            <br />
            not just the final answer.
          </h1>
          <p className="font-editorial text-lg text-on-surface-variant leading-relaxed max-w-md mb-10">
            An adaptive bilingual study companion for Nepali students preparing for SEE and NEB Grade 11–12 examinations.
          </p>

          <div className="space-y-4 max-w-md">
            <div className="flex items-start gap-3.5 rounded-2xl border border-outline-variant/70 bg-surface/80 p-4 shadow-sm">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-subtle text-accent border border-accent/20">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display text-sm font-bold text-on-surface">
                  Learn Mode &amp; Solve Mode
                </div>
                <div className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                  Switch between patient Socratic hints and complete step-by-step derivations.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3.5 rounded-2xl border border-outline-variant/70 bg-surface/80 p-4 shadow-sm">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary border border-primary/15">
                <Languages className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display text-sm font-bold text-on-surface">
                  English, नेपाली &amp; Mixed Support
                </div>
                <div className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                  Explanations preserve formulas, SI units, and Devanagari clarity.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3.5 rounded-2xl border border-outline-variant/70 bg-surface/80 p-4 shadow-sm">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-container/70 text-on-warning-container border border-warning/25">
                <Target className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display text-sm font-bold text-on-surface">
                  Weakness Detection &amp; Practice
                </div>
                <div className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                  Adaptive quizzes pinpoint conceptual gaps and prerequisite topics.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative inline-flex items-center gap-2 self-start rounded-full border border-outline-variant/80 bg-surface/85 px-3.5 py-1.5 text-xs font-medium text-on-surface-variant shadow-sm">
          <span
            className={`h-2 w-2 rounded-full ${
              health?.ai_provider === "gemini" ? "bg-success animate-pulse" : "bg-warning"
            }`}
          />
          {health
            ? `Backend online · ${health.ai_provider === "gemini" ? "Google Gemini" : "Offline Mock AI"} · v${health.version}`
            : "Connecting to Gyaana backend..."}
        </div>
      </div>

      {/* Right form panel */}
      <div className="relative flex-1 flex items-center justify-center p-6 sm:p-10">
        {!needsOnboarding && (
          <Link
            to="/"
            className="absolute top-5 left-5 inline-flex items-center gap-1.5 rounded-full border border-outline-variant/80 bg-surface/90 px-3.5 py-1.5 text-xs font-semibold text-on-surface-variant hover:text-primary shadow-sm transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to overview
          </Link>
        )}
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <AppearanceMenu />
        </div>
        <div className="w-full max-w-md pt-10 lg:pt-0">
          <div className="flex lg:hidden items-center justify-center mb-8">
            <GyaanaGuruLogo className="w-10 h-10" showWordmark />
          </div>

          {backendError && (
            <div className="mb-4 rounded-2xl border border-error/30 bg-error-container text-on-error-container px-4 py-3 text-sm">
              <div className="font-bold mb-0.5">Backend connection issue</div>
              <div className="text-xs">{backendError}</div>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-2xl border border-error/30 bg-error-container text-on-error-container px-4 py-2.5 text-sm">
              {error}
            </div>
          )}

          {needsOnboarding ? (
            <div className="rounded-3xl bg-surface/95 border border-outline-variant/85 p-7 sm:p-8 shadow-md">
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-on-surface mb-1">
                Complete your study profile
              </h2>
              <p className="font-editorial text-sm text-on-surface-variant mb-6">
                Gyaana uses your NEB grade, stream, and language to personalize every explanation.
              </p>

              <form onSubmit={handleOnboardingSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1.5">
                    Display name
                  </label>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., Aarav Shrestha"
                    className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-4 py-2.5 text-sm focus:border-secondary focus:ring-secondary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1.5">
                      Grade
                    </label>
                    <select
                      value={gradeId}
                      onChange={(e) => setGradeId(e.target.value)}
                      className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-3.5 py-2.5 text-sm focus:border-secondary focus:ring-secondary"
                    >
                      {grades.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1.5">
                      Stream
                    </label>
                    <select
                      value={stream}
                      onChange={(e) => setStream(e.target.value as AcademicStream)}
                      className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-3.5 py-2.5 text-sm capitalize focus:border-secondary focus:ring-secondary"
                    >
                      {(activeGrade?.available_streams ?? ["science"]).map((s) => (
                        <option key={s} value={s} className="capitalize">
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1.5">
                      Language
                    </label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as PreferredLanguage)}
                      className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-3.5 py-2.5 text-sm focus:border-secondary focus:ring-secondary"
                    >
                      {LANGUAGE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1.5">
                      Learning level
                    </label>
                    <select
                      value={level}
                      onChange={(e) => setLevel(e.target.value as LearningLevel)}
                      className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-3.5 py-2.5 text-sm focus:border-secondary focus:ring-secondary"
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1.5">
                    Subjects
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {availableSubjects.map((s) => {
                      const active = subjectIds.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleSubject(s.id)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                            active
                              ? "bg-primary text-on-primary border-primary shadow-sm"
                              : "bg-surface text-on-surface border-outline-variant hover:bg-surface-container"
                          }`}
                        >
                          {s.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1.5">
                    Academic goal
                  </label>
                  <input
                    value={goals}
                    onChange={(e) => setGoals(e.target.value)}
                    className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-4 py-2.5 text-sm focus:border-secondary focus:ring-secondary"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary text-on-primary px-5 py-3 text-sm font-bold hover:bg-secondary disabled:opacity-60 shadow-sm transition-all cursor-pointer"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Start studying
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full text-xs font-medium text-on-surface-variant hover:text-on-surface py-1 cursor-pointer"
                >
                  Sign out and switch account
                </button>
              </form>
            </div>
          ) : (
            <div className="rounded-3xl bg-surface/95 border border-outline-variant/85 p-7 sm:p-8 shadow-md">
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-on-surface mb-1">
                {tab === "login" ? "Welcome back" : "Create your Gyaana account"}
              </h2>
              <p className="font-editorial text-sm text-on-surface-variant mb-5">
                {tab === "login"
                  ? "Sign in to continue your NEB study sessions and progress."
                  : "Start personalized tutoring, adaptive quizzes, and weakness tracking."}
              </p>

              {/* One-click hackathon demos */}
              <div className="space-y-2.5 mb-5">
                <button
                  type="button"
                  disabled={busy || Boolean(backendError)}
                  onClick={() => void handleDemo("g12")}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-accent/40 bg-accent-subtle text-on-accent-container px-5 py-3 text-sm font-bold hover:bg-accent-container/60 disabled:opacity-60 shadow-sm transition-all cursor-pointer"
                >
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-accent" />
                  )}
                  Grade 12 NEB Board Demo (With Progress)
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy || Boolean(backendError)}
                    onClick={() => void handleDemo("g11")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low text-on-surface-variant px-3 py-2 text-[11px] font-semibold hover:text-on-surface hover:bg-surface-container disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    Grade 11 Demo
                  </button>
                  <button
                    type="button"
                    disabled={busy || Boolean(backendError)}
                    onClick={() => void handleDemo("fresh")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low text-on-surface-variant px-3 py-2 text-[11px] font-semibold hover:text-on-surface hover:bg-surface-container disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    Fresh Account
                  </button>
                </div>
              </div>

              <div className="relative flex items-center mb-5">
                <div className="flex-grow border-t border-outline-variant/80" />
                <span className="mx-3 text-xs font-medium text-on-surface-variant">
                  or use email
                </span>
                <div className="flex-grow border-t border-outline-variant/80" />
              </div>

              <div className="grid grid-cols-2 rounded-full bg-surface-container p-1 border border-outline-variant/70 mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setTab("login");
                    setError(null);
                  }}
                  className={`rounded-full py-1.5 text-sm font-bold transition-all cursor-pointer ${
                    tab === "login"
                      ? "bg-surface text-on-surface shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("register");
                    setError(null);
                  }}
                  className={`rounded-full py-1.5 text-sm font-bold transition-all cursor-pointer ${
                    tab === "register"
                      ? "bg-surface text-on-surface shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  Register
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {tab === "register" && (
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1.5">
                      Full name
                    </label>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Sita Gurung"
                      className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-4 py-2.5 text-sm focus:border-secondary focus:ring-secondary"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1.5">
                    Email address
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@gyaana.edu.np"
                    className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-4 py-2.5 text-sm focus:border-secondary focus:ring-secondary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1.5">
                    Password
                  </label>
                  <input
                    required
                    type="password"
                    minLength={tab === "register" ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tab === "register" ? "At least 8 characters" : "Enter password"}
                    className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-4 py-2.5 text-sm focus:border-secondary focus:ring-secondary"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary text-on-primary px-5 py-3 text-sm font-bold hover:bg-secondary disabled:opacity-60 shadow-sm transition-all cursor-pointer"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {tab === "login" ? "Sign in" : "Create account"}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

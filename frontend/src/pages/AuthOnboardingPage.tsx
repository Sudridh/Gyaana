import { useEffect, useState, type FormEvent } from "react";
import { GraduationCap, Loader2, Sparkles, BookOpen, Languages, Target } from "lucide-react";
import { curriculumApi } from "../api/client";
import {
  LANGUAGE_OPTIONS,
  type AcademicStream,
  type LearningLevel,
  type PreferredLanguage,
  type Subject,
} from "../api/types";
import { AppearanceMenu } from "../components/AppearanceMenu";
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

  const handleDemo = async (withProgress: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (withProgress) {
        await startDemoWithProgress();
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
    <div className="min-h-screen bg-background flex flex-col lg:flex-row">
      {/* Left academic overview panel */}
      <div className="hidden lg:flex lg:w-[44%] bg-primary text-on-primary p-12 flex-col justify-between">
        <div>
          <div className="inline-flex items-center gap-2.5 mb-12">
            <div className="flex h-10 w-10 items-center justify-center rounded-DEFAULT bg-on-primary/15">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xl font-bold tracking-tight">Gyaana</div>
              <div className="text-xs text-primary-container">
                NEB AI Learning Platform
              </div>
            </div>
          </div>

          <h1 className="text-4xl font-bold tracking-tight leading-tight mb-4">
            Understand the <span className="text-accent-container">why</span>, not just the final answer.
          </h1>
          <p className="text-base text-primary-container leading-relaxed max-w-md mb-10">
            An adaptive bilingual study companion for Nepali students preparing for SEE and NEB Grade 11–12 examinations.
          </p>

          <div className="space-y-4 max-w-md">
            <div className="flex items-start gap-3">
              <BookOpen className="w-5 h-5 text-accent-container shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold">Learn Mode &amp; Solve Mode</div>
                <div className="text-xs text-primary-container/90">
                  Switch between patient Socratic hints and complete step-by-step derivations.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Languages className="w-5 h-5 text-accent-container shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold">English, नेपाली &amp; Mixed Support</div>
                <div className="text-xs text-primary-container/90">
                  Explanations preserve formulas, SI units, and Devanagari clarity.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Target className="w-5 h-5 text-accent-container shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold">Weakness Detection &amp; Practice</div>
                <div className="text-xs text-primary-container/90">
                  Adaptive quizzes pinpoint conceptual gaps and prerequisite topics.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs text-primary-container/80">
          {health
            ? `Backend online · ${health.ai_provider === "gemini" ? "Google Gemini" : "Offline Mock AI"} · v${health.version}`
            : "Connecting to Gyaana backend..."}
        </div>
      </div>

      {/* Right form panel */}
      <div className="relative flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <AppearanceMenu />
        </div>
        <div className="w-full max-w-md">
          <div className="flex lg:hidden items-center gap-2.5 mb-8">
            <div className="flex h-9 w-9 items-center justify-center rounded-DEFAULT bg-primary text-on-primary">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="text-lg font-bold text-on-surface">Gyaana</div>
          </div>

          {backendError && (
            <div className="mb-4 rounded-md border border-error/30 bg-error-container text-on-error-container px-4 py-3 text-sm">
              <div className="font-semibold mb-0.5">Backend connection issue</div>
              <div className="text-xs">{backendError}</div>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-md border border-error/30 bg-error-container text-on-error-container px-4 py-2.5 text-sm">
              {error}
            </div>
          )}

          {needsOnboarding ? (
            <div className="rounded-lg bg-surface border border-outline-variant p-6 sm:p-8 shadow-subtle">
              <h2 className="text-xl font-semibold text-on-surface mb-1">
                Complete your study profile
              </h2>
              <p className="text-sm text-on-surface-variant mb-6">
                Gyaana uses your NEB grade, stream, and language to personalize every explanation.
              </p>

              <form onSubmit={handleOnboardingSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-on-surface mb-1">
                    Display name
                  </label>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., Aarav Shrestha"
                    className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-secondary focus:ring-secondary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-on-surface mb-1">
                      Grade
                    </label>
                    <select
                      value={gradeId}
                      onChange={(e) => setGradeId(e.target.value)}
                      className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-secondary focus:ring-secondary"
                    >
                      {grades.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-on-surface mb-1">
                      Stream
                    </label>
                    <select
                      value={stream}
                      onChange={(e) => setStream(e.target.value as AcademicStream)}
                      className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm capitalize focus:border-secondary focus:ring-secondary"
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
                    <label className="block text-sm font-medium text-on-surface mb-1">
                      Language
                    </label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as PreferredLanguage)}
                      className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-secondary focus:ring-secondary"
                    >
                      {LANGUAGE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-on-surface mb-1">
                      Learning level
                    </label>
                    <select
                      value={level}
                      onChange={(e) => setLevel(e.target.value as LearningLevel)}
                      className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-secondary focus:ring-secondary"
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-on-surface mb-1.5">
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
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                            active
                              ? "bg-primary text-on-primary border-primary"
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
                  <label className="block text-sm font-medium text-on-surface mb-1">
                    Academic goal
                  </label>
                  <input
                    value={goals}
                    onChange={(e) => setGoals(e.target.value)}
                    className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-secondary focus:ring-secondary"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-DEFAULT bg-primary text-on-primary px-4 py-2.5 text-sm font-semibold hover:bg-secondary disabled:opacity-60 transition-colors"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Start studying
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full text-xs text-on-surface-variant hover:text-on-surface py-1"
                >
                  Sign out and switch account
                </button>
              </form>
            </div>
          ) : (
            <div className="rounded-lg bg-surface border border-outline-variant p-6 sm:p-8 shadow-subtle">
              <h2 className="text-xl font-semibold text-on-surface mb-1">
                {tab === "login" ? "Welcome back" : "Create your Gyaana account"}
              </h2>
              <p className="text-sm text-on-surface-variant mb-5">
                {tab === "login"
                  ? "Sign in to continue your NEB study sessions and progress."
                  : "Start personalized tutoring, adaptive quizzes, and weakness tracking."}
              </p>

              {/* One-click hackathon demos */}
              <div className="space-y-2 mb-5">
                <button
                  type="button"
                  disabled={busy || Boolean(backendError)}
                  onClick={() => void handleDemo(true)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-DEFAULT border border-accent/40 bg-accent-subtle text-on-accent-container px-4 py-2.5 text-sm font-semibold hover:bg-accent-container/60 disabled:opacity-60 transition-colors"
                >
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-accent" />
                  )}
                  Demo with Sample Progress
                </button>
                <button
                  type="button"
                  disabled={busy || Boolean(backendError)}
                  onClick={() => void handleDemo(false)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-DEFAULT border border-outline-variant bg-surface-container-low text-on-surface-variant px-4 py-2 text-xs font-medium hover:text-on-surface hover:bg-surface-container disabled:opacity-60 transition-colors"
                >
                  Start Fresh Grade 11 Demo (0 quizzes)
                </button>
              </div>

              <div className="relative flex items-center mb-5">
                <div className="flex-grow border-t border-outline-variant" />
                <span className="mx-3 text-xs text-on-surface-variant">or use email</span>
                <div className="flex-grow border-t border-outline-variant" />
              </div>

              <div className="grid grid-cols-2 rounded-DEFAULT bg-surface-container p-1 mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setTab("login");
                    setError(null);
                  }}
                  className={`rounded-sm py-1.5 text-sm font-medium transition-colors ${
                    tab === "login"
                      ? "bg-surface text-on-surface shadow-subtle"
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
                  className={`rounded-sm py-1.5 text-sm font-medium transition-colors ${
                    tab === "register"
                      ? "bg-surface text-on-surface shadow-subtle"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  Register
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {tab === "register" && (
                  <div>
                    <label className="block text-sm font-medium text-on-surface mb-1">
                      Full name
                    </label>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Sita Gurung"
                      className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-secondary focus:ring-secondary"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-on-surface mb-1">
                    Email address
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@gyaana.edu.np"
                    className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-secondary focus:ring-secondary"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-on-surface mb-1">
                    Password
                  </label>
                  <input
                    required
                    type="password"
                    minLength={tab === "register" ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tab === "register" ? "At least 8 characters" : "Enter password"}
                    className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-secondary focus:ring-secondary"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-DEFAULT bg-primary text-on-primary px-4 py-2.5 text-sm font-semibold hover:bg-secondary disabled:opacity-60 transition-colors"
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

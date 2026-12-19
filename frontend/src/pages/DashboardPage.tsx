import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Database,
  HelpCircle,
  Loader2,
  MessageSquareText,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { progressApi, recommendationsApi } from "../api/client";
import type {
  ProgressOverview,
  Recommendation,
  TopicProgressItem,
} from "../api/types";
import { HandDrawnUnderline } from "../components/GyaanaIcons";
import { MasteryBadge, PriorityBadge } from "../components/MasteryBadge";
import { PrerequisiteMasteryMap } from "../components/PrerequisiteMasteryMap";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { QuizResultsSection } from "./QuizResultsPage";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardPage({ scrollToResults = false }: { scrollToResults?: boolean }) {
  const { assessmentId } = useParams<{ assessmentId?: string }>();
  const { student, startDemoWithProgress } = useAuth();
  const { showToast } = useToast();
  const [overview, setOverview] = useState<ProgressOverview | null>(null);
  const [topics, setTopics] = useState<TopicProgressItem[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, tp, recs] = await Promise.all([
        progressApi.overview(),
        progressApi.topics(),
        recommendationsApi.list({ status: "pending" }),
      ]);
      setOverview(ov);
      setTopics(tp);
      setRecommendations(recs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  // Smoothly scroll straight to the embedded Quiz Results section when arriving via /results/:id.
  useEffect(() => {
    if (scrollToResults && !loading) {
      window.setTimeout(() => {
        document.getElementById("quiz-results")?.scrollIntoView({ behavior: "smooth" });
      }, 120);
    }
  }, [scrollToResults, assessmentId, loading]);

  const handleCompleteRecommendation = async (recId: string) => {
    setCompletingId(recId);
    try {
      await recommendationsApi.complete(recId);
      setRecommendations((prev) => prev.filter((r) => r.id !== recId));
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              recommendations_pending: Math.max(0, prev.recommendations_pending - 1),
            }
          : prev,
      );
      showToast("Recommendation marked as completed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete recommendation.");
    } finally {
      setCompletingId(null);
    }
  };

  const handleLoadSampleProgress = async () => {
    setLoadingDemo(true);
    setError(null);
    try {
      await startDemoWithProgress();
      showToast("Sample Grade 11 progress loaded from database!");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load sample progress.");
    } finally {
      setLoadingDemo(false);
    }
  };

  const scrollToQuizResults = () => {
    document.getElementById("quiz-results")?.scrollIntoView({ behavior: "smooth" });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh] text-on-surface-variant gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
        <span className="text-sm font-medium">Loading your study home...</span>
      </div>
    );
  }

  const firstName = student?.display_name?.split(" ")[0] ?? "Student";

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-7 space-y-10">
      {error && (
        <div className="rounded-2xl border border-error/30 bg-error-container text-on-error-container px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* Clean Editorial Welcome Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-surface via-surface to-primary-subtle/60 border border-outline-variant/80 p-6 sm:p-8 shadow-sm">
        <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-accent/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-12 h-52 w-52 rounded-full bg-primary/10 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-subtle/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-accent">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {student?.grade_name} · <span className="capitalize">{student?.stream}</span> · NEB Adaptive Path
              </span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-on-surface leading-[1.15]">
              {getGreeting()},{" "}
              <span className="relative inline-block text-primary">
                {firstName}
                <HandDrawnUnderline className="absolute -bottom-1.5 left-0 text-accent/85" />
              </span>
              !
            </h2>
            <p className="font-editorial text-base sm:text-lg text-on-surface-variant leading-relaxed max-w-xl">
              {overview && overview.total_assessments_completed > 0
                ? recommendations.length > 0
                  ? `You have ${recommendations.length} personalized study step(s) ready based on your recent quiz performance.`
                  : "Great momentum! Keep sharpening your concepts with targeted practice and visual labs."
                : "Jump into the AI Tutor, explore interactive Physics & Math labs, or take an Old is Gold exam simulation."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/tutor"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary hover:bg-secondary shadow-sm transition-all"
            >
              <MessageSquareText className="w-4 h-4" />
              Open AI Tutor
            </Link>
            <Link
              to="/quizzes"
              className="inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface px-5 py-2.5 text-sm font-semibold text-on-surface hover:border-secondary/60 hover:bg-surface-container-low shadow-sm transition-all"
            >
              Practice &amp; NEB Exam
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={scrollToQuizResults}
              className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-4 py-2.5 text-xs font-semibold text-on-surface-variant hover:text-primary hover:border-primary/40 transition-all cursor-pointer"
            >
              Quiz Results
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            {overview?.total_assessments_completed === 0 && (
              <button
                type="button"
                disabled={loadingDemo}
                onClick={() => void handleLoadSampleProgress()}
                className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent-subtle px-4 py-2.5 text-xs font-bold text-on-accent-container hover:bg-accent-container/60 disabled:opacity-60 transition-all cursor-pointer"
                title="Loads 3 real DB-graded quizzes & recommendations for a quick preview"
              >
                {loadingDemo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Database className="w-3.5 h-3.5 text-accent" />
                )}
                Load Sample Progress
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 4 Clean KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="rounded-3xl bg-surface/95 border border-outline-variant/80 p-6 shadow-sm hover:border-primary/40 hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-on-surface-variant">Topics studied</h3>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary-subtle text-primary border border-primary/15">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="font-display text-3xl font-extrabold text-on-surface tabular-nums tracking-tight">
            {topics.length}
          </div>
          <p className="text-xs text-on-surface-variant mt-1.5">
            {student?.subjects.length ?? 0} enrolled subject(s)
          </p>
        </div>

        <div className="rounded-3xl bg-surface/95 border border-outline-variant/80 p-6 shadow-sm hover:border-accent/45 hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-on-surface-variant">
              Questions attempted
            </h3>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-subtle text-accent border border-accent/20">
              <HelpCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="font-display text-3xl font-extrabold text-on-surface tabular-nums tracking-tight">
            {overview?.total_questions_attempted ?? 0}
          </div>
          <p className="text-xs text-on-surface-variant mt-1.5 tabular-nums">
            {overview?.total_assessments_completed ?? 0} quiz(zes) completed
          </p>
        </div>

        <div className="rounded-3xl bg-surface/95 border border-outline-variant/80 p-6 shadow-sm hover:border-success/45 hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-on-surface-variant">
              Average performance
            </h3>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-success-container/70 text-on-success-container border border-success/20">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="font-display text-3xl font-extrabold text-on-surface tabular-nums tracking-tight">
            {overview?.overall_accuracy_percentage !== null &&
            overview?.overall_accuracy_percentage !== undefined
              ? `${overview.overall_accuracy_percentage.toFixed(1)}%`
              : "—"}
          </div>
          <p className="text-xs text-on-surface-variant mt-1.5">
            {overview?.has_sufficient_data
              ? "Derived from submitted quizzes"
              : "Complete a quiz to compute"}
          </p>
        </div>

        <div className="rounded-3xl bg-surface/95 border border-outline-variant/80 p-6 shadow-sm hover:border-warning/45 hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-on-surface-variant">
              Active recommendations
            </h3>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-warning-container/75 text-on-warning-container border border-warning/25">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="font-display text-3xl font-extrabold text-on-surface tabular-nums tracking-tight">
            {overview?.recommendations_pending ?? 0}
          </div>
          <p className="text-xs text-on-surface-variant mt-1.5">
            Prioritized by weakness &amp; prerequisites
          </p>
        </div>
      </section>

      {/* Interactive Prerequisite Mastery Map */}
      {student && (
        <PrerequisiteMasteryMap
          subjects={student.subjects}
          topicProgress={topics}
        />
      )}

      {/* Recommended Next Steps & Focus Areas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-3xl bg-surface/95 border border-outline-variant/80 p-6 shadow-sm">
          <div className="mb-5">
            <h3 className="font-display text-xl font-extrabold tracking-tight text-on-surface">
              Recommended next steps
            </h3>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Actionable steps generated from your real quiz attempts and prerequisite graph.
            </p>
          </div>

          {recommendations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/70 p-7 text-center">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-subtle text-accent border border-accent/20 mx-auto mb-3">
                <Sparkles className="w-5 h-5" />
              </div>
              <p className="font-display text-sm font-bold text-on-surface">
                No pending recommendations yet
              </p>
              <p className="text-xs text-on-surface-variant mt-1 mb-5 max-w-sm mx-auto">
                Complete a short practice quiz or NEB exam simulation so Gyaana can pinpoint weak topics.
              </p>
              <Link
                to="/quizzes"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:bg-secondary shadow-sm transition-colors"
              >
                Take a practice quiz
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-2xl border border-outline-variant/80 bg-surface-container-low/80 p-4 space-y-2.5 hover:border-secondary/40 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <PriorityBadge priority={rec.priority} />
                      <span className="text-xs font-medium text-on-surface-variant">
                        {rec.subject_name}
                      </span>
                      <span className="text-xs text-outline">·</span>
                      <span className="text-xs font-bold text-on-surface">
                        {rec.topic_title}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={completingId === rec.id}
                      onClick={() => void handleCompleteRecommendation(rec.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-outline-variant/70 bg-surface px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant hover:text-success hover:border-success/40 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {completingId === rec.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      Mark done
                    </button>
                  </div>
                  <p className="font-editorial text-sm text-on-surface leading-relaxed">
                    {rec.reason}
                  </p>
                  <p className="text-xs text-on-surface-variant">{rec.suggested_activity}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      to={`/tutor?subjectId=${rec.subject_id}&topicId=${rec.topic_id}&mode=learn&prompt=${encodeURIComponent(`Help me understand ${rec.topic_title} step by step.`)}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent-subtle px-3.5 py-1.5 text-xs font-semibold text-on-accent-container hover:bg-accent-container/60 transition-colors"
                    >
                      <MessageSquareText className="w-3.5 h-3.5 text-accent" />
                      Study in Learn Mode
                    </Link>
                    <Link
                      to={`/quizzes?subjectId=${rec.subject_id}&topicId=${rec.topic_id}&difficulty=${rec.target_difficulty}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-on-primary hover:bg-secondary shadow-sm transition-colors"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      Practice ({rec.target_difficulty})
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-3xl bg-surface/95 border border-outline-variant/80 p-6 shadow-sm">
          <h3 className="font-display text-xl font-extrabold tracking-tight text-on-surface mb-1">
            Focus areas
          </h3>
          <p className="text-xs text-on-surface-variant mb-5">
            Per-topic mastery derived from at least 2 evaluated attempts.
          </p>

          {topics.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/70 p-7 text-center">
              <p className="font-display text-sm font-bold text-on-surface">
                No topic data yet
              </p>
              <p className="text-xs text-on-surface-variant mt-1">
                Submit your first topic-linked quiz to see your mastery breakdown here.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {topics.map((topic) => (
                <div
                  key={topic.topic_id}
                  className="rounded-2xl border border-outline-variant/60 bg-surface-container-low/60 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-on-surface truncate">
                        {topic.topic_title}
                      </div>
                      <div className="text-[11px] text-on-surface-variant tabular-nums">
                        {topic.subject_name} · {topic.correct_count}/{topic.attempts_count} correct
                      </div>
                    </div>
                    <MasteryBadge status={topic.mastery_status} />
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="flex-1 h-2.5 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          topic.mastery_status === "weak"
                            ? "bg-error"
                            : topic.mastery_status === "developing"
                              ? "bg-warning"
                              : topic.mastery_status === "strong"
                                ? "bg-success"
                                : "bg-primary"
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(4, topic.accuracy_percentage))}%`,
                        }}
                      />
                    </div>
                    <span className="font-mono-math text-xs font-bold text-on-surface tabular-nums w-10 text-right">
                      {topic.accuracy_percentage.toFixed(0)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Embedded Full Quiz Results Section at the Bottom of Home */}
      <section id="quiz-results" className="scroll-mt-24 pt-6 border-t border-outline-variant/70 space-y-5">
        <div>
          <h3 className="font-display text-2xl font-extrabold tracking-tight text-on-surface">
            Quiz Results &amp; Exam Reviews
          </h3>
          <p className="font-editorial text-sm text-on-surface-variant mt-0.5">
            Review your NEB grade, section breakdown, marking rubrics, and question-by-question explanations.
          </p>
        </div>
        <QuizResultsSection assessmentId={assessmentId} embedded />
      </section>
    </div>
  );
}

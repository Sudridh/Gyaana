import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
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
import {
  InfoTip,
  MetricChip,
  ProgressRing,
  SegmentedBar,
} from "../components/VisualCues";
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

      {/* Calm Compact Welcome Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-surface via-surface to-primary-subtle/50 border border-outline-variant/80 px-6 py-5 sm:px-7 sm:py-6 shadow-sm">
        <div className="pointer-events-none absolute -top-20 -right-16 h-48 w-48 rounded-full bg-accent/10 blur-3xl" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-on-surface">
              {getGreeting()},{" "}
              <span className="relative inline-block text-primary">
                {firstName}
                <HandDrawnUnderline className="absolute -bottom-1 left-0 text-accent/80" />
              </span>
            </h2>
            {student && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface/90 px-3 py-1 text-xs font-semibold text-on-surface-variant capitalize">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                {student.grade_name} · {student.stream}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/tutor"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs sm:text-sm font-bold text-on-primary hover:bg-secondary shadow-sm transition-all"
            >
              <MessageSquareText className="w-4 h-4" />
              AI Tutor
            </Link>
            <Link
              to="/roadmap"
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary-subtle px-4 py-2 text-xs sm:text-sm font-bold text-primary hover:bg-primary hover:text-on-primary shadow-sm transition-all"
            >
              <Compass className="w-4 h-4" />
              Roadmap
            </Link>
            <Link
              to="/quizzes"
              className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-4 py-2 text-xs sm:text-sm font-semibold text-on-surface hover:border-secondary/60 hover:bg-surface-container-low shadow-sm transition-all"
            >
              Practice
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={scrollToQuizResults}
              className="inline-flex items-center gap-1 rounded-full border border-outline-variant bg-surface px-3.5 py-2 text-xs font-semibold text-on-surface-variant hover:text-primary hover:border-primary/40 transition-all cursor-pointer"
            >
              Results
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            {overview?.total_assessments_completed === 0 && (
              <button
                type="button"
                disabled={loadingDemo}
                onClick={() => void handleLoadSampleProgress()}
                className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent-subtle px-3.5 py-2 text-xs font-bold text-on-accent-container hover:bg-accent-container/60 disabled:opacity-60 transition-all cursor-pointer"
                title="Load 3 sample graded quizzes"
              >
                {loadingDemo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Database className="w-3.5 h-3.5 text-accent" />
                )}
                Sample Data
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 4 Visual-First KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-surface/95 border border-outline-variant/80 p-5 shadow-sm hover:border-primary/35 transition-all flex items-center justify-between gap-3">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-on-surface-variant">Topics</span>
            <div className="font-display text-3xl font-bold text-on-surface tabular-nums leading-none">
              {topics.length}
            </div>
            <MetricChip
              value={student?.subjects.length ?? 0}
              label="subjects"
              tone="primary"
            />
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-subtle text-primary border border-primary/15">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-3xl bg-surface/95 border border-outline-variant/80 p-5 shadow-sm hover:border-accent/40 transition-all flex items-center justify-between gap-3">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-on-surface-variant">Attempted</span>
            <div className="font-display text-3xl font-bold text-on-surface tabular-nums leading-none">
              {overview?.total_questions_attempted ?? 0}
            </div>
            <MetricChip
              value={overview?.total_assessments_completed ?? 0}
              label="quizzes"
              tone="accent"
            />
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-subtle text-accent border border-accent/20">
            <HelpCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-3xl bg-surface/95 border border-outline-variant/80 p-5 shadow-sm hover:border-success/40 transition-all flex items-center justify-between gap-3">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-on-surface-variant">Avg Score</span>
            <div className="font-display text-3xl font-bold text-on-surface tabular-nums leading-none">
              {overview?.overall_accuracy_percentage !== null &&
              overview?.overall_accuracy_percentage !== undefined
                ? `${overview.overall_accuracy_percentage.toFixed(0)}%`
                : "—"}
            </div>
            <MetricChip
              icon={<TrendingUp className="w-3 h-3" />}
              value={
                overview?.has_sufficient_data
                  ? "Active"
                  : "No quiz"
              }
              tone={overview?.has_sufficient_data ? "success" : "neutral"}
            />
          </div>
          <ProgressRing value={overview?.overall_accuracy_percentage ?? null} size={58} />
        </div>

        <div className="rounded-3xl bg-surface/95 border border-outline-variant/80 p-5 shadow-sm hover:border-warning/40 transition-all flex items-center justify-between gap-3">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-on-surface-variant">Next Steps</span>
            <div className="font-display text-3xl font-bold text-on-surface tabular-nums leading-none">
              {overview?.recommendations_pending ?? 0}
            </div>
            <div className="flex items-center gap-1.5 pt-0.5">
              {recommendations.length > 0 ? (
                recommendations.slice(0, 6).map((r) => (
                  <span
                    key={r.id}
                    title={`${r.priority} priority: ${r.topic_title}`}
                    className={`h-2.5 w-2.5 rounded-full ${
                      r.priority === "high"
                        ? "bg-rose-500"
                        : r.priority === "medium"
                          ? "bg-amber-500"
                          : "bg-accent"
                    }`}
                  />
                ))
              ) : (
                <MetricChip
                  icon={<CheckCircle2 className="w-3 h-3" />}
                  value="Clear"
                  tone="success"
                />
              )}
            </div>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-warning-container/75 text-on-warning-container border border-warning/25">
            <Sparkles className="w-5 h-5" />
          </div>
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
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-primary" />
            <h3 className="font-display text-lg font-bold tracking-tight text-on-surface">
              Next Steps
            </h3>
            <InfoTip text="Prioritized from your quiz accuracy and prerequisite topic graph." />
          </div>

          {recommendations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/70 p-6 text-center space-y-3">
              <p className="font-display text-sm font-semibold text-on-surface">
                All caught up
              </p>
              <Link
                to="/quizzes"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:bg-secondary shadow-sm transition-colors"
              >
                Start Quiz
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
                  <p className="text-xs text-on-surface-variant leading-snug line-clamp-2">
                    {rec.reason}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <Link
                      to={`/tutor?subjectId=${rec.subject_id}&topicId=${rec.topic_id}&mode=learn&prompt=${encodeURIComponent(`Help me understand ${rec.topic_title} step by step.`)}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent-subtle px-3 py-1 text-xs font-semibold text-on-accent-container hover:bg-accent-container/60 transition-colors"
                    >
                      <MessageSquareText className="w-3.5 h-3.5 text-accent" />
                      Study
                    </Link>
                    <Link
                      to={`/quizzes?subjectId=${rec.subject_id}&topicId=${rec.topic_id}&difficulty=${rec.target_difficulty}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-on-primary hover:bg-secondary shadow-sm transition-colors"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      Practice
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-3xl bg-surface/95 border border-outline-variant/80 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-accent" />
            <h3 className="font-display text-lg font-bold tracking-tight text-on-surface">
              Focus Areas
            </h3>
            <InfoTip text="Per-topic accuracy computed from your submitted quiz attempts." />
          </div>

          {topics.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/70 p-6 text-center">
              <p className="font-display text-sm font-semibold text-on-surface-variant">
                No topic scores yet
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {topics.map((topic) => (
                <div
                  key={topic.topic_id}
                  className="rounded-2xl border border-outline-variant/60 bg-surface-container-low/60 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-on-surface truncate">
                        {topic.topic_title}
                      </div>
                      <div className="text-[11px] text-on-surface-variant tabular-nums">
                        {topic.subject_name} · {topic.correct_count}/{topic.attempts_count}
                      </div>
                    </div>
                    <MasteryBadge status={topic.mastery_status} />
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="flex-1">
                      <SegmentedBar
                        value={topic.accuracy_percentage}
                        heightClass="h-2"
                        fillClass={
                          topic.mastery_status === "weak"
                            ? "bg-error"
                            : topic.mastery_status === "developing"
                              ? "bg-warning"
                              : topic.mastery_status === "strong"
                                ? "bg-success"
                                : "bg-primary"
                        }
                      />
                    </div>
                    <span className="font-mono-math text-xs font-bold text-on-surface tabular-nums w-9 text-right">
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
      <section id="quiz-results" className="scroll-mt-24 pt-6 border-t border-outline-variant/70 space-y-4">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-primary" />
          <h3 className="font-display text-xl font-bold tracking-tight text-on-surface">
            Quiz Results
          </h3>
          <InfoTip text="Review NEB grades, section breakdowns, marking rubrics, and solutions." />
        </div>
        <QuizResultsSection assessmentId={assessmentId} embedded />
      </section>
    </div>
  );
}

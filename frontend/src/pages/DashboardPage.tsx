import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  Loader2,
  MessageSquareText,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  assessmentsApi,
  progressApi,
  recommendationsApi,
  tutorApi,
} from "../api/client";
import type {
  AssessmentHistoryItem,
  ConversationSummary,
  ProgressOverview,
  Recommendation,
  TopicProgressItem,
} from "../api/types";
import { MasteryBadge, PriorityBadge } from "../components/MasteryBadge";
import { PrerequisiteMasteryMap } from "../components/PrerequisiteMasteryMap";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardPage() {
  const { student } = useAuth();
  const { showToast } = useToast();
  const [overview, setOverview] = useState<ProgressOverview | null>(null);
  const [topics, setTopics] = useState<TopicProgressItem[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [history, setHistory] = useState<AssessmentHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, tp, recs, convs, hist] = await Promise.all([
        progressApi.overview(),
        progressApi.topics(),
        recommendationsApi.list({ status: "pending" }),
        tutorApi.listConversations({ limit: 5 }),
        assessmentsApi.history({ limit: 5 }),
      ]);
      setOverview(ov);
      setTopics(tp);
      setRecommendations(recs);
      setConversations(convs);
      setHistory(hist);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh] text-on-surface-variant gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
        <span className="text-sm">Loading your study dashboard...</span>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] p-4 sm:p-6 space-y-6">
      {error && (
        <div className="rounded-md bg-error-container text-on-error-container px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* Welcome Banner & Primary Next Action */}
      <section className="rounded-lg bg-surface border border-outline-variant p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent mb-1">
            {student?.grade_name} · <span className="capitalize">{student?.stream}</span>
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-on-surface">
            {getGreeting()}, {student?.display_name?.split(" ")[0] ?? "Student"}!
          </h2>
          <p className="text-sm text-on-surface-variant mt-1 max-w-xl">
            {overview && overview.total_assessments_completed > 0
              ? recommendations.length > 0
                ? `You have ${recommendations.length} personalized study step(s) ready based on your recent quiz performance.`
                : "Great momentum! Keep sharpening your concepts with targeted practice sets."
              : "Start by asking Gyaana a concept question in Learn Mode or taking a quick practice quiz to map your strengths."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/tutor"
            className="inline-flex items-center gap-2 rounded-DEFAULT border border-outline-variant bg-surface px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors"
          >
            <MessageSquareText className="w-4 h-4 text-accent" />
            Open AI Tutor
          </Link>
          <Link
            to="/quizzes"
            className="inline-flex items-center gap-2 rounded-DEFAULT bg-primary px-4 py-2.5 text-sm font-medium text-on-primary hover:bg-secondary transition-colors"
          >
            Start practice quiz
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Learning Overview (4 Cards) — strictly real backend values */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-md bg-surface border border-outline-variant p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-on-surface-variant">Topics studied</h3>
            <div className="p-2 rounded-DEFAULT bg-primary-subtle text-primary">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-on-surface tabular-nums">
            {topics.length}
          </div>
          <p className="text-xs text-on-surface-variant mt-1">
            {student?.subjects.length ?? 0} enrolled subject(s)
          </p>
        </div>

        <div className="rounded-md bg-surface border border-outline-variant p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-on-surface-variant">
              Questions attempted
            </h3>
            <div className="p-2 rounded-DEFAULT bg-accent-subtle text-accent">
              <HelpCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-on-surface tabular-nums">
            {overview?.total_questions_attempted ?? 0}
          </div>
          <p className="text-xs text-on-surface-variant mt-1 tabular-nums">
            {overview?.total_assessments_completed ?? 0} quiz(zes) completed
          </p>
        </div>

        <div className="rounded-md bg-surface border border-outline-variant p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-on-surface-variant">
              Average performance
            </h3>
            <div className="p-2 rounded-DEFAULT bg-success-container/60 text-on-success-container">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-on-surface tabular-nums">
            {overview?.overall_accuracy_percentage !== null &&
            overview?.overall_accuracy_percentage !== undefined
              ? `${overview.overall_accuracy_percentage.toFixed(1)}%`
              : "—"}
          </div>
          <p className="text-xs text-on-surface-variant mt-1">
            {overview?.has_sufficient_data
              ? "Derived from submitted quizzes"
              : "Complete a quiz to compute"}
          </p>
        </div>

        <div className="rounded-md bg-surface border border-outline-variant p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-on-surface-variant">
              Active recommendations
            </h3>
            <div className="p-2 rounded-DEFAULT bg-warning-container/70 text-on-warning-container">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-on-surface tabular-nums">
            {overview?.recommendations_pending ?? 0}
          </div>
          <p className="text-xs text-on-surface-variant mt-1">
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
        <section className="lg:col-span-7 rounded-md bg-surface border border-outline-variant p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-on-surface">
                Recommended next steps
              </h3>
              <p className="text-xs text-on-surface-variant">
                Actionable steps generated from your real quiz attempts and prerequisite graph.
              </p>
            </div>
          </div>

          {recommendations.length === 0 ? (
            <div className="rounded-DEFAULT border border-dashed border-outline-variant bg-surface-container-low p-6 text-center">
              <Sparkles className="w-6 h-6 text-accent mx-auto mb-2" />
              <p className="text-sm font-medium text-on-surface">
                No pending recommendations yet
              </p>
              <p className="text-xs text-on-surface-variant mt-1 mb-4">
                Complete a short practice quiz so Gyaana can identify topics that need practice.
              </p>
              <Link
                to="/quizzes"
                className="inline-flex items-center gap-1.5 rounded-DEFAULT bg-primary px-3.5 py-2 text-xs font-semibold text-on-primary hover:bg-secondary"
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
                  className="rounded-DEFAULT border border-outline-variant bg-surface-container-low p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <PriorityBadge priority={rec.priority} />
                      <span className="text-xs font-medium text-on-surface-variant">
                        {rec.subject_name}
                      </span>
                      <span className="text-xs text-outline">·</span>
                      <span className="text-xs font-semibold text-on-surface">
                        {rec.topic_title}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={completingId === rec.id}
                      onClick={() => void handleCompleteRecommendation(rec.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant hover:text-success transition-colors disabled:opacity-50"
                    >
                      {completingId === rec.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      Mark done
                    </button>
                  </div>
                  <p className="text-sm text-on-surface">{rec.reason}</p>
                  <p className="text-xs text-on-surface-variant">{rec.suggested_activity}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      to={`/tutor?subjectId=${rec.subject_id}&topicId=${rec.topic_id}&mode=learn&prompt=${encodeURIComponent(`Help me understand ${rec.topic_title} step by step.`)}`}
                      className="inline-flex items-center gap-1.5 rounded-DEFAULT border border-accent/40 bg-accent-subtle px-3 py-1.5 text-xs font-semibold text-on-accent-container hover:bg-accent-container/60"
                    >
                      <MessageSquareText className="w-3.5 h-3.5 text-accent" />
                      Study in Learn Mode
                    </Link>
                    <Link
                      to={`/quizzes?subjectId=${rec.subject_id}&topicId=${rec.topic_id}&difficulty=${rec.target_difficulty}`}
                      className="inline-flex items-center gap-1.5 rounded-DEFAULT bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary hover:bg-secondary"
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

        {/* Focus areas / Topic mastery */}
        <section className="lg:col-span-5 rounded-md bg-surface border border-outline-variant p-6">
          <h3 className="text-lg font-semibold text-on-surface mb-1">Focus areas</h3>
          <p className="text-xs text-on-surface-variant mb-4">
            Per-topic mastery derived from at least 2 evaluated attempts.
          </p>

          {topics.length === 0 ? (
            <div className="rounded-DEFAULT border border-dashed border-outline-variant bg-surface-container-low p-6 text-center">
              <p className="text-sm font-medium text-on-surface">No topic data yet</p>
              <p className="text-xs text-on-surface-variant mt-1">
                Submit your first topic-linked quiz to see your mastery breakdown here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {topics.map((topic) => (
                <div key={topic.topic_id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-on-surface truncate">
                        {topic.topic_title}
                      </div>
                      <div className="text-[11px] text-on-surface-variant tabular-nums">
                        {topic.subject_name} · {topic.correct_count}/{topic.attempts_count} correct
                      </div>
                    </div>
                    <MasteryBadge status={topic.mastery_status} />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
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
                    <span className="text-xs font-semibold text-on-surface tabular-nums w-12 text-right">
                      {topic.accuracy_percentage.toFixed(0)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Continue Learning & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-md bg-surface border border-outline-variant p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-on-surface">Continue learning</h3>
            <Link to="/tutor" className="text-xs font-semibold text-primary hover:underline">
              View all
            </Link>
          </div>

          {conversations.length === 0 ? (
            <p className="text-sm text-on-surface-variant">
              No tutoring conversations yet. Ask your first question in{" "}
              <Link to="/tutor" className="text-primary font-medium hover:underline">
                AI Tutor
              </Link>
              .
            </p>
          ) : (
            <div className="divide-y divide-outline-variant">
              {conversations.map((conv) => (
                <Link
                  key={conv.id}
                  to={`/tutor?conversationId=${conv.id}`}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-surface-container-low -mx-2 px-2 rounded-DEFAULT transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-on-surface truncate">
                      {conv.title}
                    </div>
                    <div className="text-xs text-on-surface-variant capitalize">
                      {conv.mode} Mode · {conv.language}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-on-surface-variant shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-md bg-surface border border-outline-variant p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-on-surface">Recent activity</h3>
            <Link to="/results" className="text-xs font-semibold text-primary hover:underline">
              View results
            </Link>
          </div>

          {history.length === 0 ? (
            <p className="text-sm text-on-surface-variant">
              No quizzes taken yet. Generate a quiz in{" "}
              <Link to="/quizzes" className="text-primary font-medium hover:underline">
                Practice &amp; Quizzes
              </Link>
              .
            </p>
          ) : (
            <div className="divide-y divide-outline-variant">
              {history.map((item) => (
                <Link
                  key={item.id}
                  to={
                    item.status === "submitted"
                      ? `/results/${item.id}`
                      : `/quizzes?resumeId=${item.id}`
                  }
                  className="py-3 flex items-center justify-between gap-3 hover:bg-surface-container-low -mx-2 px-2 rounded-DEFAULT transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-on-surface truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-on-surface-variant capitalize tabular-nums">
                      {item.difficulty} · {item.question_count} questions · {item.status}
                    </div>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-on-surface shrink-0">
                    {item.percentage !== null ? `${item.percentage.toFixed(0)}%` : "Open"}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

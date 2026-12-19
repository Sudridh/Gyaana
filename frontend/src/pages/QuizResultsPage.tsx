import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  MessageSquareText,
  Printer,
  Sparkles,
  XCircle,
} from "lucide-react";
import { assessmentsApi, recommendationsApi } from "../api/client";
import type {
  AssessmentHistoryItem,
  AssessmentResponse,
  Recommendation,
} from "../api/types";
import { FormattedContent, InlineMathText } from "../components/FormattedContent";
import { PriorityBadge } from "../components/MasteryBadge";
import { useAuth } from "../context/AuthContext";

export function QuizResultsPage() {
  const { assessmentId } = useParams<{ assessmentId: string }>();
  const navigate = useNavigate();
  const { student } = useAuth();

  const [history, setHistory] = useState<AssessmentHistoryItem[]>([]);
  const [assessment, setAssessment] = useState<AssessmentResponse | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [hist, recs] = await Promise.all([
          assessmentsApi.history({ limit: 20 }),
          recommendationsApi.list({ status: "pending" }),
        ]);
        if (!active) return;
        const submitted = hist.filter((h) => h.status === "submitted");
        setHistory(submitted);
        setRecommendations(recs);

        const targetId = assessmentId ?? submitted[0]?.id;
        if (!targetId) {
          setAssessment(null);
          return;
        }
        const detail = await assessmentsApi.get(targetId);
        if (!active) return;
        if (detail.status !== "submitted") {
          navigate(`/quizzes?resumeId=${detail.id}`, { replace: true });
          return;
        }
        setAssessment(detail);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load quiz results.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [assessmentId, navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh] gap-2 text-on-surface-variant text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
        Loading quiz results...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[1280px] p-6">
        <div className="rounded-md bg-error-container text-on-error-container px-4 py-3 text-sm">
          {error}
        </div>
      </div>
    );
  }

  if (!assessment || !assessment.result) {
    return (
      <div className="mx-auto max-w-[1280px] p-6">
        <div className="rounded-lg bg-surface border border-dashed border-outline-variant p-12 text-center">
          <ClipboardCheck className="w-8 h-8 text-primary mx-auto mb-3" />
          <h2 className="text-xl font-semibold text-on-surface">
            No quizzes completed yet
          </h2>
          <p className="text-sm text-on-surface-variant mt-1 mb-5 max-w-md mx-auto">
            Start a short practice set to see your question-by-question explanations, topic breakdown, and personalized revision plan.
          </p>
          <Link
            to="/quizzes"
            className="inline-flex items-center gap-2 rounded-DEFAULT bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary hover:bg-secondary"
          >
            Start practice quiz
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const res = assessment.result;
  const toneText =
    res.percentage >= 85
      ? "Excellent work"
      : res.percentage >= 60
        ? "Solid effort"
        : "Good practice — let's build mastery";

  return (
    <div className="mx-auto max-w-[1280px] p-4 sm:p-6 space-y-6">
      {/* Selector if multiple submitted quizzes exist */}
      {history.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-on-surface-variant">
            Viewing submitted assessment
          </span>
          <select
            value={assessment.id}
            onChange={(e) => navigate(`/results/${e.target.value}`)}
            className="rounded-DEFAULT border border-outline-variant bg-surface px-3 py-1.5 text-xs font-medium text-on-surface focus:border-secondary focus:ring-secondary"
          >
            {history.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title} ({item.percentage?.toFixed(0)}%)
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Encouraging Summary Header */}
      <section className="rounded-lg bg-surface border border-outline-variant p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">
            {assessment.title}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-on-surface tabular-nums">
            {toneText}, {student?.display_name?.split(" ")[0] ?? "Student"} —{" "}
            {res.percentage.toFixed(0)}% achieved
          </h2>
          <p className="text-sm text-on-surface-variant max-w-2xl">
            {res.summary_feedback}
          </p>
        </div>

        <div className="flex items-center gap-6 shrink-0">
          <div className="text-center">
            <div className="text-3xl font-bold text-primary tabular-nums">
              {res.total_score}/{res.max_score}
            </div>
            <div className="text-xs text-on-surface-variant">Points scored</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-on-surface tabular-nums">
              {res.correct_count}/{res.total_questions}
            </div>
            <div className="text-xs text-on-surface-variant">Correct</div>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="print:hidden inline-flex items-center gap-1.5 rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
            title="Print or save revision report as PDF"
          >
            <Printer className="w-4 h-4 text-on-surface-variant" />
            <span className="hidden sm:inline">Print / PDF</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Question Review & Explanations */}
        <section className="lg:col-span-8 space-y-4">
          <h3 className="text-lg font-semibold text-on-surface">
            Question review &amp; explanations
          </h3>

          {assessment.questions.map((q, idx) => {
            const correct = Boolean(q.is_correct);
            return (
              <div
                key={q.id}
                className="rounded-md bg-surface border border-outline-variant p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {correct ? (
                      <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-error shrink-0" />
                    )}
                    <span className="text-xs font-semibold text-on-surface-variant tabular-nums">
                      Q{idx + 1} · {q.question_type.replace("_", " ")} · {q.topic_name}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                      correct
                        ? "bg-success-container text-on-success-container"
                        : "bg-error-container text-on-error-container"
                    }`}
                  >
                    {q.score_awarded ?? 0}/{q.max_points} pts
                  </span>
                </div>

                <p className="text-sm font-semibold text-on-surface leading-snug">
                  <InlineMathText text={q.prompt} />
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-DEFAULT bg-surface-container-low border border-outline-variant p-3">
                    <div className="text-on-surface-variant mb-0.5">Your answer</div>
                    <div className="font-semibold text-on-surface break-words">
                      <InlineMathText text={q.submitted_answer || "Unanswered"} />
                    </div>
                  </div>
                  <div className="rounded-DEFAULT bg-success-container/35 border border-success/20 p-3">
                    <div className="text-on-success-container/80 mb-0.5">
                      Expected answer
                    </div>
                    <div className="font-semibold text-on-success-container break-words">
                      <InlineMathText
                        text={`${q.expected_answer ?? ""}${q.expected_unit ? ` ${q.expected_unit}` : ""}`}
                      />
                    </div>
                  </div>
                </div>

                {q.feedback && (
                  <div className="rounded-DEFAULT bg-surface-container-low px-3.5 py-2.5 text-xs text-on-surface">
                    <FormattedContent text={q.feedback} className="text-xs" />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-mono text-on-surface-variant">
                    Graded by: {q.evaluation_method ?? "deterministic"}
                  </span>
                  {!correct && (
                    <Link
                      to={`/tutor?subjectId=${assessment.subject_id}${
                        q.topic_id ? `&topicId=${q.topic_id}` : ""
                      }&mode=learn&prompt=${encodeURIComponent(
                        `I missed this question: "${q.prompt}". Can you guide me through it in Learn Mode?`,
                      )}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
                    >
                      <MessageSquareText className="w-3.5 h-3.5" />
                      Ask Gyaana in Learn Mode
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* RIGHT: Topic Breakdown & Recommended Revision */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-md bg-surface border border-outline-variant p-5 space-y-4">
            <h3 className="text-base font-semibold text-on-surface">Topic breakdown</h3>
            <div className="space-y-3">
              {res.topic_breakdown.map((entry) => (
                <div key={entry.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-on-surface truncate">
                      {entry.name}
                    </span>
                    <span className="font-semibold tabular-nums text-on-surface-variant">
                      {entry.accuracy_percentage.toFixed(0)}% ({entry.correct}/{entry.attempts})
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        entry.accuracy_percentage < 60
                          ? "bg-error"
                          : entry.accuracy_percentage < 75
                            ? "bg-warning"
                            : "bg-success"
                      }`}
                      style={{
                        width: `${Math.min(100, Math.max(4, entry.accuracy_percentage))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {res.difficulty_breakdown.length > 0 && (
              <div className="pt-3 border-t border-outline-variant space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                  By difficulty
                </h4>
                {res.difficulty_breakdown.map((d) => (
                  <div
                    key={d.name}
                    className="flex items-center justify-between text-xs capitalize"
                  >
                    <span className="text-on-surface">{d.name}</span>
                    <span className="font-semibold tabular-nums text-on-surface-variant">
                      {d.accuracy_percentage.toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-md bg-surface border border-outline-variant p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" />
              <h3 className="text-base font-semibold text-on-surface">
                Recommended revision
              </h3>
            </div>
            {recommendations.length === 0 ? (
              <p className="text-xs text-on-surface-variant">
                No urgent revision items right now. Try a harder practice quiz!
              </p>
            ) : (
              <div className="space-y-2.5">
                {recommendations.slice(0, 3).map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-DEFAULT border border-outline-variant bg-surface-container-low p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-on-surface">
                        {rec.topic_title}
                      </span>
                      <PriorityBadge priority={rec.priority} />
                    </div>
                    <p className="text-xs text-on-surface-variant">{rec.reason}</p>
                    <Link
                      to={`/quizzes?subjectId=${rec.subject_id}&topicId=${rec.topic_id}&difficulty=${rec.target_difficulty}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      Practice ({rec.target_difficulty})
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                ))}
              </div>
            )}

            <Link
              to="/quizzes"
              className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-DEFAULT bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:bg-secondary transition-colors"
            >
              Take another quiz
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

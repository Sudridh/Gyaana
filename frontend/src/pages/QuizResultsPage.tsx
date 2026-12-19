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

export function QuizResultsSection({
  assessmentId,
  embedded = false,
}: {
  assessmentId?: string;
  embedded?: boolean;
}) {
  const navigate = useNavigate();
  const { student } = useAuth();

  const [selectedId, setSelectedId] = useState<string | undefined>(assessmentId);
  const [history, setHistory] = useState<AssessmentHistoryItem[]>([]);
  const [assessment, setAssessment] = useState<AssessmentResponse | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedId(assessmentId);
  }, [assessmentId]);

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

        const targetId = selectedId ?? submitted[0]?.id;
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
  }, [selectedId, navigate]);

  const wrapperClass = embedded
    ? "space-y-6"
    : "mx-auto max-w-[1280px] p-4 sm:p-6 lg:p-8 space-y-6";

  if (loading) {
    return (
      <div
        className={`flex items-center justify-center gap-2 text-on-surface-variant text-sm ${
          embedded
            ? "py-12 rounded-3xl bg-surface/80 border border-outline-variant/70"
            : "h-[60vh]"
        }`}
      >
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
        Loading quiz results...
      </div>
    );
  }

  if (error) {
    return (
      <div className={embedded ? "" : "mx-auto max-w-[1280px] p-6"}>
        <div className="rounded-2xl border border-error/30 bg-error-container text-on-error-container px-4 py-3 text-sm">
          {error}
        </div>
      </div>
    );
  }

  if (!assessment || !assessment.result) {
    return (
      <div className={embedded ? "" : "mx-auto max-w-[1280px] p-6 lg:p-8"}>
        <div
          className={`rounded-3xl bg-surface/95 border border-dashed border-outline-variant text-center shadow-sm space-y-3 ${
            embedded ? "p-8 sm:p-10" : "p-12"
          }`}
        >
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-subtle border border-primary/15 text-primary mx-auto">
            <ClipboardCheck className="w-6 h-6" />
          </div>
          <h3 className="font-display text-xl font-extrabold tracking-tight text-on-surface">
            No quizzes completed yet
          </h3>
          <p className="font-editorial text-sm sm:text-base text-on-surface-variant max-w-md mx-auto">
            Start a practice quiz or NEB / Old is Gold exam simulation to see your score ring, step-marking breakdown, and revision plan here.
          </p>
          <Link
            to="/quizzes"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary hover:bg-secondary shadow-sm transition-colors"
          >
            Start Practice / NEB Exam
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const res = assessment.result;
  const pct = Math.max(0, Math.min(100, res.percentage));
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - pct / 100);
  const ringColorClass =
    pct >= 80
      ? "text-success"
      : pct >= 60
        ? "text-warning"
        : "text-error";

  const toneText =
    res.percentage >= 85
      ? "Excellent work"
      : res.percentage >= 60
        ? "Solid effort"
        : "Good practice — let's build mastery";

  return (
    <div className={wrapperClass}>
      {/* Selector if multiple submitted quizzes exist */}
      {history.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-on-surface-variant">
            Viewing submitted assessment
          </span>
          <select
            value={assessment.id}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedId(nextId);
              if (!embedded) navigate(`/results/${nextId}`);
            }}
            className="rounded-full border border-outline-variant bg-surface px-4 py-1.5 text-xs font-semibold text-on-surface shadow-sm focus:border-secondary focus:ring-secondary cursor-pointer"
          >
            {history.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title} ({item.percentage?.toFixed(0)}%)
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Editorial Summary Header with SVG Circular Score Ring */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-surface via-surface to-primary-subtle/50 border border-outline-variant/85 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          {/* SVG Circular Score Ring */}
          <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
            <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                fill="none"
                strokeWidth="9"
                className="stroke-surface-container"
              />
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                fill="none"
                strokeWidth="9"
                strokeLinecap="round"
                stroke="currentColor"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className={`${ringColorClass} transition-all duration-500`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-display text-2xl font-extrabold text-on-surface tabular-nums leading-none">
                {pct.toFixed(0)}%
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant mt-1">
                Score
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-accent/25 bg-accent-subtle px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-accent">
                {assessment.title}
              </span>
              {res.neb_grade && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-extrabold font-mono-math ${
                    res.neb_grade === "NG"
                      ? "bg-error-container/80 border-error/30 text-on-error-container"
                      : "bg-primary-subtle border-primary/25 text-primary"
                  }`}
                >
                  NEB Grade {res.neb_grade}
                  {res.neb_gpa !== null && res.neb_gpa !== undefined
                    ? ` · ${res.neb_gpa.toFixed(1)} GPA`
                    : ""}
                  {res.neb_grade_label ? ` · ${res.neb_grade_label}` : ""}
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-on-surface">
              {toneText}, {student?.display_name?.split(" ")[0] ?? "Student"}
            </h2>
            <p className="font-editorial text-sm sm:text-base text-on-surface-variant max-w-2xl leading-relaxed">
              {res.summary_feedback}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 shrink-0">
          <div className="rounded-2xl border border-outline-variant/80 bg-surface/90 px-4 py-3 text-center min-w-[96px]">
            <div className="font-display text-2xl font-extrabold text-primary tabular-nums">
              {res.total_score}/{res.max_score}
            </div>
            <div className="text-[11px] font-semibold text-on-surface-variant">
              Points scored
            </div>
          </div>
          <div className="rounded-2xl border border-outline-variant/80 bg-surface/90 px-4 py-3 text-center min-w-[88px]">
            <div className="font-display text-2xl font-extrabold text-on-surface tabular-nums">
              {res.correct_count}/{res.total_questions}
            </div>
            <div className="text-[11px] font-semibold text-on-surface-variant">Correct</div>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="print:hidden inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-4 py-2.5 text-xs font-bold text-on-surface hover:bg-surface-container shadow-sm transition-colors cursor-pointer"
            title="Print or save revision report as PDF"
          >
            <Printer className="w-4 h-4 text-accent" />
            <span className="hidden sm:inline">Print / PDF</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Question Review & Explanations */}
        <section className="lg:col-span-8 space-y-4">
          <h3 className="font-display text-xl font-extrabold tracking-tight text-on-surface">
            Question review &amp; explanations
          </h3>

          {assessment.questions.map((q, idx) => {
            const correct = Boolean(q.is_correct);
            return (
              <div
                key={q.id}
                className="rounded-3xl bg-surface/95 border border-outline-variant/85 p-6 space-y-3.5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {correct ? (
                      <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-error shrink-0" />
                    )}
                    {q.section_group && (
                      <span className="rounded-full bg-primary-subtle border border-primary/20 px-2.5 py-0.5 text-[10.5px] font-bold text-primary">
                        {q.section_group}
                      </span>
                    )}
                    <span className="text-xs font-bold text-on-surface-variant tabular-nums">
                      Q{idx + 1} · {q.question_type.replace("_", " ")} · {q.topic_name}
                    </span>
                    {q.pyq_pattern_tag && (
                      <span className="rounded-full bg-accent-subtle border border-accent/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-on-accent-container">
                        {q.pyq_pattern_tag}
                      </span>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-bold tabular-nums ${
                      correct
                        ? "bg-success-container text-on-success-container"
                        : "bg-error-container text-on-error-container"
                    }`}
                  >
                    {q.score_awarded ?? 0}/{q.max_points} pts
                  </span>
                </div>

                <p className="font-editorial text-base font-semibold text-on-surface leading-snug">
                  <InlineMathText text={q.prompt} className="whitespace-pre-line" />
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-2xl bg-surface-container-low border border-outline-variant/80 p-3.5">
                    <div className="text-on-surface-variant font-medium mb-1">
                      Your answer
                    </div>
                    <div className="font-bold text-on-surface break-words">
                      <InlineMathText text={q.submitted_answer || "Unanswered"} />
                    </div>
                  </div>
                  <div className="rounded-2xl bg-success-container/35 border border-success/25 p-3.5">
                    <div className="text-on-success-container/80 font-medium mb-1">
                      Expected answer
                    </div>
                    <div className="font-bold text-on-success-container break-words">
                      <InlineMathText
                        text={`${q.expected_answer ?? ""}${q.expected_unit ? ` ${q.expected_unit}` : ""}`}
                      />
                    </div>
                  </div>
                </div>

                {q.feedback && (
                  <div className="rounded-2xl bg-surface-container-low border border-outline-variant/60 px-4 py-3 text-xs text-on-surface">
                    <FormattedContent text={q.feedback} className="text-xs" />
                  </div>
                )}

                {q.marking_rubric && q.marking_rubric.length > 0 && (
                  <div className="rounded-2xl bg-primary-subtle/45 border border-primary/15 px-4 py-3 space-y-1.5">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-primary">
                      NEB Step-Marking Rubric
                    </div>
                    <ul className="space-y-1 text-xs text-on-surface">
                      {q.marking_rubric.map((step, rIdx) => (
                        <li
                          key={rIdx}
                          className="flex items-start justify-between gap-3"
                        >
                          <span className="leading-snug">
                            <InlineMathText text={step.criterion} />
                          </span>
                          <span className="shrink-0 font-mono-math font-bold text-primary tabular-nums">
                            {step.points}m
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-mono-math text-on-surface-variant">
                    Graded by: {q.evaluation_method ?? "deterministic"}
                  </span>
                  {!correct && (
                    <Link
                      to={`/tutor?subjectId=${assessment.subject_id}${
                        q.topic_id ? `&topicId=${q.topic_id}` : ""
                      }&mode=learn&prompt=${encodeURIComponent(
                        `I missed this question: "${q.prompt}". Can you guide me through it in Learn Mode?`,
                      )}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent-subtle px-3 py-1 text-xs font-bold text-on-accent-container hover:bg-accent-container/60 transition-colors"
                    >
                      <MessageSquareText className="w-3.5 h-3.5 text-accent" />
                      Ask Gyaana in Learn Mode
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* RIGHT: Section Breakdown, Topic Breakdown & Recommended Revision */}
        <aside className="lg:col-span-4 space-y-5">
          {res.section_breakdown && res.section_breakdown.length > 0 && (
            <div className="rounded-3xl bg-surface/95 border border-outline-variant/85 p-6 shadow-sm space-y-4">
              <h3 className="font-display text-lg font-extrabold text-on-surface">
                Section breakdown
              </h3>
              <div className="space-y-3">
                {res.section_breakdown.map((sec) => (
                  <div key={sec.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-on-surface">{sec.name}</span>
                      <span className="font-mono-math font-bold tabular-nums text-on-surface-variant">
                        {sec.score}/{sec.max_score} ({sec.accuracy_percentage.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          sec.accuracy_percentage < 35
                            ? "bg-error"
                            : sec.accuracy_percentage < 65
                              ? "bg-warning"
                              : "bg-primary"
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(4, sec.accuracy_percentage))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-3xl bg-surface/95 border border-outline-variant/85 p-6 shadow-sm space-y-4">
            <h3 className="font-display text-lg font-extrabold text-on-surface">
              Topic breakdown
            </h3>
            <div className="space-y-3.5">
              {res.topic_breakdown.map((entry) => (
                <div key={entry.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-on-surface truncate">
                      {entry.name}
                    </span>
                    <span className="font-mono-math font-bold tabular-nums text-on-surface-variant">
                      {entry.accuracy_percentage.toFixed(0)}% ({entry.correct}/{entry.attempts})
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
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
              <div className="pt-4 border-t border-outline-variant/70 space-y-2">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                  By difficulty
                </h4>
                {res.difficulty_breakdown.map((d) => (
                  <div
                    key={d.name}
                    className="flex items-center justify-between text-xs capitalize"
                  >
                    <span className="font-medium text-on-surface">{d.name}</span>
                    <span className="font-mono-math font-bold tabular-nums text-on-surface-variant">
                      {d.accuracy_percentage.toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl bg-surface/95 border border-outline-variant/85 p-6 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" />
              <h3 className="font-display text-lg font-extrabold text-on-surface">
                Recommended revision
              </h3>
            </div>
            {recommendations.length === 0 ? (
              <p className="text-xs text-on-surface-variant leading-relaxed">
                No urgent revision items right now. Try a harder practice quiz!
              </p>
            ) : (
              <div className="space-y-2.5">
                {recommendations.slice(0, 3).map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-2xl border border-outline-variant/80 bg-surface-container-low/80 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-on-surface">
                        {rec.topic_title}
                      </span>
                      <PriorityBadge priority={rec.priority} />
                    </div>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      {rec.reason}
                    </p>
                    <Link
                      to={`/quizzes?subjectId=${rec.subject_id}&topicId=${rec.topic_id}&difficulty=${rec.target_difficulty}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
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
              className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-on-primary hover:bg-secondary shadow-sm transition-colors"
            >
              Take another quiz
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function QuizResultsPage() {
  const { assessmentId } = useParams<{ assessmentId: string }>();
  return <QuizResultsSection assessmentId={assessmentId} />;
}

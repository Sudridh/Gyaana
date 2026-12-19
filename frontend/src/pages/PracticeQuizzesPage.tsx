import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpenText,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  Sparkles,
} from "lucide-react";
import { assessmentsApi, curriculumApi } from "../api/client";
import type {
  AssessmentHistoryItem,
  AssessmentResponse,
  Chapter,
  DifficultyLevel,
  QuestionType,
  Subject,
  Topic,
} from "../api/types";
import { FormulaSheetDrawer } from "../components/FormulaSheetDrawer";
import { InlineMathText } from "../components/FormattedContent";
import { useAuth } from "../context/AuthContext";

const QUESTION_TYPE_OPTIONS: Array<{ value: QuestionType; label: string }> = [
  { value: "mcq", label: "MCQ" },
  { value: "numerical", label: "Numerical" },
  { value: "short_answer", label: "Short answer" },
  { value: "conceptual", label: "Conceptual" },
  { value: "exam_oriented", label: "Exam-oriented" },
];

export function PracticeQuizzesPage() {
  const { student } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [history, setHistory] = useState<AssessmentHistoryItem[]>([]);

  // Configurator state
  const [subjectId, setSubjectId] = useState(searchParams.get("subjectId") ?? "");
  const [chapterId, setChapterId] = useState("");
  const [topicId, setTopicId] = useState(searchParams.get("topicId") ?? "");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(
    (["easy", "medium", "hard"].includes(searchParams.get("difficulty") ?? "")
      ? (searchParams.get("difficulty") as DifficultyLevel)
      : "medium"),
  );
  const [questionTypes, setQuestionTypes] = useState<QuestionType[]>(["mcq", "numerical"]);
  const [questionCount, setQuestionCount] = useState(4);

  // Active quiz state
  const [activeQuiz, setActiveQuiz] = useState<AssessmentResponse | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [questionTimers, setQuestionTimers] = useState<Record<string, number>>({});

  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formulasOpen, setFormulasOpen] = useState(false);

  useEffect(() => {
    if (!student) return;
    let active = true;
    Promise.all([
      curriculumApi.subjects({ grade_id: student.grade_id, stream: student.stream }),
      assessmentsApi.history({ limit: 8 }),
    ])
      .then(([subjs, hist]) => {
        if (!active) return;
        setSubjects(subjs);
        setHistory(hist);
        setSubjectId((prev) => {
          if (prev) return prev;
          const phy = subjs.find((s) => s.code === "PHY-11");
          return phy?.id ?? subjs[0]?.id ?? "";
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [student]);

  useEffect(() => {
    if (!subjectId) {
      setChapters([]);
      setTopics([]);
      return;
    }
    let active = true;
    Promise.all([
      curriculumApi.chapters({ subject_id: subjectId }),
      curriculumApi.topics({ subject_id: subjectId }),
    ])
      .then(([chList, tList]) => {
        if (!active) return;
        setChapters(chList);
        setTopics(tList);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [subjectId]);

  useEffect(() => {
    const resumeId = searchParams.get("resumeId");
    if (!resumeId) return;
    assessmentsApi
      .get(resumeId)
      .then((quiz) => {
        if (quiz.status === "submitted") {
          navigate(`/results/${quiz.id}`, { replace: true });
        } else {
          setActiveQuiz(quiz);
          setCurrentIndex(0);
          setAnswers({});
          setElapsedSeconds(0);
        }
      })
      .catch(() => {});
  }, [searchParams, navigate]);

  // Quiz timer
  useEffect(() => {
    if (!activeQuiz || activeQuiz.status !== "generated") return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
      const q = activeQuiz.questions[currentIndex];
      if (q) {
        setQuestionTimers((prev) => ({ ...prev, [q.id]: (prev[q.id] ?? 0) + 1 }));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeQuiz, currentIndex]);

  const toggleQuestionType = (qt: QuestionType) => {
    setQuestionTypes((prev) => {
      if (prev.includes(qt)) {
        return prev.length === 1 ? prev : prev.filter((t) => t !== qt);
      }
      return [...prev, qt];
    });
  };

  const handleGenerate = async () => {
    if (!subjectId) {
      setError("Select a subject first.");
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const quiz = await assessmentsApi.generate({
        subject_id: subjectId,
        chapter_id: chapterId || null,
        topic_id: topicId || null,
        difficulty,
        question_count: questionCount,
        question_types: questionTypes,
        language: student?.preferred_language,
      });
      setActiveQuiz(quiz);
      setCurrentIndex(0);
      setAnswers({});
      setElapsedSeconds(0);
      setQuestionTimers({});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate quiz.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async () => {
    if (!activeQuiz) return;
    const submission = activeQuiz.questions
      .filter((q) => (answers[q.id] ?? "").trim().length > 0)
      .map((q) => ({
        question_id: q.id,
        answer: answers[q.id].trim(),
        time_taken_seconds: questionTimers[q.id] ?? undefined,
      }));

    if (submission.length === 0) {
      setError("Please answer at least one question before submitting.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const evaluated = await assessmentsApi.submit(activeQuiz.id, submission);
      navigate(`/results/${evaluated.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit quiz.");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTopics = chapterId
    ? topics.filter((t) => t.chapter_id === chapterId)
    : topics;
  const activeQuestion = activeQuiz?.questions[currentIndex];
  const answeredCount = activeQuiz
    ? activeQuiz.questions.filter((q) => (answers[q.id] ?? "").trim().length > 0).length
    : 0;
  const formattedTime = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(
    elapsedSeconds % 60,
  ).padStart(2, "0")}`;

  return (
    <div className="mx-auto max-w-[1280px] p-4 sm:p-6">
      {error && (
        <div className="mb-4 rounded-md bg-error-container text-on-error-container px-4 py-3 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Quiz Configurator */}
        <aside className="lg:col-span-4 rounded-md bg-surface border border-outline-variant p-5 space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-on-surface">Configure quiz</h2>
              <p className="text-xs text-on-surface-variant">
                Tailor grade-aligned questions to target specific NEB chapters and topics.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFormulasOpen(true)}
              className="shrink-0 inline-flex items-center gap-1 rounded-DEFAULT border border-outline-variant bg-surface-container-low px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary-subtle transition-colors"
              title="Open NEB Formula Sheet"
            >
              <BookOpenText className="w-3.5 h-3.5" />
              Formulas
            </button>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1">
                Subject
              </label>
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setChapterId("");
                  setTopicId("");
                }}
                className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-secondary focus:ring-secondary"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1">
                Chapter (optional)
              </label>
              <select
                value={chapterId}
                onChange={(e) => {
                  setChapterId(e.target.value);
                  setTopicId("");
                }}
                className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-secondary focus:ring-secondary"
              >
                <option value="">All chapters</option>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.chapter_number}. {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1">
                Topic (recommended for weakness tracking)
              </label>
              <select
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3 py-2 text-sm focus:border-secondary focus:ring-secondary"
              >
                <option value="">General chapter mix</option>
                {filteredTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1.5">
                Difficulty
              </label>
              <div className="grid grid-cols-3 rounded-DEFAULT bg-surface-container p-1">
                {(["easy", "medium", "hard"] as DifficultyLevel[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDifficulty(level)}
                    className={`rounded-sm py-1.5 text-xs font-semibold capitalize transition-colors ${
                      difficulty === level
                        ? "bg-surface text-primary shadow-subtle"
                        : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface mb-1.5">
                Question types
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUESTION_TYPE_OPTIONS.map((opt) => {
                  const selected = questionTypes.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleQuestionType(opt.value)}
                      className={`px-2.5 py-1.5 rounded-DEFAULT text-xs font-medium border transition-colors ${
                        selected
                          ? "bg-primary-subtle border-primary text-primary"
                          : "bg-surface border-outline-variant text-on-surface-variant hover:bg-surface-container"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-on-surface">
                  Number of questions
                </label>
                <span className="text-xs font-semibold text-primary tabular-nums">
                  {questionCount}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>

            <button
              type="button"
              disabled={generating || !subjectId}
              onClick={() => void handleGenerate()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-DEFAULT bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary hover:bg-secondary disabled:opacity-60 transition-colors"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {generating ? "Generating quiz..." : "Generate quiz"}
            </button>
          </div>

          {history.length > 0 && (
            <div className="pt-4 border-t border-outline-variant">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant mb-2">
                Recent quizzes
              </h3>
              <div className="space-y-1.5">
                {history.slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.status === "submitted") {
                        navigate(`/results/${item.id}`);
                      } else {
                        navigate(`/quizzes?resumeId=${item.id}`);
                      }
                    }}
                    className="w-full flex items-center justify-between gap-2 rounded-DEFAULT px-2.5 py-2 text-left text-xs hover:bg-surface-container transition-colors"
                  >
                    <span className="truncate font-medium text-on-surface">{item.title}</span>
                    <span className="shrink-0 tabular-nums text-on-surface-variant">
                      {item.percentage !== null ? `${item.percentage.toFixed(0)}%` : "Resume"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT: Active Quiz Interface */}
        <section className="lg:col-span-8">
          {!activeQuiz || !activeQuestion ? (
            <div className="rounded-md bg-surface border border-dashed border-outline-variant p-12 text-center">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary-subtle text-primary mx-auto mb-3">
                <ClipboardCheck className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-semibold text-on-surface">
                Ready to practice?
              </h2>
              <p className="text-sm text-on-surface-variant mt-1 max-w-md mx-auto">
                Choose a subject, topic, difficulty, and question format on the left, then generate your personalized quiz.
              </p>
            </div>
          ) : (
            <div className="rounded-md bg-surface border border-outline-variant p-6 space-y-6">
              {/* Progress & Timer */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-on-surface">
                      {activeQuiz.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-on-surface-variant">
                      <span className="tabular-nums font-medium">
                        Question {currentIndex + 1} of {activeQuiz.questions.length}
                      </span>
                      <span>·</span>
                      <span className="capitalize">{activeQuestion.difficulty}</span>
                      <span>·</span>
                      <span className="capitalize">
                        {activeQuestion.question_type.replace("_", " ")}
                      </span>
                      {activeQuiz.curriculum_grounded && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success-container/70 text-on-success-container px-2 py-0.5 text-[11px] font-medium">
                          <BookMarked className="w-3 h-3" />
                          Grounded
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-DEFAULT bg-surface-container px-3 py-1.5 text-xs font-semibold font-mono text-on-surface tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-on-surface-variant" />
                    {formattedTime}
                  </div>
                </div>

                <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-200"
                    style={{
                      width: `${((currentIndex + 1) / activeQuiz.questions.length) * 100}%`,
                    }}
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {activeQuiz.questions.map((q, idx) => {
                    const isCurrent = idx === currentIndex;
                    const isAnswered = (answers[q.id] ?? "").trim().length > 0;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        className={`h-7 w-7 rounded-sm text-xs font-semibold tabular-nums border transition-colors ${
                          isCurrent
                            ? "bg-primary text-on-primary border-primary"
                            : isAnswered
                              ? "bg-accent-subtle text-on-accent-container border-accent/40"
                              : "bg-surface text-on-surface-variant border-outline-variant hover:bg-surface-container"
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Question Statement */}
              <div className="space-y-3 pt-2 border-t border-outline-variant">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-lg font-semibold text-on-surface leading-snug">
                    <InlineMathText text={activeQuestion.prompt} />
                  </h3>
                  <span className="shrink-0 rounded-full bg-surface-container px-2.5 py-0.5 text-xs font-semibold text-on-surface-variant tabular-nums">
                    {activeQuestion.max_points} pt{activeQuestion.max_points !== 1 ? "s" : ""}
                  </span>
                </div>

                {activeQuestion.given_values &&
                  Object.keys(activeQuestion.given_values).length > 0 && (
                    <div className="rounded-DEFAULT bg-surface-container-low border border-outline-variant p-3 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                      <span className="font-semibold text-on-surface">Given:</span>
                      {Object.entries(activeQuestion.given_values).map(([k, v]) => (
                        <span key={k} className="font-mono text-on-surface-variant">
                          {k} = <strong className="text-on-surface">{String(v)}</strong>
                        </span>
                      ))}
                    </div>
                  )}
              </div>

              {/* Answer Controls */}
              {activeQuestion.question_type === "mcq" ? (
                <div className="space-y-2.5">
                  {activeQuestion.options.map((opt) => {
                    const selected = answers[activeQuestion.id] === opt.label;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [activeQuestion.id]: opt.label,
                          }))
                        }
                        className={`w-full flex items-center gap-3.5 rounded-DEFAULT border px-4 py-3.5 text-left transition-colors ${
                          selected
                            ? "border-primary bg-primary-subtle text-on-primary-container"
                            : "border-outline-variant bg-surface hover:bg-surface-container-low text-on-surface"
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-xs font-bold ${
                            selected
                              ? "bg-primary text-on-primary"
                              : "bg-surface-container text-on-surface-variant"
                          }`}
                        >
                          {opt.label}
                        </span>
                        <span className="text-sm font-medium">
                          <InlineMathText text={opt.text} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : activeQuestion.question_type === "numerical" ? (
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-on-surface">
                    Enter your numerical answer
                    {activeQuestion.expected_unit && (
                      <span className="text-on-surface-variant">
                        {" "}
                        (unit: <code className="font-mono">{activeQuestion.expected_unit}</code>)
                      </span>
                    )}
                  </label>
                  <input
                    value={answers[activeQuestion.id] ?? ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [activeQuestion.id]: e.target.value,
                      }))
                    }
                    placeholder={
                      activeQuestion.expected_unit
                        ? `e.g., 12 ${activeQuestion.expected_unit}`
                        : "e.g., 12"
                    }
                    className="w-full max-w-sm rounded-DEFAULT border border-outline-variant bg-surface px-3.5 py-2.5 font-mono text-sm focus:border-secondary focus:ring-secondary"
                  />
                  <p className="text-xs text-on-surface-variant">
                    Accepts decimals, fractions (e.g. 3/2), scientific notation (e.g. 3e8), and equivalent SI units.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-on-surface">
                    Your response
                  </label>
                  <textarea
                    rows={5}
                    value={answers[activeQuestion.id] ?? ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [activeQuestion.id]: e.target.value,
                      }))
                    }
                    placeholder="Write your clear, step-by-step explanation here..."
                    className="w-full rounded-DEFAULT border border-outline-variant bg-surface px-3.5 py-2.5 text-sm focus:border-secondary focus:ring-secondary"
                  />
                </div>
              )}

              {/* Footer Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-outline-variant">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 rounded-DEFAULT border border-outline-variant bg-surface px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-container disabled:opacity-40 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Previous
                </button>

                <span className="text-xs text-on-surface-variant tabular-nums">
                  {answeredCount}/{activeQuiz.questions.length} answered
                </span>

                {currentIndex < activeQuiz.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentIndex((i) =>
                        Math.min(activeQuiz.questions.length - 1, i + 1),
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-DEFAULT bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-secondary transition-colors"
                  >
                    Next question
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSubmit()}
                    className="inline-flex items-center gap-1.5 rounded-DEFAULT bg-accent px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60 transition"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    {submitting ? "Evaluating..." : "Submit quiz"}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {formulasOpen && (
        <FormulaSheetDrawer
          initialSubject={
            subjects.find((s) => s.id === subjectId)?.code.startsWith("MATH")
              ? "math"
              : "physics"
          }
          onClose={() => setFormulasOpen(false)}
        />
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookMarked,
  BookOpenText,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Loader2,
  Sparkles,
} from "lucide-react";
import { assessmentsApi, curriculumApi } from "../api/client";
import type {
  AssessmentHistoryItem,
  AssessmentResponse,
  Chapter,
  DifficultyLevel,
  ExamBlueprint,
  ExamMode,
  PyqPatternFocus,
  QuestionType,
  Subject,
  Topic,
} from "../api/types";
import { FormulaSheetDrawer } from "../components/FormulaSheetDrawer";
import { InlineMathText } from "../components/FormattedContent";
import { InfoTip, MetricChip } from "../components/VisualCues";
import { useAuth } from "../context/AuthContext";

const QUESTION_TYPE_OPTIONS: Array<{ value: QuestionType; label: string }> = [
  { value: "mcq", label: "MCQ" },
  { value: "numerical", label: "Numerical" },
  { value: "short_answer", label: "Short answer" },
  { value: "conceptual", label: "Conceptual" },
  { value: "exam_oriented", label: "Exam-oriented" },
];

const PATTERN_FOCUS_OPTIONS: Array<{ value: PyqPatternFocus; label: string }> = [
  { value: "mixed", label: "Mixed Board" },
  { value: "derivations_and_laws", label: "Derivations & Laws" },
  { value: "numerical_heavy", label: "Numerical Heavy" },
  { value: "conceptual_traps", label: "Conceptual Traps" },
];

export function PracticeQuizzesPage() {
  const { student } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [history, setHistory] = useState<AssessmentHistoryItem[]>([]);
  const [blueprints, setBlueprints] = useState<ExamBlueprint[]>([]);

  // Configurator state
  const [configTab, setConfigTab] = useState<"practice" | "exam">("exam");
  const [selectedExamMode, setSelectedExamMode] =
    useState<ExamMode>("old_is_gold_sprint");
  const [patternFocus, setPatternFocus] = useState<PyqPatternFocus>("mixed");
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
      assessmentsApi.blueprints(),
    ])
      .then(([subjs, hist, bps]) => {
        if (!active) return;
        setSubjects(subjs);
        setHistory(hist);
        setBlueprints(bps);
        if (student.grade_number <= 10 && bps.some((b) => b.mode === "see_model_set")) {
          setSelectedExamMode("see_model_set");
        }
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
      const isExamMode = configTab === "exam";
      const quiz = await assessmentsApi.generate({
        subject_id: subjectId,
        chapter_id: chapterId || null,
        topic_id: topicId || null,
        difficulty,
        question_count: isExamMode
          ? activeBlueprint?.total_questions ?? questionCount
          : questionCount,
        question_types: questionTypes,
        language: student?.preferred_language,
        exam_mode: isExamMode ? selectedExamMode : "practice",
        pyq_pattern_focus: isExamMode ? patternFocus : "mixed",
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
  const activeBlueprint =
    blueprints.find((bp) => bp.mode === selectedExamMode) ?? blueprints[0] ?? null;
  const activeQuestion = activeQuiz?.questions[currentIndex];
  const isExamActive = Boolean(activeQuiz?.exam_mode && activeQuiz.exam_mode !== "practice");
  const fullMarksTotal = activeQuiz
    ? activeQuiz.questions.reduce((sum, q) => sum + (q.max_points || 0), 0)
    : 0;
  const passMarksTotal = Math.round(fullMarksTotal * 0.35 * 100) / 100;
  const timeLimitSeconds = activeQuiz?.time_limit_minutes
    ? activeQuiz.time_limit_minutes * 60
    : null;
  const remainingSeconds =
    timeLimitSeconds !== null ? Math.max(0, timeLimitSeconds - elapsedSeconds) : null;
  const timerDisplaySeconds = remainingSeconds !== null ? remainingSeconds : elapsedSeconds;
  const answeredCount = activeQuiz
    ? activeQuiz.questions.filter((q) => (answers[q.id] ?? "").trim().length > 0).length
    : 0;
  const formattedTime = `${String(Math.floor(timerDisplaySeconds / 60)).padStart(2, "0")}:${String(
    timerDisplaySeconds % 60,
  ).padStart(2, "0")}`;

  // Group question indices by NEB section_group when present
  const groupedQuestions: Array<{ label: string; items: Array<{ idx: number; id: string }> }> =
    [];
  if (activeQuiz) {
    const hasGroups = activeQuiz.questions.some((q) => Boolean(q.section_group));
    if (hasGroups) {
      const map = new Map<string, Array<{ idx: number; id: string }>>();
      activeQuiz.questions.forEach((q, idx) => {
        const key = q.section_group || "Questions";
        const arr = map.get(key) ?? [];
        arr.push({ idx, id: q.id });
        map.set(key, arr);
      });
      for (const [label, items] of map.entries()) {
        groupedQuestions.push({ label, items });
      }
    }
  }

  return (
    <div className="mx-auto max-w-[1280px] p-4 sm:p-6 lg:p-8">
      {error && (
        <div className="mb-5 rounded-2xl border border-error/30 bg-error-container text-on-error-container px-4 py-3 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Quiz Configurator */}
        <aside className="lg:col-span-4 rounded-3xl bg-surface/95 border border-outline-variant/85 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold tracking-tight text-on-surface">
                {configTab === "exam" ? "NEB Exam Simulator" : "Custom Quiz"}
              </h2>
              <InfoTip
                text={
                  configTab === "exam"
                    ? "Group A/B/C paper structure modeled after NEB & Old is Gold."
                    : "Generate grade-aligned questions for any chapter or topic."
                }
              />
            </div>
            <button
              type="button"
              onClick={() => setFormulasOpen(true)}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary-subtle transition-colors cursor-pointer"
              title="Open NEB Formula Sheet"
            >
              <BookOpenText className="w-3.5 h-3.5" />
              Formulas
            </button>
          </div>

          {/* Mode Toggle: NEB / Old is Gold Exam vs Custom Quiz */}
          <div className="grid grid-cols-2 rounded-full bg-surface-container p-1 border border-outline-variant/70">
            <button
              type="button"
              onClick={() => setConfigTab("exam")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer ${
                configTab === "exam"
                  ? "bg-primary text-on-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              Old is Gold Exam
            </button>
            <button
              type="button"
              onClick={() => setConfigTab("practice")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-bold transition-all cursor-pointer ${
                configTab === "practice"
                  ? "bg-surface text-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              Custom Quiz
            </button>
          </div>

          <div className="space-y-4">
            {configTab === "exam" && blueprints.length > 0 && (
              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-on-surface">
                  Paper Blueprint
                </label>
                <div className="space-y-2">
                  {blueprints.map((bp) => {
                    const selected = bp.mode === selectedExamMode;
                    return (
                      <button
                        key={bp.mode}
                        type="button"
                        onClick={() => setSelectedExamMode(bp.mode)}
                        className={`w-full text-left rounded-2xl border p-3.5 transition-all cursor-pointer ${
                          selected
                            ? "border-primary bg-primary-subtle/80 shadow-sm"
                            : "border-outline-variant bg-surface-container-low/60 hover:border-secondary/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="font-display text-xs font-bold text-on-surface">
                            {bp.short_label}
                          </span>
                          <MetricChip value={`${bp.full_marks}m`} tone="primary" />
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <MetricChip value={`${bp.total_questions} Qs`} tone="neutral" />
                          <MetricChip value={`${bp.duration_minutes} min`} tone="neutral" />
                          <MetricChip value={`Pass ${bp.pass_percentage}%`} tone="accent" />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeBlueprint && (
                  <div className="rounded-2xl border border-accent/25 bg-accent-subtle/60 p-3 space-y-1.5">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-accent">
                      Specification Grid
                    </div>
                    {activeBlueprint.sections.map((sec) => (
                      <div
                        key={sec.group_code}
                        className="flex items-center justify-between text-[11px]"
                      >
                        <span className="font-semibold text-on-surface">
                          {sec.group_code} ({sec.question_count} × {sec.marks_per_question}m)
                        </span>
                        <span className="font-mono-math font-bold text-on-accent-container tabular-nums">
                          {sec.section_total_marks} marks
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1.5">
                    PYQ Pattern Focus
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PATTERN_FOCUS_OPTIONS.map((opt) => {
                      const active = patternFocus === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setPatternFocus(opt.value)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                            active
                              ? "bg-accent text-white border-accent shadow-sm"
                              : "bg-surface border-outline-variant text-on-surface-variant hover:bg-surface-container"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-on-surface mb-1.5">
                Subject
              </label>
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setChapterId("");
                  setTopicId("");
                }}
                className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-3.5 py-2.5 text-sm font-medium focus:border-secondary focus:ring-secondary"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-on-surface mb-1.5">
                Chapter (optional)
              </label>
              <select
                value={chapterId}
                onChange={(e) => {
                  setChapterId(e.target.value);
                  setTopicId("");
                }}
                className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-3.5 py-2.5 text-sm font-medium focus:border-secondary focus:ring-secondary"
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
              <label className="block text-xs font-bold text-on-surface mb-1.5">
                Topic (recommended for weakness tracking)
              </label>
              <select
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-3.5 py-2.5 text-sm font-medium focus:border-secondary focus:ring-secondary"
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
              <label className="block text-xs font-bold text-on-surface mb-1.5">
                Difficulty
              </label>
              <div className="grid grid-cols-3 rounded-full bg-surface-container p-1 border border-outline-variant/70">
                {(["easy", "medium", "hard"] as DifficultyLevel[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDifficulty(level)}
                    className={`rounded-full py-1.5 text-xs font-bold capitalize transition-all cursor-pointer ${
                      difficulty === level
                        ? "bg-surface text-primary shadow-sm"
                        : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            {configTab === "practice" && (
              <>
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1.5">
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
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                            selected
                              ? "bg-primary-subtle border-primary/50 text-primary shadow-sm"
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
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-bold text-on-surface">
                      Number of questions
                    </label>
                    <span className="font-mono-math text-xs font-bold text-primary tabular-nums rounded-full bg-primary-subtle px-2.5 py-0.5">
                      {questionCount}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="gyaana-slider w-full bg-primary-container/60"
                  />
                </div>
              </>
            )}

            <button
              type="button"
              disabled={generating || !subjectId}
              onClick={() => void handleGenerate()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-on-primary hover:bg-secondary disabled:opacity-60 shadow-sm transition-all cursor-pointer"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {generating
                ? configTab === "exam"
                  ? "Building NEB exam paper..."
                  : "Generating quiz..."
                : configTab === "exam"
                  ? `Start ${activeBlueprint?.short_label ?? "NEB Exam"}`
                  : "Generate quiz"}
            </button>
          </div>

          {history.length > 0 && (
            <div className="pt-4 border-t border-outline-variant/70">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-2.5">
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
                    className="w-full flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-xs hover:bg-surface-container transition-colors cursor-pointer"
                  >
                    <span className="truncate font-semibold text-on-surface">
                      {item.title}
                    </span>
                    <span className="shrink-0 font-mono-math font-bold tabular-nums text-on-surface-variant">
                      {item.percentage !== null ? `${item.percentage.toFixed(0)}%` : "Resume"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT: Active Quiz macOS-Style Window */}
        <section className="lg:col-span-8">
          {!activeQuiz || !activeQuestion ? (
            <div className="rounded-3xl bg-surface/95 border border-dashed border-outline-variant p-12 text-center shadow-sm space-y-3">
              <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-subtle border border-primary/15 text-primary mx-auto">
                <ClipboardCheck className="w-7 h-7" />
              </div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-on-surface">
                Ready to practice?
              </h2>
              <p className="font-editorial text-base text-on-surface-variant max-w-md mx-auto leading-relaxed">
                Choose a subject, topic, difficulty, and question format on the left, then generate your personalized NEB quiz.
              </p>
            </div>
          ) : (
            <div className="rounded-3xl bg-surface/95 border border-outline-variant/85 shadow-md overflow-hidden">
              {/* macOS Window Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-surface-container-low/75 border-b border-outline-variant/80">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400/75" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/75" />
                    <span className="h-2.5 w-2.5 rounded-full bg-teal-400/75" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-extrabold text-on-surface truncate">
                      {activeQuiz.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-on-surface-variant">
                      <span className="tabular-nums font-semibold">
                        Question {currentIndex + 1} of {activeQuiz.questions.length}
                      </span>
                      <span>·</span>
                      <span className="capitalize">{activeQuestion.difficulty}</span>
                      <span>·</span>
                      <span className="capitalize">
                        {activeQuestion.question_type.replace("_", " ")}
                      </span>
                      {activeQuiz.curriculum_grounded && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success-container/75 text-on-success-container px-2.5 py-0.5 text-[10.5px] font-bold">
                          <BookMarked className="w-3 h-3" />
                          Grounded
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold font-mono-math tabular-nums shadow-sm ${
                    remainingSeconds !== null && remainingSeconds < 60
                      ? "bg-error-container border-error/40 text-on-error-container animate-pulse"
                      : remainingSeconds !== null && remainingSeconds < 300
                        ? "bg-warning-container border-warning/40 text-on-warning-container"
                        : "bg-surface border-outline-variant/80 text-on-surface"
                  }`}
                  title={remainingSeconds !== null ? "Time remaining" : "Elapsed time"}
                >
                  <Clock className="w-3.5 h-3.5 text-accent" />
                  {formattedTime}
                  {remainingSeconds !== null && (
                    <span className="text-[10px] font-sans font-semibold opacity-75">
                      left
                    </span>
                  )}
                </div>
              </div>

              {/* Official NEB / Old is Gold Examination Header Strip */}
              {isExamActive && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-2.5 bg-primary-subtle/60 border-b border-primary/15 text-[11px] font-bold text-on-surface">
                  <span className="inline-flex items-center gap-1.5 text-primary uppercase tracking-wider">
                    <FileText className="w-3.5 h-3.5" />
                    NEB / Old is Gold Simulation
                  </span>
                  <div className="flex flex-wrap items-center gap-3 font-mono-math tabular-nums">
                    <span>Full Marks: {fullMarksTotal}</span>
                    <span className="opacity-40">|</span>
                    <span>Pass Marks: {passMarksTotal} (35%)</span>
                    {activeQuiz.time_limit_minutes && (
                      <>
                        <span className="opacity-40">|</span>
                        <span>Time: {activeQuiz.time_limit_minutes} min</span>
                      </>
                    )}
                  </div>
                </div>
              )}

              <div className="p-6 space-y-6">
                {/* Progress & Question Navigator (grouped by A/B/C for exams) */}
                <div className="space-y-3">
                  <div className="h-2 w-full rounded-full bg-surface-container overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-300"
                      style={{
                        width: `${((currentIndex + 1) / activeQuiz.questions.length) * 100}%`,
                      }}
                    />
                  </div>

                  {groupedQuestions.length > 0 ? (
                    <div className="flex flex-wrap gap-3">
                      {groupedQuestions.map((grp) => (
                        <div
                          key={grp.label}
                          className="inline-flex items-center gap-1.5 rounded-2xl border border-outline-variant/70 bg-surface-container-low/70 px-2.5 py-1.5"
                        >
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-on-surface-variant pr-1">
                            {grp.label}
                          </span>
                          {grp.items.map(({ idx, id }) => {
                            const isCurrent = idx === currentIndex;
                            const isAnswered = (answers[id] ?? "").trim().length > 0;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => setCurrentIndex(idx)}
                                className={`h-7 w-7 rounded-full text-xs font-bold tabular-nums border transition-all cursor-pointer ${
                                  isCurrent
                                    ? "bg-primary text-on-primary border-primary shadow-sm"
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
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {activeQuiz.questions.map((q, idx) => {
                        const isCurrent = idx === currentIndex;
                        const isAnswered = (answers[q.id] ?? "").trim().length > 0;
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => setCurrentIndex(idx)}
                            className={`h-8 w-8 rounded-full text-xs font-bold tabular-nums border transition-all cursor-pointer ${
                              isCurrent
                                ? "bg-primary text-on-primary border-primary shadow-sm"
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
                  )}
                </div>

                {/* Question Statement */}
                <div className="space-y-3 pt-4 border-t border-outline-variant/70">
                  {(activeQuestion.section_group || activeQuestion.pyq_pattern_tag) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {activeQuestion.section_group && (
                        <span className="inline-flex items-center rounded-full bg-primary-subtle border border-primary/20 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                          {activeQuestion.section_group}
                        </span>
                      )}
                      {activeQuestion.pyq_pattern_tag && (
                        <span className="inline-flex items-center rounded-full bg-accent-subtle border border-accent/25 px-2.5 py-0.5 text-[11px] font-semibold text-on-accent-container">
                          {activeQuestion.pyq_pattern_tag}
                        </span>
                      )}
                      {activeQuestion.max_points >= 2 &&
                        (activeQuestion.question_type === "short_answer" ||
                          activeQuestion.question_type === "exam_oriented") && (
                          <span className="text-[11px] font-medium text-on-surface-variant">
                            NEB step-marking active
                          </span>
                        )}
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-4">
                    <h3 className="font-editorial text-lg sm:text-xl font-semibold text-on-surface leading-snug">
                      <InlineMathText
                        text={activeQuestion.prompt}
                        className="whitespace-pre-line"
                      />
                    </h3>
                    <span className="shrink-0 rounded-full bg-surface-container border border-outline-variant/70 px-3 py-1 text-xs font-bold text-on-surface-variant tabular-nums">
                      {activeQuestion.max_points} mark{activeQuestion.max_points !== 1 ? "s" : ""}
                    </span>
                  </div>

                  {activeQuestion.given_values &&
                    Object.keys(activeQuestion.given_values).length > 0 && (
                      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/80 p-3.5 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
                        <span className="font-bold text-on-surface">Given:</span>
                        {Object.entries(activeQuestion.given_values).map(([k, v]) => (
                          <span key={k} className="font-mono-math text-on-surface-variant">
                            {k} ={" "}
                            <strong className="text-on-surface">
                              <InlineMathText
                                text={Array.isArray(v) ? v.join(", ") : String(v)}
                              />
                            </strong>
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
                          className={`w-full flex items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-all cursor-pointer ${
                            selected
                              ? "border-primary bg-primary-subtle text-on-primary-container shadow-sm"
                              : "border-outline-variant bg-surface hover:border-secondary/50 hover:bg-surface-container-low text-on-surface"
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition-colors ${
                              selected
                                ? "bg-primary text-on-primary shadow-sm"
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
                  <div className="space-y-2.5">
                    <label className="block text-sm font-semibold text-on-surface">
                      Enter your numerical answer
                      {activeQuestion.expected_unit && (
                        <span className="text-on-surface-variant font-normal">
                          {" "}
                          (unit:{" "}
                          <code className="font-mono-math font-semibold">
                            <InlineMathText text={activeQuestion.expected_unit} />
                          </code>
                          )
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
                      className="w-full max-w-sm rounded-2xl border border-outline-variant bg-surface-container-low/70 px-4 py-3 font-mono-math text-sm focus:border-secondary focus:ring-secondary"
                    />
                    <p className="text-xs text-on-surface-variant">
                      Accepts decimals, fractions (e.g. 3/2), scientific notation (e.g. 3e8), and equivalent SI units.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-on-surface">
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
                      className="w-full rounded-2xl border border-outline-variant bg-surface-container-low/70 px-4 py-3 text-sm focus:border-secondary focus:ring-secondary"
                    />
                  </div>
                )}

                {/* Footer Navigation */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-outline-variant/70">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-4 py-2 text-sm font-semibold text-on-surface hover:bg-surface-container disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Previous
                  </button>

                  <span className="text-xs font-semibold text-on-surface-variant tabular-nums">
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
                      className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-sm font-bold text-on-primary hover:bg-secondary shadow-sm transition-colors cursor-pointer"
                    >
                      Next question
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleSubmit()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60 shadow-sm transition cursor-pointer"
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

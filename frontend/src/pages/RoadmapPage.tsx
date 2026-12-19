import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Atom,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Compass,
  Flame,
  Loader2,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { roadmapApi } from "../api/client";
import type {
  RoadmapResponse,
  RoadmapStatus,
  RoadmapStrategyResponse,
  RoadmapUnit,
} from "../api/types";
import { FormattedContent } from "../components/FormattedContent";
import {
  InfoTip,
  MetricChip,
  ProgressRing,
  SegmentedBar,
  StatusDots,
} from "../components/VisualCues";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const STATUS_META: Record<
  RoadmapStatus,
  { label: string; badgeClass: string; next: RoadmapStatus }
> = {
  not_started: {
    label: "Start",
    badgeClass:
      "border-outline-variant bg-surface text-on-surface-variant hover:border-primary/40",
    next: "in_progress",
  },
  in_progress: {
    label: "Learning",
    badgeClass: "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    next: "revised",
  },
  revised: {
    label: "Revised",
    badgeClass: "border-primary/35 bg-primary-subtle text-primary",
    next: "mastered",
  },
  mastered: {
    label: "Mastered",
    badgeClass:
      "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    next: "not_started",
  },
};

const GROUP_COLORS = [
  "bg-accent text-white",
  "bg-primary text-on-primary",
  "bg-indigo-600 text-white",
  "bg-amber-600 text-white",
];

const DAYS_OPTIONS = [
  { days: 14, label: "14d" },
  { days: 30, label: "30d" },
  { days: 60, label: "60d" },
];

const UNIT_SIM_MAP: Record<string, string> = {
  "electricity-magnetism": "lcr",
  "wave-and-optics": "optics",
  "heat-thermodynamics": "gas",
  "heat-thermo-11": "gas",
  "physical-chemistry-12": "gas",
  "physical-general-chem-11": "gas",
  "calculus-11": "calculus",
  "calculus-12": "calculus",
  "math-mechanics-12": "projectile",
  "see-physics-mechanics-heat": "projectile",
  "mechanics-11": "inclined",
  "rotational-shm-fluids": "inclined",
};

function getLabPathForUnit(unitSlug: string): string {
  const sim = UNIT_SIM_MAP[unitSlug];
  return sim ? `/lab?sim=${sim}` : "/lab";
}

export function RoadmapPage() {
  const { student } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [selectedGrade, setSelectedGrade] = useState<number | undefined>(undefined);
  const [selectedSubjectCode, setSelectedSubjectCode] = useState<string | undefined>(undefined);
  const [daysLeft, setDaysLeft] = useState<number>(30);

  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Collapsed by default so the full phased roadmap reads visually at a glance.
  const [expandedUnitSlug, setExpandedUnitSlug] = useState<string | null>(null);
  const [updatingSlug, setUpdatingSlug] = useState<string | null>(null);

  const [strategy, setStrategy] = useState<RoadmapStrategyResponse | null>(null);
  const [generatingStrategy, setGeneratingStrategy] = useState(false);

  const fetchRoadmap = useCallback(
    async (opts?: { grade?: number; subject?: string | null; days?: number }) => {
      setLoading(true);
      setError(null);
      try {
        const resolvedSubject =
          opts && "subject" in opts ? (opts.subject ?? undefined) : selectedSubjectCode;
        const data = await roadmapApi.get({
          grade_number: opts?.grade ?? selectedGrade,
          subject_code: resolvedSubject,
          days_left: opts?.days ?? daysLeft,
        });
        setRoadmap(data);
        setSelectedGrade(data.grade_number);
        setSelectedSubjectCode(data.active_subject.subject_code);
        setExpandedUnitSlug(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load roadmap.");
      } finally {
        setLoading(false);
      }
    },
    [selectedGrade, selectedSubjectCode, daysLeft],
  );

  useEffect(() => {
    void fetchRoadmap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGradeChange = (grade: number) => {
    setSelectedGrade(grade);
    setSelectedSubjectCode(undefined);
    setStrategy(null);
    void fetchRoadmap({ grade, subject: null, days: daysLeft });
  };

  const handleSubjectChange = (code: string) => {
    setSelectedSubjectCode(code);
    setStrategy(null);
    void fetchRoadmap({ grade: selectedGrade, subject: code, days: daysLeft });
  };

  const handleDaysChange = (days: number) => {
    setDaysLeft(days);
    setStrategy(null);
    void fetchRoadmap({ grade: selectedGrade, subject: selectedSubjectCode, days });
  };

  const handleStatusChange = async (unit: RoadmapUnit, nextStatus: RoadmapStatus) => {
    if (!roadmap || updatingSlug) return;
    setUpdatingSlug(unit.unit_slug);
    try {
      const res = await roadmapApi.updateUnit(unit.subject_code, unit.unit_slug, {
        grade_number: roadmap.grade_number,
        status: nextStatus,
        confidence_level:
          nextStatus === "mastered" ? 3 : nextStatus === "revised" ? 2 : 1,
      });

      setRoadmap((prev) => {
        if (!prev) return prev;
        const nextUnits = prev.active_subject.units.map((u) =>
          u.unit_slug === unit.unit_slug ? res.unit : u,
        );
        const nextSubjects = prev.subjects.map((s) =>
          s.subject_code === unit.subject_code
            ? {
                ...s,
                readiness_pct: res.subject_readiness_pct,
                estimated_theory_marks: res.subject_estimated_marks,
                units_mastered: nextUnits.filter((u) => u.status === "mastered").length,
              }
            : s,
        );
        const totalMastered = nextSubjects.reduce((acc, s) => acc + s.units_mastered, 0);
        return {
          ...prev,
          overall_readiness_pct: res.overall_readiness_pct,
          total_units_mastered: totalMastered,
          subjects: nextSubjects,
          active_subject: {
            ...prev.active_subject,
            readiness_pct: res.subject_readiness_pct,
            estimated_theory_marks: res.subject_estimated_marks,
            pass_safe: res.subject_estimated_marks >= prev.active_subject.theory_pass_marks,
            units: nextUnits,
          },
        };
      });
      showToast(
        `${unit.title}: ${STATUS_META[nextStatus].label}`,
        nextStatus === "mastered" ? "success" : "info",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not save progress.",
        "error",
      );
    } finally {
      setUpdatingSlug(null);
    }
  };

  const handleGenerateStrategy = async () => {
    if (!roadmap || generatingStrategy) return;
    setGeneratingStrategy(true);
    try {
      const resp = await roadmapApi.generateStrategy({
        grade_number: roadmap.grade_number,
        subject_code: roadmap.active_subject.subject_code,
        days_left: daysLeft,
        language: student?.preferred_language ?? "en",
      });
      setStrategy(resp);
      showToast("7-day plan ready", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not generate plan.",
        "error",
      );
    } finally {
      setGeneratingStrategy(false);
    }
  };

  const openTutorForUnit = (promptSeed: string, subjectId: string | null) => {
    const params = new URLSearchParams({ mode: "learn", prompt: promptSeed });
    if (subjectId) params.set("subjectId", subjectId);
    navigate(`/tutor?${params.toString()}`);
  };

  if (loading && !roadmap) {
    return (
      <div className="flex items-center justify-center h-[60vh] gap-2 text-on-surface-variant">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
        <span className="text-sm font-medium">Loading roadmap...</span>
      </div>
    );
  }

  if (!roadmap) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-3">
        <p className="text-sm text-error">{error ?? "Roadmap unavailable."}</p>
        <button
          type="button"
          onClick={() => void fetchRoadmap()}
          className="rounded-full bg-primary px-5 py-2 text-xs font-bold text-on-primary cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const activeSubj = roadmap.active_subject;
  const passMarkerPct = Math.round(
    (activeSubj.theory_pass_marks / activeSubj.theory_full_marks) * 100,
  );
  const phase4 = roadmap.phases.find((p) => p.phase_number === 4);

  return (
    <div className="mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {error && (
        <div className="rounded-2xl border border-error/30 bg-error-container text-on-error-container px-4 py-2.5 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Compact Top Control Bar */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary-subtle text-primary border border-primary/15">
            <Compass className="w-4 h-4" />
          </span>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-on-surface">
            Grade {roadmap.grade_number} Exam Roadmap
          </h2>
          {roadmap.is_preview_grade && (
            <MetricChip value="Preview" tone="primary" />
          )}
          <InfoTip text="Weighted by official NEB/CDC marks grids and fused with your live quiz performance." />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-surface-container p-1 border border-outline-variant/80">
            {roadmap.supported_grades.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => handleGradeChange(g)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-all cursor-pointer ${
                  roadmap.grade_number === g
                    ? "bg-primary text-on-primary shadow-sm"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {g === 10 ? "Gr 10" : g === 12 ? "Gr 12" : `Gr ${g}`}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 rounded-full bg-surface border border-outline-variant/80 px-2 py-1">
            <Calendar className="w-3.5 h-3.5 text-accent ml-1" />
            {DAYS_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => handleDaysChange(opt.days)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                  daysLeft === opt.days
                    ? "bg-accent text-white"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Readiness Ring + Highest-ROI Next Step */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-3xl border border-outline-variant/85 bg-surface/95 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center gap-5">
          <ProgressRing
            value={activeSubj.readiness_pct}
            size={84}
            strokeWidth={7}
          />
          <div className="flex-1 min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-2xl font-bold text-on-surface tabular-nums">
                  {activeSubj.estimated_theory_marks}
                  <span className="text-sm font-semibold text-on-surface-variant">
                    {" "}
                    / {activeSubj.theory_full_marks}m
                  </span>
                </span>
                <span className="text-xs font-semibold text-on-surface-variant">
                  {activeSubj.subject_name}
                </span>
              </div>
              <MetricChip
                icon={<ShieldCheck className="w-3 h-3" />}
                value={
                  activeSubj.pass_safe
                    ? "Pass-Safe"
                    : `Pass ≥ ${activeSubj.theory_pass_marks}m`
                }
                tone={activeSubj.pass_safe ? "success" : "warning"}
              />
            </div>

            <SegmentedBar
              value={activeSubj.readiness_pct}
              heightClass="h-3"
              markers={[
                {
                  pct: passMarkerPct,
                  colorClass: "bg-amber-500",
                  title: `NEB Pass: ${activeSubj.theory_pass_marks}m`,
                },
                {
                  pct: 80,
                  colorClass: "bg-emerald-500",
                  title: "Distinction: 80%",
                },
              ]}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-variant tabular-nums">
              <div className="flex items-center gap-2">
                <MetricChip
                  value={`${roadmap.overall_readiness_pct}%`}
                  label="overall"
                  tone="neutral"
                />
                <MetricChip
                  value={`${roadmap.total_units_mastered}/${roadmap.total_units}`}
                  label="mastered"
                  tone="neutral"
                />
              </div>
              <span>
                {activeSubj.theory_full_marks}m Theory · {activeSubj.practical_full_marks}m Prac
              </span>
            </div>
          </div>
        </div>

        {roadmap.highest_roi_next && (
          <div className="lg:col-span-5 rounded-3xl border border-primary/25 bg-surface/95 p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <MetricChip
                  icon={<Flame className="w-3 h-3" />}
                  value="Next Up"
                  tone="danger"
                />
                <MetricChip
                  value={`${roadmap.highest_roi_next.marks_weight}m`}
                  tone="primary"
                />
              </div>
              <h3 className="font-display text-base font-bold text-on-surface leading-snug">
                {roadmap.highest_roi_next.unit_title}
              </h3>
              <p className="text-xs text-on-surface-variant line-clamp-2">
                {roadmap.highest_roi_next.reason}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  openTutorForUnit(
                    roadmap.highest_roi_next!.tutor_prompt_seed,
                    roadmap.highest_roi_next!.subject_id,
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-on-primary hover:bg-secondary shadow-sm transition-colors cursor-pointer"
              >
                <MessageSquareText className="w-3.5 h-3.5" />
                Start Now
              </button>
              {roadmap.highest_roi_next.visual_lab_available && (
                <button
                  type="button"
                  onClick={() =>
                    navigate(getLabPathForUnit(roadmap.highest_roi_next!.unit_slug))
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-outline-variant bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-accent/50 hover:text-accent transition-colors cursor-pointer"
                >
                  <Atom className="w-3.5 h-3.5" />
                  Lab
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Subject Pills + Visual Proportional Marks/Time Bar */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {roadmap.subjects.map((subj) => {
            const active = subj.subject_code === activeSubj.subject_code;
            return (
              <button
                key={subj.subject_code}
                type="button"
                onClick={() => handleSubjectChange(subj.subject_code)}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all cursor-pointer ${
                  active
                    ? "bg-primary text-on-primary border-primary shadow-sm"
                    : "bg-surface text-on-surface border-outline-variant hover:border-secondary"
                }`}
              >
                <span>{subj.subject_name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active
                      ? "bg-on-primary/20 text-on-primary"
                      : "bg-surface-container text-on-surface-variant"
                  }`}
                >
                  {subj.readiness_pct}%
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-outline-variant/85 bg-surface/95 p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-on-surface">
              <Clock className="w-3.5 h-3.5 text-accent" />
              <span>
                Paper Split · {activeSubj.exam_duration_minutes / 60}h ·{" "}
                {activeSubj.theory_full_marks}m
              </span>
              <InfoTip text={activeSubj.exam_hall_tip} />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-on-surface-variant tabular-nums">
              {activeSubj.paper_groups.map((grp) => (
                <span key={grp.group_label} className="inline-flex items-center gap-1">
                  <strong className="text-on-surface">
                    {grp.group_label.replace("Group ", "")}:
                  </strong>
                  {grp.total_marks}m ({grp.recommended_minutes}min)
                </span>
              ))}
            </div>
          </div>

          {/* Visual proportional bar by marks weight */}
          <div className="flex h-7 w-full overflow-hidden rounded-xl border border-outline-variant/50">
            {activeSubj.paper_groups.map((grp, idx) => {
              const widthPct = (grp.total_marks / activeSubj.theory_full_marks) * 100;
              return (
                <div
                  key={grp.group_label}
                  style={{ width: `${widthPct}%` }}
                  title={`${grp.group_label}: ${grp.question_count}×${grp.marks_each}m = ${grp.total_marks}m · ${grp.recommended_minutes} min`}
                  className={`${
                    GROUP_COLORS[idx % GROUP_COLORS.length]
                  } flex items-center justify-center text-[11px] font-bold tabular-nums px-1 truncate`}
                >
                  {grp.group_label.replace("Group ", "")} · {grp.total_marks}m
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Phased Unit Cards (Collapsed by Default!) */}
      <section className="space-y-5">
        {roadmap.phases
          .filter((p) => p.phase_number <= 3)
          .map((phase) => {
            const phaseUnits = activeSubj.units.filter((u) => u.phase === phase.phase_number);
            if (phaseUnits.length === 0) return null;
            const phaseMarks = phaseUnits.reduce((acc, u) => acc + u.marks_weight, 0);

            return (
              <div key={phase.phase_number} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-on-primary text-xs font-bold">
                      {phase.phase_number}
                    </span>
                    <h3 className="font-display text-sm sm:text-base font-bold text-on-surface">
                      {phase.title.replace(/^Phase \d+:\s*/, "")}
                    </h3>
                    <MetricChip
                      value={`D${phase.day_start}–${phase.day_end}`}
                      tone="primary"
                    />
                  </div>
                  <MetricChip value={`${phaseMarks}m`} tone="neutral" />
                </div>

                <div className="space-y-2 pl-0 sm:pl-3.5 sm:border-l-2 sm:border-outline-variant/65">
                  {phaseUnits.map((unit) => {
                    const isExpanded = expandedUnitSlug === unit.unit_slug;
                    const meta = STATUS_META[unit.status];
                    const isUpdating = updatingSlug === unit.unit_slug;

                    return (
                      <div
                        key={unit.unit_slug}
                        className={`rounded-2xl border bg-surface/95 transition-all shadow-sm overflow-hidden ${
                          unit.status === "mastered"
                            ? "border-emerald-500/35"
                            : unit.is_weak_in_quizzes
                              ? "border-rose-500/35"
                              : "border-outline-variant/85"
                        }`}
                      >
                        {/* Clean Scannable Collapsed Row */}
                        <div className="px-4 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedUnitSlug(isExpanded ? null : unit.unit_slug)
                            }
                            className="flex-1 min-w-0 flex flex-wrap items-center gap-2.5 text-left cursor-pointer"
                          >
                            <span className="font-display text-sm font-bold text-on-surface truncate max-w-full">
                              {unit.title}
                            </span>
                            <MetricChip value={`${unit.marks_weight}m`} tone="primary" />
                            {unit.priority_tier === "high_yield" && (
                              <span title="High-Yield NEB Unit" className="text-rose-500">
                                <Flame className="w-3.5 h-3.5" />
                              </span>
                            )}
                            {unit.quiz_accuracy !== null && (
                              <MetricChip
                                value={`Quiz ${unit.quiz_accuracy.toFixed(0)}%`}
                                tone={unit.is_weak_in_quizzes ? "danger" : "success"}
                              />
                            )}
                          </button>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <div className="hidden md:flex items-center gap-2 w-24">
                              <SegmentedBar
                                value={unit.effective_mastery_pct}
                                heightClass="h-1.5"
                              />
                              <span className="text-[10.5px] font-bold tabular-nums text-on-surface-variant w-8 text-right">
                                {Math.round(unit.effective_mastery_pct)}%
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => void handleStatusChange(unit, meta.next)}
                              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors disabled:opacity-50 cursor-pointer ${meta.badgeClass}`}
                              title="Click to advance mastery status"
                            >
                              {isUpdating ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <StatusDots status={unit.status} />
                              )}
                              {meta.label}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedUnitSlug(isExpanded ? null : unit.unit_slug)
                              }
                              aria-label={isExpanded ? "Collapse unit" : "Expand unit"}
                              className="p-1.5 rounded-full border border-outline-variant/70 text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Progressive Disclosure Drawer */}
                        {isExpanded && (
                          <div className="border-t border-outline-variant/70 bg-surface-container-low/45 px-5 py-4 space-y-4">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-on-surface-variant">
                              <MetricChip value={unit.paper_slots} tone="neutral" />
                              <MetricChip value={`~${unit.teaching_hours}h`} tone="neutral" />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                                  <BookOpen className="w-3.5 h-3.5 text-primary" />
                                  Chapters
                                </div>
                                <ul className="space-y-1 text-xs text-on-surface leading-relaxed">
                                  {unit.chapters.map((ch, i) => (
                                    <li key={i} className="flex items-start gap-2">
                                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                                      <span>{ch}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>

                              <div className="space-y-3">
                                <div className="space-y-2">
                                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                                    <Target className="w-3.5 h-3.5 text-accent" />
                                    Key Focus
                                  </div>
                                  <ul className="space-y-1 text-xs text-on-surface leading-relaxed">
                                    {unit.must_know_focus.map((item, i) => (
                                      <li key={i} className="flex items-start gap-2">
                                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-accent shrink-0" />
                                        <span>{item}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>

                                {unit.examiner_traps.length > 0 && (
                                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-1">
                                    <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                                      <AlertTriangle className="w-3.5 h-3.5" />
                                      Exam Traps
                                    </div>
                                    <ul className="space-y-0.5 text-[11.5px] text-on-surface leading-snug list-disc list-inside">
                                      {unit.examiner_traps.map((trap, i) => (
                                        <li key={i}>{trap}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-outline-variant/65">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openTutorForUnit(unit.tutor_prompt_seed, unit.subject_id)
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-on-primary hover:bg-secondary transition-colors cursor-pointer"
                                >
                                  <MessageSquareText className="w-3.5 h-3.5" />
                                  AI Tutor
                                </button>
                                <button
                                  type="button"
                                  onClick={() => navigate("/quizzes")}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-3.5 py-1.5 text-xs font-semibold text-on-surface hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
                                >
                                  <ClipboardCheck className="w-3.5 h-3.5" />
                                  Quiz
                                </button>
                                {unit.visual_lab_available && (
                                  <button
                                    type="button"
                                    onClick={() => navigate(getLabPathForUnit(unit.unit_slug))}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent-subtle/60 px-3.5 py-1.5 text-xs font-bold text-accent hover:bg-accent-subtle transition-colors cursor-pointer"
                                  >
                                    <Atom className="w-3.5 h-3.5" />
                                    Visual Lab
                                  </button>
                                )}
                              </div>

                              <div className="inline-flex items-center gap-1">
                                {(
                                  ["not_started", "in_progress", "revised", "mastered"] as const
                                ).map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => void handleStatusChange(unit, st)}
                                    className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold border transition-colors cursor-pointer ${
                                      unit.status === st
                                        ? "bg-primary text-on-primary border-primary"
                                        : "bg-surface text-on-surface-variant border-outline-variant hover:text-on-surface"
                                    }`}
                                  >
                                    {STATUS_META[st].label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

        {/* Compact Phase 4 Final Sprint Banner */}
        {phase4 && (
          <div className="rounded-2xl border border-accent/30 bg-gradient-to-r from-surface to-accent-subtle/40 px-5 py-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-white text-xs font-bold">
                4
              </span>
              <span className="font-display text-sm sm:text-base font-bold text-on-surface">
                Final Recall &amp; Timed Mocks
              </span>
              <MetricChip
                value={`D${phase4.day_start}–${phase4.day_end}`}
                tone="accent"
              />
            </div>
            <button
              type="button"
              onClick={() => navigate("/quizzes")}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-bold text-white hover:opacity-95 shadow-sm shrink-0 transition-opacity cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" />
              Mock Exam
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Compact 1-Row On-Demand AI Game Plan Banner */}
      <section className="rounded-2xl border border-outline-variant/85 bg-surface/95 px-5 py-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <h3 className="font-display text-sm sm:text-base font-bold text-on-surface">
              7-Day AI Game Plan
            </h3>
            <MetricChip value={activeSubj.subject_name} tone="neutral" />
            <InfoTip text="Generates a personalized day-by-day schedule grounded in your readiness and highest-ROI NEB units." />
          </div>

          <button
            type="button"
            onClick={() => void handleGenerateStrategy()}
            disabled={generatingStrategy}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-secondary disabled:opacity-60 shadow-sm shrink-0 transition-colors cursor-pointer"
          >
            {generatingStrategy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {generatingStrategy
              ? "Drafting..."
              : strategy
                ? "Regenerate"
                : "Generate"}
          </button>
        </div>

        {strategy && (
          <div className="rounded-2xl border border-outline-variant/80 bg-surface-container-low/60 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline-variant/60">
              <div className="flex flex-wrap items-center gap-1.5">
                {strategy.priority_units.map((u) => (
                  <MetricChip key={u} value={u} tone="primary" />
                ))}
              </div>
              <span className="text-[11px] font-mono-math text-on-surface-variant">
                {strategy.provider_mode}
              </span>
            </div>
            <FormattedContent text={strategy.strategy_markdown} />
          </div>
        )}
      </section>
    </div>
  );
}

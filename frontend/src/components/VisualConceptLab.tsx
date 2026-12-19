import { useCallback, useEffect, useState, type ComponentType } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Activity,
  CheckCircle2,
  Flame,
  Gauge,
  Sigma,
  Target,
  Trophy,
  Waves,
} from "lucide-react";
import type { PreferredLanguage } from "../api/types";
import { useAppearance } from "../context/AppearanceContext";
import { CalculusStudioLab } from "./labs/CalculusStudioLab";
import { DoubleSlitLab } from "./labs/DoubleSlitLab";
import { GasPistonLab } from "./labs/GasPistonLab";
import { InclinedPlaneLab } from "./labs/InclinedPlaneLab";
import type { LabId, LabSubject } from "./labs/LabPrimitives";
import { LcrResonanceLab } from "./labs/LcrResonanceLab";
import { ProjectileLab } from "./labs/ProjectileLab";

interface VisualConceptLabProps {
  language: PreferredLanguage;
  compact?: boolean;
  onOpenTutorWithTopic?: (prompt: string) => void;
}

interface LabMeta {
  id: LabId;
  title: string;
  shortTag: string;
  grade: string;
  subjects: Array<Exclude<LabSubject, "all">>;
  icon: ComponentType<{ className?: string }>;
  weightBadge?: string;
}

const LABS: LabMeta[] = [
  {
    id: "projectile",
    title: "Projectile Arena",
    shortTag: "Kinematics",
    grade: "Gr 11",
    subjects: ["physics", "math"],
    icon: Target,
  },
  {
    id: "lcr",
    title: "LCR Resonance",
    shortTag: "AC Circuits",
    grade: "Gr 12",
    subjects: ["physics"],
    icon: Activity,
    weightBadge: "21m",
  },
  {
    id: "optics",
    title: "Double Slit",
    shortTag: "Wave Optics",
    grade: "Gr 12",
    subjects: ["physics"],
    icon: Waves,
    weightBadge: "15m",
  },
  {
    id: "calculus",
    title: "Calculus Studio",
    shortTag: "Integral & d/dx",
    grade: "Gr 11–12",
    subjects: ["math"],
    icon: Sigma,
    weightBadge: "20m",
  },
  {
    id: "inclined",
    title: "Inclined Plane",
    shortTag: "Newton's Laws",
    grade: "Gr 11",
    subjects: ["physics"],
    icon: Gauge,
  },
  {
    id: "gas",
    title: "Ideal Gas Piston",
    shortTag: "PV = nRT",
    grade: "Gr 11",
    subjects: ["physics", "chemistry"],
    icon: Flame,
  },
];

const SUBJECT_FILTERS: Array<{ id: LabSubject; label: string }> = [
  { id: "all", label: "All" },
  { id: "physics", label: "Physics" },
  { id: "math", label: "Math" },
  { id: "chemistry", label: "Chemistry" },
];

const VALID_LAB_IDS = new Set<LabId>(LABS.map((l) => l.id));
const CHALLENGES_KEY = "gyaana_lab_challenges";

function loadSolvedChallenges(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(CHALLENGES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, boolean>;
    }
    return {};
  } catch {
    return {};
  }
}

export function VisualConceptLab({
  language,
  compact = false,
  onOpenTutorWithTopic,
}: VisualConceptLabProps) {
  const { resolvedTheme } = useAppearance();
  const dark = resolvedTheme === "dark";

  const [searchParams, setSearchParams] = useSearchParams();
  const paramSim = searchParams.get("sim") as LabId | null;
  const initialLab: LabId =
    paramSim && VALID_LAB_IDS.has(paramSim) ? paramSim : "lcr";

  const [activeLab, setActiveLab] = useState<LabId>(initialLab);
  const [subjectFilter, setSubjectFilter] = useState<LabSubject>("all");
  const [solvedMap, setSolvedMap] = useState<Record<string, boolean>>(() =>
    loadSolvedChallenges(),
  );

  // Sync when URL ?sim= changes externally (e.g. clicking a Roadmap deep link)
  useEffect(() => {
    if (paramSim && VALID_LAB_IDS.has(paramSim) && paramSim !== activeLab) {
      setActiveLab(paramSim);
      setSubjectFilter("all");
    }
  }, [paramSim, activeLab]);

  const selectLab = (id: LabId) => {
    setActiveLab(id);
    const next = new URLSearchParams(searchParams);
    next.set("sim", id);
    setSearchParams(next, { replace: true });
  };

  const handleSolveChallenge = useCallback((id: LabId) => {
    setSolvedMap((prev) => {
      if (prev[id]) return prev;
      const next = { ...prev, [id]: true };
      try {
        window.localStorage.setItem(CHALLENGES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const visibleLabs =
    subjectFilter === "all"
      ? LABS
      : LABS.filter((l) => l.subjects.includes(subjectFilter));

  const solvedCount = LABS.filter((l) => solvedMap[l.id]).length;
  const commonProps = {
    dark,
    solved: Boolean(solvedMap[activeLab]),
    onSolveChallenge: () => handleSolveChallenge(activeLab),
    onAskTutor: onOpenTutorWithTopic,
  };

  return (
    <div
      className={
        compact
          ? "space-y-4"
          : "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5"
      }
    >
      {/* Compact Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-on-surface truncate">
            {language === "ne" ? "दृश्य प्रयोगशाला" : "Visual Lab Studio"}
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 font-mono-math shrink-0">
            <Trophy className="w-3 h-3" />
            {solvedCount} / {LABS.length}
          </span>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-container border border-outline-variant self-start sm:self-auto">
          {SUBJECT_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSubjectFilter(f.id)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                subjectFilter === f.id
                  ? "bg-surface text-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* 6-Lab Visual Selector Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {visibleLabs.map((lab) => {
          const Icon = lab.icon;
          const isActive = lab.id === activeLab;
          const isSolved = Boolean(solvedMap[lab.id]);
          return (
            <button
              key={lab.id}
              type="button"
              onClick={() => selectLab(lab.id)}
              className={`group relative rounded-2xl border p-3 text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                isActive
                  ? "bg-primary-subtle/75 border-primary/50 shadow-sm"
                  : "bg-surface border-outline-variant hover:border-primary/35 hover:bg-surface-container-low"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`inline-flex items-center justify-center w-7 h-7 rounded-xl transition-colors ${
                    isActive
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container text-on-surface-variant group-hover:text-primary"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <div className="flex items-center gap-1">
                  {isSolved ? (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-500"
                      aria-label="Mission Complete"
                    />
                  ) : null}
                  <span className="rounded-full bg-surface-container px-1.5 py-0.5 text-[9px] font-bold font-mono-math text-on-surface-variant">
                    {lab.grade}
                  </span>
                </div>
              </div>
              <div className="min-w-0">
                <div
                  className={`text-xs font-bold truncate ${
                    isActive ? "text-primary" : "text-on-surface"
                  }`}
                >
                  {lab.title}
                </div>
                <div className="flex items-center justify-between gap-1 text-[10px] text-on-surface-variant">
                  <span className="truncate">{lab.shortTag}</span>
                  {lab.weightBadge ? (
                    <span className="font-mono-math font-bold text-accent shrink-0">
                      {lab.weightBadge}
                    </span>
                  ) : null}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Interactive Simulation Viewport */}
      <div>
        {activeLab === "projectile" ? (
          <ProjectileLab {...commonProps} />
        ) : activeLab === "lcr" ? (
          <LcrResonanceLab {...commonProps} />
        ) : activeLab === "optics" ? (
          <DoubleSlitLab {...commonProps} />
        ) : activeLab === "calculus" ? (
          <CalculusStudioLab {...commonProps} />
        ) : activeLab === "inclined" ? (
          <InclinedPlaneLab {...commonProps} />
        ) : (
          <GasPistonLab {...commonProps} />
        )}
      </div>
    </div>
  );
}

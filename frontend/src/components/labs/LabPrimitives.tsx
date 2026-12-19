import { useEffect, useRef, type ReactNode } from "react";
import {
  CheckCircle2,
  MessageSquareText,
  Sparkles,
  Target,
} from "lucide-react";

export type LabId =
  | "projectile"
  | "lcr"
  | "optics"
  | "calculus"
  | "inclined"
  | "gas";

export type LabSubject = "all" | "physics" | "math" | "chemistry";

export interface LabCommonProps {
  dark: boolean;
  solved: boolean;
  onSolveChallenge: () => void;
  onAskTutor?: (prompt: string) => void;
}

export interface LabPalette {
  bg: string;
  bgSubtle: string;
  grid: string;
  gridMajor: string;
  axis: string;
  text: string;
  muted: string;
  indigo: string;
  indigoSoft: string;
  teal: string;
  tealSoft: string;
  emerald: string;
  emeraldSoft: string;
  amber: string;
  amberSoft: string;
  rose: string;
  roseSoft: string;
  border: string;
  surface: string;
}

export function getLabPalette(dark: boolean): LabPalette {
  if (dark) {
    return {
      bg: "#0B101C",
      bgSubtle: "#101625",
      grid: "rgba(148, 163, 184, 0.08)",
      gridMajor: "rgba(148, 163, 184, 0.16)",
      axis: "rgba(203, 213, 225, 0.42)",
      text: "#F1F5F9",
      muted: "#94A3B8",
      indigo: "#6C72FA",
      indigoSoft: "rgba(108, 114, 250, 0.22)",
      teal: "#14B8A6",
      tealSoft: "rgba(20, 184, 166, 0.22)",
      emerald: "#34D399",
      emeraldSoft: "rgba(52, 211, 153, 0.20)",
      amber: "#FBBF24",
      amberSoft: "rgba(251, 191, 36, 0.20)",
      rose: "#FB7185",
      roseSoft: "rgba(251, 113, 133, 0.22)",
      border: "rgba(148, 163, 184, 0.18)",
      surface: "#161D2C",
    };
  }
  return {
    bg: "#F8FAFC",
    bgSubtle: "#F1F5F9",
    grid: "rgba(15, 23, 42, 0.055)",
    gridMajor: "rgba(15, 23, 42, 0.11)",
    axis: "rgba(51, 65, 85, 0.55)",
    text: "#0F172A",
    muted: "#64748B",
    indigo: "#4F46E5",
    indigoSoft: "rgba(79, 70, 229, 0.14)",
    teal: "#0D9488",
    tealSoft: "rgba(13, 148, 136, 0.14)",
    emerald: "#059669",
    emeraldSoft: "rgba(5, 150, 105, 0.14)",
    amber: "#D97706",
    amberSoft: "rgba(217, 119, 6, 0.14)",
    rose: "#E11D48",
    roseSoft: "rgba(225, 29, 72, 0.14)",
    border: "rgba(15, 23, 42, 0.10)",
    surface: "#FFFFFF",
  };
}

/**
 * Tracks a canvas container's CSS size via ResizeObserver and keeps the
 * backing store scaled by window.devicePixelRatio for sharp retina rendering.
 */
export function useRetinaCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ width: 640, height: 380, dpr: 1 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      const width = Math.max(100, Math.floor(rect.width));
      const height = Math.max(100, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sizeRef.current = { width, height, dpr };
      if (
        canvas.width !== Math.floor(width * dpr) ||
        canvas.height !== Math.floor(height * dpr)
      ) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    window.addEventListener("resize", resize);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);

  return { canvasRef, sizeRef };
}

export function LabStageFrame({
  viewport,
  controls,
}: {
  viewport: ReactNode;
  controls: ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      <div className="lg:col-span-8 flex flex-col gap-3 min-w-0">
        {viewport}
      </div>
      <div className="lg:col-span-4 flex flex-col gap-3 min-w-0">
        {controls}
      </div>
    </div>
  );
}

export function SliderControl({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  displayValue,
  accentClass = "text-primary",
  colorDot,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  displayValue?: string;
  accentClass?: string;
  colorDot?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface">
          {colorDot ? (
            <span
              className="inline-block w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
              style={{ backgroundColor: colorDot }}
            />
          ) : null}
          {label}
        </span>
        <span
          className={`font-mono-math text-xs font-bold tabular-nums ${accentClass}`}
        >
          {displayValue ?? `${value}${unit ? ` ${unit}` : ""}`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="gyaana-slider w-full cursor-pointer"
        aria-label={label}
      />
    </div>
  );
}

export type TelemetryTone =
  | "neutral"
  | "indigo"
  | "teal"
  | "emerald"
  | "amber"
  | "rose";

const TONE_CLASSES: Record<TelemetryTone, string> = {
  neutral: "bg-surface-container-low border-outline-variant text-on-surface",
  indigo: "bg-primary-subtle/70 border-primary/25 text-primary",
  teal: "bg-accent-subtle/70 border-accent/25 text-accent",
  emerald:
    "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300",
  amber:
    "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300",
  rose: "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300",
};

export function TelemetryTile({
  label,
  value,
  sub,
  tone = "neutral",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: TelemetryTone;
}) {
  return (
    <div
      className={`rounded-xl border px-3 py-2 flex flex-col justify-between min-w-0 transition-colors ${TONE_CLASSES[tone]}`}
    >
      <span className="text-[10px] font-bold uppercase tracking-wider opacity-75 truncate">
        {label}
      </span>
      <div className="flex items-baseline gap-1 mt-0.5 min-w-0">
        <span className="font-mono-math text-sm sm:text-base font-bold tabular-nums truncate">
          {value}
        </span>
        {sub ? (
          <span className="font-mono-math text-[10px] opacity-75 truncate">
            {sub}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function ChallengeBanner({
  mission,
  solved,
  hintChip,
}: {
  mission: string;
  solved: boolean;
  hintChip?: string;
}) {
  return (
    <div
      className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-all duration-300 ${
        solved
          ? "bg-emerald-500/12 border-emerald-500/40 text-emerald-800 dark:text-emerald-200"
          : "bg-surface border-outline-variant text-on-surface"
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {solved ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
        ) : (
          <Target className="w-4 h-4 text-primary shrink-0" />
        )}
        <span className="text-xs font-semibold truncate sm:whitespace-normal leading-snug">
          {solved ? "Mission Complete · " : "Mission: "}
          <span className={solved ? "font-medium opacity-90" : "font-normal text-on-surface-variant"}>
            {mission}
          </span>
        </span>
      </div>
      {hintChip && !solved ? (
        <span className="hidden sm:inline-flex items-center gap-1 shrink-0 rounded-full bg-primary-subtle px-2 py-0.5 text-[10px] font-bold text-primary font-mono-math">
          <Sparkles className="w-2.5 h-2.5" />
          {hintChip}
        </span>
      ) : null}
    </div>
  );
}

export function PresetPills({
  presets,
}: {
  presets: Array<{ label: string; onClick: () => void; active?: boolean }>;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {presets.map((p) => (
        <button
          key={p.label}
          type="button"
          onClick={p.onClick}
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
            p.active
              ? "bg-primary text-on-primary border-primary shadow-sm"
              : "bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-primary/40"
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

export function AskTutorButton({
  onClick,
  label = "Ask AI Tutor",
}: {
  onClick?: () => void;
  label?: string;
}) {
  if (!onClick) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-on-primary hover:bg-secondary shadow-sm transition-colors cursor-pointer"
    >
      <MessageSquareText className="w-3.5 h-3.5" />
      <span>{label}</span>
    </button>
  );
}

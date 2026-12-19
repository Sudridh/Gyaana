import type { ReactNode } from "react";
import { Info } from "lucide-react";

/** Threshold-colored circular SVG gauge for instant score/readiness scanning. */
export function ProgressRing({
  value,
  size = 58,
  strokeWidth = 5.5,
  label,
  sublabel,
  colorClass,
}: {
  value: number | null | undefined;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  colorClass?: string;
}) {
  const safeVal =
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.min(100, value))
      : 0;
  const hasValue = typeof value === "number" && Number.isFinite(value);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safeVal / 100) * circumference;

  const autoStroke = !hasValue
    ? "text-outline-variant"
    : safeVal >= 75
      ? "text-emerald-500"
      : safeVal >= 50
        ? "text-primary"
        : safeVal >= 35
          ? "text-amber-500"
          : "text-rose-500";

  const centerText = label ?? (hasValue ? `${Math.round(safeVal)}%` : "—");

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-surface-container"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={hasValue ? offset : circumference}
          strokeLinecap="round"
          className={`${colorClass ?? autoStroke} transition-all duration-500 ease-out`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span
          className={`font-display font-bold tabular-nums text-on-surface ${
            size >= 76 ? "text-lg" : size >= 64 ? "text-sm" : "text-xs"
          }`}
        >
          {centerText}
        </span>
        {sublabel && (
          <span className="text-[9.5px] font-semibold text-on-surface-variant mt-0.5 tabular-nums">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

/** Horizontal progress bar with optional threshold markers (e.g. NEB pass / distinction). */
export function SegmentedBar({
  value,
  markers = [],
  heightClass = "h-2.5",
  fillClass,
}: {
  value: number;
  markers?: Array<{ pct: number; colorClass: string; title: string }>;
  heightClass?: string;
  fillClass?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const autoFill =
    fillClass ??
    (clamped >= 75
      ? "bg-emerald-500"
      : clamped >= 50
        ? "bg-gradient-to-r from-primary to-accent"
        : clamped >= 35
          ? "bg-amber-500"
          : "bg-primary");

  return (
    <div
      className={`relative w-full ${heightClass} rounded-full bg-surface-container overflow-hidden border border-outline-variant/50`}
    >
      <div
        className={`h-full rounded-full ${autoFill} transition-all duration-500`}
        style={{ width: `${clamped > 0 ? Math.max(3, clamped) : 0}%` }}
      />
      {markers.map((m, idx) => (
        <div
          key={idx}
          title={m.title}
          className={`absolute top-0 bottom-0 w-0.5 ${m.colorClass}`}
          style={{ left: `${Math.max(0, Math.min(100, m.pct))}%` }}
        />
      ))}
    </div>
  );
}

/** Compact icon + value pill replacing verbose micro-copy. */
export function MetricChip({
  icon,
  value,
  label,
  tone = "neutral",
}: {
  icon?: ReactNode;
  value: string | number;
  label?: string;
  tone?: "neutral" | "primary" | "accent" | "success" | "warning" | "danger";
}) {
  const toneClasses: Record<string, string> = {
    neutral: "border-outline-variant/75 bg-surface-container-low text-on-surface",
    primary: "border-primary/25 bg-primary-subtle text-primary",
    accent: "border-accent/25 bg-accent-subtle text-accent",
    success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    warning: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    danger: "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${toneClasses[tone]}`}
    >
      {icon}
      <span>{value}</span>
      {label && <span className="opacity-75 font-medium">{label}</span>}
    </span>
  );
}

/** 4-dot visual mastery progression cue (Not Started -> In Progress -> Revised -> Mastered). */
export function StatusDots({
  status,
}: {
  status: "not_started" | "in_progress" | "revised" | "mastered" | string;
}) {
  const filled =
    status === "mastered" ? 4 : status === "revised" ? 3 : status === "in_progress" ? 1 : 0;
  const activeColor =
    status === "mastered"
      ? "bg-emerald-500"
      : status === "revised"
        ? "bg-primary"
        : status === "in_progress"
          ? "bg-amber-500"
          : "bg-outline-variant";

  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {[0, 1, 2, 3].map((idx) => (
        <span
          key={idx}
          className={`h-1.5 w-1.5 rounded-full transition-colors ${
            idx < filled ? activeColor : "bg-outline-variant/65"
          }`}
        />
      ))}
    </span>
  );
}

/** Subtle hover/focus tooltip replacing verbose visible gray subtitles. */
export function InfoTip({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex items-center align-middle">
      <button
        type="button"
        aria-label={text}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-on-surface-variant/70 hover:text-primary focus:text-primary focus:outline-none cursor-help"
      >
        <Info className="w-3.5 h-3.5" />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 bottom-full z-40 mb-2 w-56 -translate-x-1/2 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-[11px] font-medium leading-snug text-on-surface shadow-lg opacity-0 scale-95 transition-all group-hover:opacity-100 group-hover:scale-100 group-focus-within:opacity-100 group-focus-within:scale-100"
      >
        {text}
      </span>
    </span>
  );
}

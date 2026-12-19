import type { MasteryStatus, Priority } from "../api/types";

const MASTERY_STYLES: Record<MasteryStatus, { label: string; className: string }> = {
  weak: {
    label: "Needs practice",
    className: "border border-error/25 bg-error-container text-on-error-container",
  },
  developing: {
    label: "Developing",
    className: "border border-warning/25 bg-warning-container text-on-warning-container",
  },
  proficient: {
    label: "Proficient",
    className: "border border-primary/25 bg-primary-container text-on-primary-container",
  },
  strong: {
    label: "Strong",
    className: "border border-success/25 bg-success-container text-on-success-container",
  },
  insufficient_data: {
    label: "More data needed",
    className: "border border-outline-variant/60 bg-surface-container text-on-surface-variant",
  },
};

export function MasteryBadge({ status }: { status: MasteryStatus }) {
  const cfg = MASTERY_STYLES[status] ?? MASTERY_STYLES.insufficient_data;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}

const PRIORITY_STYLES: Record<Priority, string> = {
  high: "border border-error/25 bg-error-container text-on-error-container",
  medium: "border border-warning/25 bg-warning-container text-on-warning-container",
  low: "border border-primary/25 bg-primary-subtle text-primary",
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wide ${PRIORITY_STYLES[priority]}`}
    >
      {priority}
    </span>
  );
}

import { Moon, Sun } from "lucide-react";

/** Minimal line-art Gyaana Guru emblem: stylized Nepali diyo flame + open textbook. */
export function GyaanaGuruLogo({
  className = "w-9 h-9",
  showWordmark = false,
  compact = false,
}: {
  className?: string;
  showWordmark?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${className} shrink-0`}
        aria-label="Gyaana Guru Emblem"
      >
        <path
          d="M11 16C11 9.9 15.9 5 22 5C28.1 5 33 9.9 33 16"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="2.5 3"
          className="text-teal-600/75 dark:text-teal-400/75"
          strokeLinecap="round"
        />
        <path
          d="M22 9.5C22 9.5 25.5 13.6 25.5 16.7C25.5 18.7 23.9 20.2 22 20.2C20.1 20.2 18.5 18.7 18.5 16.7C18.5 13.6 22 9.5 22 9.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-amber-600 dark:text-amber-400 fill-amber-500/20"
        />
        <path
          d="M16 21.5H28C27.2 24 24.9 25.5 22 25.5C19.1 25.5 16.8 24 16 21.5Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
          className="text-primary"
        />
        <path
          d="M6.5 28.5C10.5 26.8 16.5 27.2 22 30.2C27.5 27.2 33.5 26.8 37.5 28.5V37.2C33.2 35.6 27.2 36 22 38.8C16.8 36 10.8 35.6 6.5 37.2V28.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-primary fill-primary/10"
        />
        <path
          d="M22 30.2V38.8"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="text-secondary"
        />
      </svg>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <div className="flex items-baseline gap-1.5">
            <span
              className={`font-display font-extrabold tracking-tight text-on-surface ${
                compact ? "text-base" : "text-[20px]"
              }`}
            >
              Gyaana
            </span>
            <span className="font-devanagari text-[11px] font-semibold text-accent">
              ज्ञान
            </span>
          </div>
          {!compact && (
            <span className="text-[10.5px] font-medium text-on-surface-variant mt-0.5">
              NEB AI Tutor · Gr 8–12
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** Hand-drawn organic double-stroke SVG underline for the hero headline. */
export function HandDrawnUnderline({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 340 18"
      fill="none"
      preserveAspectRatio="none"
      className={`w-full h-3 sm:h-3.5 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M4 10.5C58 5.2 126 14.5 186 8.8C246 3.1 296 11.2 336 7.4"
        stroke="currentColor"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M26 15.2C102 12.2 212 13.5 314 11.8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeOpacity="0.45"
      />
    </svg>
  );
}

/** Tactile chunky DAY / NIGHT pill toggle inspired by editorial EdTech craft. */
export function DayNightToggle({
  dark,
  onToggle,
}: {
  dark: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={dark ? "Switch to Day mode" : "Switch to Night mode"}
      className={`group relative inline-flex items-center h-9 rounded-full border p-1 transition-all duration-200 cursor-pointer shadow-sm ${
        dark
          ? "bg-surface border-outline-variant hover:border-secondary/60 pl-2.5 pr-1 gap-1.5"
          : "bg-surface border-outline-variant hover:border-secondary/50 pl-1 pr-2.5 gap-1.5"
      }`}
    >
      {!dark && (
        <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-500 text-white shadow-sm transition-transform duration-200 group-hover:rotate-12">
          <Sun className="w-3.5 h-3.5 stroke-[2.4]" />
        </span>
      )}
      <span className="flex flex-col text-left leading-[1.02]">
        <span className="text-[9.5px] font-extrabold tracking-wider uppercase text-on-surface">
          {dark ? "NIGHT" : "DAY"}
        </span>
        <span className="text-[9px] font-medium text-on-surface-variant">mode</span>
      </span>
      {dark && (
        <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 via-indigo-500 to-violet-600 text-white ring-1 ring-indigo-300/40 shadow-sm transition-transform duration-200 group-hover:-rotate-12">
          <Moon className="w-3.5 h-3.5 stroke-[2.4]" />
        </span>
      )}
    </button>
  );
}

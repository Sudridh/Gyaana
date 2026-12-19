import { useEffect, useRef, useState } from "react";
import { Monitor, Moon, RotateCcw, Sun, Type } from "lucide-react";
import {
  useAppearance,
  type FontSizeScale,
  type FontStylePreset,
  type ThemeMode,
} from "../context/AppearanceContext";

const SIZE_OPTIONS: Array<{ value: FontSizeScale; label: string }> = [
  { value: "sm", label: "S" },
  { value: "md", label: "M" },
  { value: "lg", label: "L" },
  { value: "xl", label: "XL" },
];

const STYLE_OPTIONS: Array<{
  value: FontStylePreset;
  label: string;
  preview: string;
  previewClass: string;
}> = [
  {
    value: "sans",
    label: "Academic Sans",
    preview: "Inter · Clean & modern",
    previewClass: "font-[Inter,sans-serif]",
  },
  {
    value: "serif",
    label: "Textbook Serif",
    preview: "Source Serif · Reading focus",
    previewClass: "font-['Source_Serif_4',Georgia,serif]",
  },
  {
    value: "mono",
    label: "STEM Mono",
    preview: "Spline Mono · Formulas & code",
    previewClass: "font-['Spline_Sans_Mono',monospace]",
  },
  {
    value: "accessible",
    label: "High Legibility",
    preview: "Atkinson · Wide spacing",
    previewClass: "font-['Atkinson_Hyperlegible',sans-serif] tracking-wide",
  },
];

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string; icon: typeof Sun }> = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Auto", icon: Monitor },
];

export function AppearanceMenu() {
  const {
    theme,
    resolvedTheme,
    fontSize,
    fontStyle,
    setTheme,
    toggleDarkMode,
    setFontSize,
    setFontStyle,
    resetAppearance,
  } = useAppearance();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative flex items-center gap-1 print:hidden">
      {/* Quick 1-click Dark/Light toggle */}
      <button
        type="button"
        onClick={toggleDarkMode}
        className="p-2 rounded-DEFAULT border border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
        title={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      >
        {resolvedTheme === "dark" ? (
          <Sun className="w-4 h-4 text-warning" />
        ) : (
          <Moon className="w-4 h-4" />
        )}
      </button>

      {/* Typography & Theme popover toggle */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-DEFAULT border text-xs font-semibold transition-colors ${
          open
            ? "border-primary bg-primary-subtle text-primary"
            : "border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
        }`}
        title="Display, font size, and reading style"
        aria-expanded={open}
        aria-label="Appearance settings"
      >
        <Type className="w-4 h-4" />
        <span className="hidden sm:inline">Aa</span>
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-72 rounded-md border border-outline-variant bg-surface p-4 shadow-subtle space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
              Reading &amp; Display
            </h3>
            <button
              type="button"
              onClick={resetAppearance}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-on-surface-variant hover:text-primary"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          {/* Theme */}
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-on-surface">Theme</div>
            <div className="grid grid-cols-3 rounded-DEFAULT bg-surface-container p-1 gap-1">
              {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTheme(value)}
                  className={`inline-flex items-center justify-center gap-1 rounded-sm py-1.5 text-xs font-medium transition-colors ${
                    theme === value
                      ? "bg-surface text-primary shadow-subtle"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Font size */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-on-surface">Text size</span>
              <span className="text-[11px] text-on-surface-variant uppercase">
                {fontSize}
              </span>
            </div>
            <div className="grid grid-cols-4 rounded-DEFAULT bg-surface-container p-1 gap-1">
              {SIZE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFontSize(opt.value)}
                  className={`rounded-sm py-1.5 font-semibold transition-colors ${
                    opt.value === "sm"
                      ? "text-[11px]"
                      : opt.value === "md"
                        ? "text-xs"
                        : opt.value === "lg"
                          ? "text-sm"
                          : "text-base"
                  } ${
                    fontSize === opt.value
                      ? "bg-surface text-primary shadow-subtle"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font style */}
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-on-surface">Font style</div>
            <div className="space-y-1.5">
              {STYLE_OPTIONS.map((opt) => {
                const active = fontStyle === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFontStyle(opt.value)}
                    className={`w-full text-left rounded-DEFAULT border px-3 py-2 transition-colors ${
                      active
                        ? "border-primary bg-primary-subtle"
                        : "border-outline-variant bg-surface hover:bg-surface-container-low"
                    }`}
                  >
                    <div
                      className={`text-xs font-semibold ${
                        active ? "text-primary" : "text-on-surface"
                      } ${opt.previewClass}`}
                    >
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-on-surface-variant">
                      {opt.preview}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

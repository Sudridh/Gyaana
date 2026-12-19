import forms from "@tailwindcss/forms";

const cssVar = (name) => `rgb(var(${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: cssVar("--color-primary"),
        "on-primary": cssVar("--color-on-primary"),
        "primary-container": cssVar("--color-primary-container"),
        "on-primary-container": cssVar("--color-on-primary-container"),
        "primary-subtle": cssVar("--color-primary-subtle"),
        secondary: cssVar("--color-secondary"),
        "on-secondary": cssVar("--color-on-secondary"),
        "secondary-container": cssVar("--color-secondary-container"),
        "on-secondary-container": cssVar("--color-on-secondary-container"),
        accent: cssVar("--color-accent"),
        "on-accent": cssVar("--color-on-accent"),
        "accent-container": cssVar("--color-accent-container"),
        "on-accent-container": cssVar("--color-on-accent-container"),
        "accent-subtle": cssVar("--color-accent-subtle"),
        background: cssVar("--color-background"),
        "on-background": cssVar("--color-on-background"),
        surface: cssVar("--color-surface"),
        "on-surface": cssVar("--color-on-surface"),
        "surface-container-low": cssVar("--color-surface-container-low"),
        "surface-container": cssVar("--color-surface-container"),
        "surface-container-high": cssVar("--color-surface-container-high"),
        "on-surface-variant": cssVar("--color-on-surface-variant"),
        outline: cssVar("--color-outline"),
        "outline-variant": cssVar("--color-outline-variant"),
        success: cssVar("--color-success"),
        "on-success": cssVar("--color-on-success"),
        "success-container": cssVar("--color-success-container"),
        "on-success-container": cssVar("--color-on-success-container"),
        warning: cssVar("--color-warning"),
        "on-warning": cssVar("--color-on-warning"),
        "warning-container": cssVar("--color-warning-container"),
        "on-warning-container": cssVar("--color-on-warning-container"),
        error: cssVar("--color-error"),
        "on-error": cssVar("--color-on-error"),
        "error-container": cssVar("--color-error-container"),
        "on-error-container": cssVar("--color-on-error-container"),
      },
      fontFamily: {
        sans: ["var(--font-active)"],
        nepali: ["Noto Sans Devanagari", "Inter", "sans-serif"],
        mono: ["Spline Sans Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "8px",
        md: "12px",
        lg: "16px",
        full: "9999px",
      },
      boxShadow: {
        subtle: "var(--shadow-subtle)",
      },
    },
  },
  plugins: [forms],
};

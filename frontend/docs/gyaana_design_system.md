---
name: "Gyaana — Academic Clarity"
description: "A crisp, daylight-first EdTech design system combining deep academic indigo, calm slate surfaces, and bilingual Devanagari/Latin typography for focused NEB study."
---

## Overview

Gyaana is a personalized AI-powered learning platform built for Grade 8–12 Nepali students following the NEB curriculum. The visual language is **Academic Minimalism**: high-contrast daylight surfaces, structured grid alignment, restrained color accents, and generous breathing room around equations and explanations. Rather than mimicking generic dark-mode chatbots or playful consumer apps, Gyaana feels like a serious, modern study workspace—calm, trustworthy, and concept-first.

## Colors

The palette anchors on Deep Indigo (`#3730A3`) for primary actions and academic authority, supported by Electric Blue (`#4F46E5`) for interactive focus states and Teal (`#0D9488`) as a restrained accent for guided learning cues. Surfaces stay crisp and distraction-free on `#F8FAFC` background and `#FFFFFF` cards with subtle `#E2E8F0` borders. Semantic colors (`success`, `warning`, `error`) are reserved strictly for mastery status, quiz feedback, and validation states—never decorative fills.

```yaml
colors:
  primary: "#3730A3"
  on-primary: "#FFFFFF"
  primary-container: "#E2DFFF"
  on-primary-container: "#0F0069"
  primary-subtle: "#F2EFFF"
  secondary: "#4F46E5"
  on-secondary: "#FFFFFF"
  secondary-container: "#E2DFFF"
  on-secondary-container: "#1D00A5"
  accent: "#0D9488"
  on-accent: "#00201D"
  accent-container: "#B3FFF3"
  on-accent-container: "#003732"
  accent-subtle: "#F2FFFC"
  background: "#F8FAFC"
  on-background: "#172033"
  surface: "#FFFFFF"
  on-surface: "#172033"
  surface-container-low: "#F8FAFC"
  surface-container: "#F1F5F9"
  surface-container-high: "#E2E8F0"
  on-surface-variant: "#64748B"
  outline: "#94A3B8"
  outline-variant: "#E2E8F0"
  success: "#16A34A"
  on-success: "#002109"
  success-container: "#C5FFC8"
  on-success-container: "#005320"
  warning: "#D97706"
  on-warning: "#2F1500"
  warning-container: "#FFEDE3"
  on-warning-container: "#6E3900"
  error: "#DC2626"
  on-error: "#FFFFFF"
  error-container: "#FFEDEA"
  on-error-container: "#93000B"
```

## Typography

**Inter** serves as the primary interface and English academic typeface, paired with **Noto Sans Devanagari** for Nepali curriculum content and bilingual UI labels, and **Spline Sans Mono** for mathematical variables, code blocks, and tabular figures (`tabular-nums`). Line lengths are bounded for comfortable reading (`45–75` characters), with `1.5` line height on body copy and `1.2` on headings.

Icons: Lucide

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Inter"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-nepali:
    fontFamily: "Noto Sans Devanagari"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop-first responsive grid with a persistent collapsible left sidebar (`256px` expanded, `72px` collapsed) and a `64px` top header bar. Content areas use a 12-column fluid grid inside a max-width container (`1280px`) with `24px` page margins on desktop (`16px` on mobile) and a strict `4px`/`8px` spacing scale. On tablet and mobile viewports, the sidebar collapses into a slide-over drawer and multi-column grids stack cleanly to single-column cards.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on **tonal surface separation and crisp 1px borders** (`#E2E8F0`) rather than heavy drop shadows. Primary cards sit on pure `#FFFFFF` against the `#F8FAFC` canvas with a 1px `outline-variant` border. Elevated popovers, active mode pills, and focused chat composers use ultra-subtle ambient shadows (`0 1px 3px rgba(23, 32, 51, 0.06)`). No glassmorphism, no backdrop blurs, and no decorative gradient blobs.

## Shapes

Controlled, modern corner radii that feel structured rather than overly bubbly. Buttons, inputs, and list rows use `8px` (`DEFAULT`); cards and workspace panels use `12px` (`md`); modals and featured containers use `16px` (`lg`). Pill badges and avatars use `9999px` (`full`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Subtle, purposeful transitions that never distract from reading or problem-solving. Button hovers, mode toggles, and sidebar collapses respond within `150ms` using `ease-out`; collapsible panels and drawers enter over `200ms`. Respect `prefers-reduced-motion` and animate only `transform`, `opacity`, and color properties.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Encouraging, clear, and academically grounded—like a patient senior tutor. Never condescending, never overly casual, and never shaming when a student gets an answer wrong (e.g., use "Needs practice" or "Developing" instead of "Failed" or "Weak").
- **Capitalisation:** Sentence case for headings, buttons, and labels ("Start practice quiz", "Continue learning"). Title case only for proper nouns and NEB subject names ("Physics", "Accountancy").
- **Terminology:** Use "Learn Mode" (guided Socratic hints) and "Solve Mode" (step-by-step solutions) consistently. Refer to curriculum levels as Grade, Stream, Subject, Chapter, and Topic.
- **Button and action labels:** Verb-led and specific ("Resume Trigonometry", "Start 10-question quiz", "Check my step").
- **Empty & error states:** Always explain why data is absent (e.g., "No quizzes completed yet — start a short practice set to see your topic mastery") and provide one clear next action.
- **Numbers & units:** Use `tabular-nums` for scores, percentages, timers, and question counters.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

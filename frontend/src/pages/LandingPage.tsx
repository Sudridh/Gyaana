import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Atom,
  BookOpen,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  GitBranch,
  GraduationCap,
  Lightbulb,
  Loader2,
  Mic,
  Pause,
  Play,
  Smartphone,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  DayNightToggle,
  GyaanaGuruLogo,
  HandDrawnUnderline,
} from "../components/GyaanaIcons";
import { useAppearance } from "../context/AppearanceContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

type HeroStep = "ask" | "learn" | "see" | "practise" | "improve";

const HERO_STEPS: Array<{ id: HeroStep; label: string; windowTitle: string }> = [
  { id: "ask", label: "Ask", windowTitle: "Gyaana Tutor · Ask in EN / नेपाली" },
  { id: "learn", label: "Learn", windowTitle: "Socratic Learn Mode · Guided Hints" },
  { id: "see", label: "See", windowTitle: "Visual Concept Lab · F = ma" },
  { id: "practise", label: "Practise", windowTitle: "Adaptive NEB Practice Quiz" },
  { id: "improve", label: "Improve", windowTitle: "Prerequisite Mastery Path" },
];

const NEB_SYLLABUS_GRADES = [
  {
    grade: "Grade 8–10 (BLE & SEE)",
    tag: "Foundation",
    subjects: [
      { name: "Compulsory Mathematics", chapters: "Sets, Trigonometry, Mensuration, Statistics" },
      { name: "Optional Mathematics", chapters: "Vectors, Matrices, Transformation, Limits" },
      { name: "Science & Technology", chapters: "Force & Motion, Pressure, Electricity, Acid-Base" },
    ],
  },
  {
    grade: "Grade 11 Science",
    tag: "NEB Core",
    subjects: [
      { name: "Physics (Phy. 101)", chapters: "Kinematics, Newton's Laws, Work-Energy, Gravitation" },
      { name: "Mathematics (Mat. 007)", chapters: "Algebra, Trigonometry, Differentiation, Integration" },
      { name: "Chemistry (Che. 301)", chapters: "Stoichiometry, Atomic Structure, Bonding, Organics" },
    ],
  },
  {
    grade: "Grade 12 Science",
    tag: "Board + IOE/CEE",
    subjects: [
      { name: "Physics (Phy. 102)", chapters: "Rotational Dynamics, SHM, Electromagnetism, Modern" },
      { name: "Mathematics (Mat. 008)", chapters: "Integration, Differential Eqns, Probability, Vectors" },
      { name: "Chemistry (Che. 302)", chapters: "Volumetric Analysis, Kinetics, Haloalkanes, Aldehydes" },
    ],
  },
  {
    grade: "Grade 11–12 Management",
    tag: "NEB Commerce",
    subjects: [
      { name: "Accountancy", chapters: "Journal, Trial Balance, Depreciation, Company Accounts" },
      { name: "Economics", chapters: "Microeconomics, Elasticity, National Income, Monetary" },
      { name: "Business Mathematics", chapters: "Financial Math, Linear Programming, Matrices, Calculus" },
    ],
  },
];

const MINI_MASTERY = [
  { id: "kinematics", title: "Kinematics", mastery: 100, status: "mastered" as const },
  { id: "newtons-laws", title: "Newton's Laws & Friction", mastery: 33, status: "gap" as const },
  { id: "work-energy", title: "Work, Energy & Power", mastery: 33, status: "progress" as const },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { resolvedTheme, toggleDarkMode } = useAppearance();
  const { student, startDemoWithProgress } = useAuth();
  const { showToast } = useToast();
  const dark = resolvedTheme === "dark";

  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [progressPct, setProgressPct] = useState(0);
  const [launchingDemo, setLaunchingDemo] = useState(false);

  const [heroReplyNepali, setHeroReplyNepali] = useState(false);
  const [revealedHints, setRevealedHints] = useState(1);
  const [miniForce, setMiniForce] = useState(30);
  const [miniMass, setMiniMass] = useState(5);
  const [miniMcqChoice, setMiniMcqChoice] = useState<string | null>(null);

  const [selectedGradeIdx, setSelectedGradeIdx] = useState(1);
  const [bentoMode, setBentoMode] = useState<"learn" | "solve">("learn");

  useEffect(() => {
    if (!autoAdvance) return;
    const interval = window.setInterval(() => {
      setProgressPct((prev) => {
        if (prev >= 100) {
          setActiveStepIdx((idx) => (idx + 1) % HERO_STEPS.length);
          return 0;
        }
        return prev + 2;
      });
    }, 110);
    return () => window.clearInterval(interval);
  }, [autoAdvance]);

  const selectStep = (idx: number) => {
    setActiveStepIdx(idx);
    setProgressPct(100);
    setAutoAdvance(false);
  };

  const handleLaunchDemo = async () => {
    if (student) {
      navigate("/");
      return;
    }
    setLaunchingDemo(true);
    try {
      await startDemoWithProgress(12);
      navigate("/");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not start demo student.",
        "error",
      );
    } finally {
      setLaunchingDemo(false);
    }
  };

  const currentStep = HERO_STEPS[activeStepIdx];

  return (
    <div className="min-h-screen bg-background text-on-background transition-colors">
      {/* NAVBAR */}
      <header className="sticky top-0 z-40 bg-surface/85 backdrop-blur-md border-b border-outline-variant">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="cursor-pointer text-left"
          >
            <GyaanaGuruLogo showWordmark />
          </button>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-on-surface-variant">
            <a href="#features" className="hover:text-primary transition">
              Features
            </a>
            <a href="#syllabus" className="hover:text-primary transition">
              NEB Syllabus
            </a>
            <button
              type="button"
              onClick={() => navigate("/lab")}
              className="hover:text-primary transition cursor-pointer"
            >
              Visual Lab
            </button>
            <a href="#how-it-works" className="hover:text-primary transition">
              How it works
            </a>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() =>
                showToast(
                  "Tip: Use your browser menu → Add to Home Screen to install Gyaana.",
                  "info",
                )
              }
              className="hidden xl:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-primary-subtle text-primary border border-primary/25 hover:bg-primary-container/60 transition cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Install app</span>
            </button>

            <DayNightToggle dark={dark} onToggle={toggleDarkMode} />

            {student ? (
              <button
                type="button"
                onClick={() => navigate("/")}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-sm font-bold bg-primary text-on-primary hover:bg-secondary shadow-sm transition cursor-pointer"
              >
                Open Dashboard
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate("/auth")}
                  className="hidden sm:inline-flex text-sm font-semibold text-on-surface hover:text-primary px-2.5 py-2 transition cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => void handleLaunchDemo()}
                  disabled={launchingDemo}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-sm font-bold bg-primary text-on-primary hover:bg-secondary shadow-sm disabled:opacity-60 transition cursor-pointer"
                >
                  {launchingDemo && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Start free
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* SPLIT HERO */}
      <section className="relative overflow-hidden gyaana-hero-glow pt-10 pb-16 sm:pt-14 sm:pb-24">
        <div
          className="pointer-events-none select-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          <span className="animate-float-slow absolute top-12 left-[6%] font-mono-math text-2xl font-bold text-primary/15">
            ∑
          </span>
          <span className="animate-float-slow absolute top-24 left-[44%] font-mono-math text-xl font-semibold text-accent/20">
            ∫ f(x)dx
          </span>
          <span className="animate-float-slow absolute bottom-20 left-[12%] font-mono-math text-lg font-bold text-rose-600/15">
            Δv/Δt
          </span>
          <span className="animate-float-slow absolute top-16 right-[7%] font-mono-math text-2xl font-bold text-primary/15">
            π
          </span>
          <span className="animate-float-slow absolute bottom-16 right-[5%] font-mono-math text-sm font-semibold text-accent/20">
            F = ma
          </span>
        </div>

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* LEFT 6 COLS */}
            <div className="lg:col-span-6 space-y-7">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-surface border border-outline-variant shadow-sm text-on-surface">
                <span className="w-2 h-2 rounded-full bg-accent" />
                <span>Built for Nepal&apos;s NEB Curriculum · Grade 8–12</span>
                <span className="font-devanagari text-primary font-bold">EN / नेपाली</span>
              </div>

              <h1 className="font-display text-[2.5rem] sm:text-[3.3rem] lg:text-[3.6rem] font-extrabold leading-[1.06] text-on-surface">
                Study smarter,
                <br />
                with an AI tutor
                <br />
                who{" "}
                <span className="relative inline-block text-primary">
                  knows your
                  <HandDrawnUnderline className="absolute left-0 -bottom-2 text-rose-600/80 dark:text-rose-400/80" />
                </span>{" "}
                <span className="relative inline-block text-primary mt-1">
                  NEB syllabus.
                  <HandDrawnUnderline className="absolute left-0 -bottom-2 text-rose-600/80 dark:text-rose-400/80" />
                </span>
              </h1>

              <p className="font-editorial text-base sm:text-lg leading-relaxed text-on-surface-variant max-w-lg">
                6 live Physics &amp; Calculus labs, Grade 12 NEB 75-mark roadmaps, handwritten
                step-marking, and mock exams in English &amp;{" "}
                <span className="font-devanagari font-medium text-on-surface">
                  नेपाली
                </span>
                .
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <button
                  type="button"
                  disabled={launchingDemo}
                  onClick={() => void handleLaunchDemo()}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm sm:text-base font-bold bg-primary text-on-primary hover:bg-secondary shadow-md disabled:opacity-60 transition cursor-pointer"
                >
                  {launchingDemo ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>{student ? "Open Dashboard" : "Try Grade 12 Board Demo"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/lab")}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-sm sm:text-base font-semibold text-on-surface bg-surface border border-outline-variant hover:border-secondary shadow-sm transition cursor-pointer"
                >
                  Open Visual Lab
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-outline-variant">
                <div className="border-l-2 border-primary pl-3">
                  <div className="font-display text-lg font-extrabold text-on-surface">
                    6 Labs
                  </div>
                  <div className="text-xs text-on-surface-variant">60fps STEM studio</div>
                </div>
                <div className="border-l-2 border-accent pl-3">
                  <div className="font-display text-lg font-extrabold text-on-surface">
                    75m Blueprint
                  </div>
                  <div className="text-xs text-on-surface-variant">NEB Gr 12 Roadmap</div>
                </div>
                <div className="border-l-2 border-rose-500 pl-3">
                  <div className="font-display text-lg font-extrabold text-on-surface">
                    Step-Marking
                  </div>
                  <div className="text-xs text-on-surface-variant">Check My Work AI</div>
                </div>
                <div className="border-l-2 border-warning pl-3">
                  <div className="font-display text-lg font-extrabold text-on-surface">
                    Bilingual
                  </div>
                  <div className="text-xs text-on-surface-variant">EN, नेपाली &amp; Roman</div>
                </div>
              </div>
            </div>

            {/* RIGHT 6 COLS: Interactive 5-Tab Window */}
            <div className="lg:col-span-6" id="how-it-works">
              <div className="rounded-3xl bg-surface border border-outline-variant shadow-subtle overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-outline-variant">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-teal-400/80" />
                    </div>
                    <span className="text-xs font-semibold text-on-surface-variant truncate">
                      {currentStep.windowTitle}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoAdvance(!autoAdvance);
                      if (!autoAdvance) setProgressPct(0);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-on-surface-variant hover:text-primary transition cursor-pointer"
                  >
                    {autoAdvance ? (
                      <Pause className="w-3 h-3" />
                    ) : (
                      <Play className="w-3 h-3" />
                    )}
                    <span>{autoAdvance ? "Auto" : "Paused"}</span>
                  </button>
                </div>

                <div
                  className="p-5 sm:p-6 min-h-[375px] flex flex-col justify-between bg-surface-container-low"
                  onMouseEnter={() => setAutoAdvance(false)}
                >
                  {currentStep.id === "ask" && (
                    <div className="space-y-4">
                      <div className="flex justify-end">
                        <div className="max-w-[88%] rounded-2xl rounded-tr-sm bg-primary text-on-primary px-4 py-3 text-sm leading-relaxed shadow-sm">
                          <span className="font-devanagari">
                            Newton को 2nd law बाट 5 kg block मा 20 N net force लाग्दा
                            acceleration कति हुन्छ?
                          </span>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-2xl bg-surface border border-outline-variant flex items-center justify-center shrink-0 shadow-sm">
                          <GyaanaGuruLogo className="w-6 h-6" />
                        </div>
                        <div className="flex-1 rounded-2xl rounded-tl-sm bg-surface border border-outline-variant p-4 space-y-3 shadow-sm">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-primary-subtle text-primary">
                            <BookOpen className="w-3 h-3" />
                            <span>From your syllabus: Grade 11 Physics · Mechanics</span>
                          </div>

                          <p className="text-sm text-on-surface leading-relaxed">
                            {heroReplyNepali ? (
                              <span className="font-devanagari">
                                न्युटनको दोस्रो नियमअनुसार{" "}
                                <strong className="font-mono-math">F = m × a</strong>{" "}
                                हुन्छ। यहाँ बल <strong>20 N</strong> र पिण्ड{" "}
                                <strong>5 kg</strong> छ, त्यसैले प्रवेग{" "}
                                <strong className="font-mono-math text-accent">
                                  a = 20 / 5 = 4 m/s²
                                </strong>{" "}
                                हुन्छ।
                              </span>
                            ) : (
                              <>
                                By Newton&apos;s Second Law,{" "}
                                <strong className="font-mono-math text-primary">
                                  a = F_net / m
                                </strong>
                                . Dividing <strong className="font-mono-math">20 N</strong>{" "}
                                by <strong className="font-mono-math">5 kg</strong> gives{" "}
                                <strong className="font-mono-math text-accent">
                                  4.0 m/s²
                                </strong>
                                .
                              </>
                            )}
                          </p>

                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setHeroReplyNepali(!heroReplyNepali)}
                              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-accent-subtle text-on-accent-container border border-accent/30 hover:bg-accent-container/60 transition cursor-pointer"
                            >
                              {heroReplyNepali
                                ? "Switch to English"
                                : "Explain in नेपाली"}
                            </button>
                            <button
                              type="button"
                              onClick={() => selectStep(3)}
                              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-surface-container text-on-surface hover:bg-primary-subtle hover:text-primary transition cursor-pointer"
                            >
                              Quiz me on this →
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {currentStep.id === "learn" && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-accent text-white">
                          <Lightbulb className="w-3.5 h-3.5" />
                          <span>Socratic Learn Mode</span>
                        </span>
                        <span className="text-xs font-mono-math text-on-surface-variant">
                          No spoilers · Build mastery
                        </span>
                      </div>

                      <div className="rounded-2xl bg-surface border border-accent/30 p-4 space-y-3">
                        <p className="font-editorial text-base font-medium text-on-surface">
                          &ldquo;A 4 kg box is pushed with 26 N while friction pulls back
                          with 6 N. Before calculating{" "}
                          <span className="font-mono-math">a</span>, what is the single
                          unbalanced force acting on the box?&rdquo;
                        </p>

                        <div className="space-y-2 pt-1">
                          {[
                            {
                              step: 1,
                              title: "Hint 1 · Force Directions",
                              body: "Applied force (26 N) and friction (6 N) act in opposite directions.",
                            },
                            {
                              step: 2,
                              title: "Hint 2 · Net Force Subtraction",
                              body: "F_net = 26 N − 6 N = 20 N to the right.",
                            },
                            {
                              step: 3,
                              title: "Final Step · Apply a = F_net / m",
                              body: "a = 20 N / 4 kg = 5.0 m/s². You solved it!",
                            },
                          ].map((h) => {
                            const open = revealedHints >= h.step;
                            return (
                              <div
                                key={h.step}
                                className={`rounded-xl border px-3.5 py-2.5 transition ${
                                  open
                                    ? "bg-accent-subtle border-accent/35"
                                    : "bg-surface-container border-outline-variant"
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-on-accent-container">
                                    {h.title}
                                  </span>
                                  {!open && (
                                    <button
                                      type="button"
                                      onClick={() => setRevealedHints(h.step)}
                                      className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                                    >
                                      Reveal hint
                                    </button>
                                  )}
                                </div>
                                {open && (
                                  <p className="text-xs text-on-surface mt-1 font-mono-math">
                                    {h.body}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {currentStep.id === "see" && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-primary uppercase tracking-wider">
                          Live F = ma Mini Sandbox
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate("/lab")}
                          className="text-xs font-semibold text-accent hover:underline cursor-pointer"
                        >
                          Open Full Visual Lab →
                        </button>
                      </div>

                      <div className="rounded-2xl bg-surface border border-outline-variant p-4">
                        <div className="flex items-center justify-center py-4">
                          <div
                            className="rounded-xl bg-primary/15 border-2 border-primary flex items-center justify-center transition-all duration-150"
                            style={{
                              width: `${52 + miniMass * 3.2}px`,
                              height: `${52 + miniMass * 3.2}px`,
                            }}
                          >
                            <span className="font-mono-math text-sm font-bold text-on-surface">
                              {miniMass} kg
                            </span>
                          </div>
                          <div className="flex items-center ml-2">
                            <div
                              className="h-2 rounded-l-full bg-primary transition-all duration-150"
                              style={{ width: `${Math.max(24, miniForce * 2.1)}px` }}
                            />
                            <div className="w-0 h-0 border-y-[7px] border-y-transparent border-l-[12px] border-l-primary" />
                            <span className="ml-2 font-mono-math text-xs font-bold text-primary">
                              {miniForce} N
                            </span>
                          </div>
                        </div>

                        <div className="mt-2 pt-3 border-t border-outline-variant flex items-center justify-between">
                          <span className="text-xs text-on-surface-variant">
                            Resulting Acceleration:
                          </span>
                          <span className="font-mono-math text-base font-extrabold text-accent">
                            a = {(miniForce / miniMass).toFixed(2)} m/s²
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 bg-surface rounded-2xl border border-outline-variant p-3.5">
                        <div>
                          <div className="flex justify-between text-xs font-semibold mb-1.5">
                            <span>Force (F)</span>
                            <span className="font-mono-math text-primary">
                              {miniForce} N
                            </span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={60}
                            step={5}
                            value={miniForce}
                            onChange={(e) => setMiniForce(Number(e.target.value))}
                            className="gyaana-slider w-full bg-primary-container"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-xs font-semibold mb-1.5">
                            <span>Mass (m)</span>
                            <span className="font-mono-math">{miniMass} kg</span>
                          </div>
                          <input
                            type="range"
                            min={2}
                            max={12}
                            step={1}
                            value={miniMass}
                            onChange={(e) => setMiniMass(Number(e.target.value))}
                            className="gyaana-slider w-full bg-surface-container-high"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {currentStep.id === "practise" && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="px-2.5 py-1 rounded-full font-semibold bg-primary-subtle text-primary">
                          Grade 11 Physics · MCQ
                        </span>
                        <span className="font-mono-math text-on-surface-variant">
                          NEB Board Pattern
                        </span>
                      </div>

                      <div className="rounded-2xl bg-surface border border-outline-variant p-4 space-y-3">
                        <p className="text-sm font-semibold text-on-surface leading-snug">
                          A 4 kg block has 26 N applied force and 6 N opposing friction.
                          What is its acceleration?
                        </p>

                        <div className="grid grid-cols-2 gap-2.5">
                          {[
                            { id: "a", label: "6.5 m/s²" },
                            { id: "b", label: "5.0 m/s²" },
                            { id: "c", label: "8.0 m/s²" },
                            { id: "d", label: "4.0 m/s²" },
                          ].map((opt) => {
                            const isPicked = miniMcqChoice === opt.id;
                            const isCorrect = opt.id === "b";
                            let style =
                              "bg-surface-container-low border-outline-variant hover:border-secondary";
                            if (miniMcqChoice) {
                              if (isCorrect) {
                                style =
                                  "bg-accent-subtle border-accent text-on-accent-container";
                              } else if (isPicked) {
                                style =
                                  "bg-error-container border-error text-on-error-container";
                              }
                            }
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setMiniMcqChoice(opt.id)}
                                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-mono-math font-bold transition cursor-pointer ${style}`}
                              >
                                <span>
                                  {opt.id.toUpperCase()}. {opt.label}
                                </span>
                                {miniMcqChoice && isCorrect && (
                                  <CheckCircle2 className="w-4 h-4 text-accent" />
                                )}
                                {miniMcqChoice && isPicked && !isCorrect && (
                                  <XCircle className="w-4 h-4 text-error" />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {miniMcqChoice && (
                          <div
                            className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                              miniMcqChoice === "b"
                                ? "bg-accent-subtle text-on-accent-container"
                                : "bg-error-container text-on-error-container"
                            }`}
                          >
                            {miniMcqChoice === "b"
                              ? "Correct! F_net = 26 − 6 = 20 N, so a = 20 / 4 = 5.0 m/s²."
                              : "Almost! Subtract friction first: F_net = 26 − 6 = 20 N → a = 20 / 4 = 5.0 m/s²."}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {currentStep.id === "improve" && (
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-on-surface">
                          NEB Prerequisite Mastery Path
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-error-container text-on-error-container">
                          1 Prerequisite Gap
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {MINI_MASTERY.map((node, i) => (
                          <div
                            key={node.id}
                            className={`rounded-2xl p-3.5 border transition ${
                              node.status === "gap"
                                ? "bg-error-container/50 border-error/40"
                                : "bg-surface border-outline-variant"
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs mb-1.5">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`w-5 h-5 rounded-full flex items-center justify-center font-mono-math text-[10px] font-bold ${
                                    node.status === "mastered"
                                      ? "bg-accent text-white"
                                      : node.status === "gap"
                                        ? "bg-error text-white"
                                        : "bg-surface-container-high text-on-surface-variant"
                                  }`}
                                >
                                  {i + 1}
                                </span>
                                <span className="font-bold text-on-surface">
                                  {node.title}
                                </span>
                              </div>
                              <span
                                className={`font-mono-math font-bold ${
                                  node.status === "mastered"
                                    ? "text-accent"
                                    : node.status === "gap"
                                      ? "text-error"
                                      : "text-on-surface-variant"
                                }`}
                              >
                                {node.mastery}%
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-surface-container overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  node.status === "mastered"
                                    ? "bg-accent"
                                    : node.status === "gap"
                                      ? "bg-error"
                                      : "bg-primary"
                                }`}
                                style={{ width: `${Math.max(4, node.mastery)}%` }}
                              />
                            </div>
                            {node.status === "gap" && (
                              <p className="text-[11px] text-on-error-container mt-2">
                                Prerequisite gap detected before Work &amp; Energy. Fix this
                                in Learn Mode →
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-4 mt-2 flex items-center justify-between border-t border-outline-variant text-[11px] text-on-surface-variant">
                    <span>Click any step below to explore Gyaana</span>
                    <button
                      type="button"
                      onClick={() => void handleLaunchDemo()}
                      className="font-bold text-primary hover:underline cursor-pointer"
                    >
                      Launch Full App →
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2.5 sm:gap-3 mt-4 px-1">
                {HERO_STEPS.map((step, idx) => {
                  const isActive = idx === activeStepIdx;
                  const isDone = idx < activeStepIdx;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => selectStep(idx)}
                      className="group text-left focus:outline-none cursor-pointer"
                    >
                      <div className="h-1.5 w-full rounded-full bg-surface-container-high overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-150 ${
                            step.id === "learn"
                              ? "bg-accent"
                              : step.id === "improve"
                                ? "bg-error"
                                : "bg-primary"
                          }`}
                          style={{
                            width: isDone
                              ? "100%"
                              : isActive
                                ? `${autoAdvance ? progressPct : 100}%`
                                : "0%",
                          }}
                        />
                      </div>
                      <span
                        className={`block mt-2 text-xs sm:text-[13px] transition ${
                          isActive
                            ? "font-bold text-on-surface"
                            : "font-medium text-on-surface-variant group-hover:text-on-surface"
                        }`}
                      >
                        {step.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-CARD FEATURE SHOWCASE */}
      <section id="features" className="py-16 sm:py-20 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <span className="text-xs font-bold uppercase tracking-wider text-primary">
            Closed-Loop NEB Platform
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-on-surface mt-2">
            Plan, visualize, practise, and prove mastery.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: 6-Simulation Visual Lab Studio */}
          <div className="rounded-3xl bg-surface border border-outline-variant p-6 shadow-sm flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex p-2.5 rounded-2xl bg-accent-subtle text-accent">
                  <Atom className="w-5 h-5" />
                </span>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold font-mono-math bg-surface-container text-on-surface-variant">
                  60fps · Zero LLM Cost
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-on-surface">
                6-Simulation Visual Lab Studio
              </h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Hands-on Physics, Calculus, and Chemistry sandboxes with live oscilloscopes,
                challenge missions, and 1-click AI Tutor transfer.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "LCR Resonance", sim: "lcr" },
                { label: "Double Slit", sim: "optics" },
                { label: "Calculus Studio", sim: "calculus" },
                { label: "Projectile Arena", sim: "projectile" },
              ].map((lab) => (
                <button
                  key={lab.sim}
                  type="button"
                  onClick={() => navigate(`/lab?sim=${lab.sim}`)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold bg-surface-container-low border border-outline-variant text-on-surface hover:border-accent/50 hover:text-accent transition cursor-pointer"
                >
                  {lab.label} →
                </button>
              ))}
            </div>
          </div>

          {/* Card 2: NEB Final Exam Roadmap */}
          <div className="rounded-3xl bg-surface border border-outline-variant p-6 shadow-sm flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex p-2.5 rounded-2xl bg-primary-subtle text-primary">
                  <Compass className="w-5 h-5" />
                </span>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold font-mono-math bg-primary-subtle/70 text-primary">
                  Gr 10 · 11 · 12
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-on-surface">
                NEB Final Exam Roadmap
              </h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Official 75-mark CDC blueprints, 27/75 pass-safety tracking, adaptive 14/30/60d
                phases, and on-demand 7-day AI plans.
              </p>
            </div>
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 flex items-center justify-between text-xs font-mono-math">
              <span className="font-semibold text-on-surface">
                Electricity &amp; Magnetism · 21/75m
              </span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                Highest ROI
              </span>
            </div>
          </div>

          {/* Card 3: Check My Work & Multimodal AI Tutor */}
          <div className="rounded-3xl bg-surface border border-outline-variant p-6 shadow-sm flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2">
                  <span className="p-2.5 rounded-2xl bg-primary-subtle text-primary">
                    <Camera className="w-5 h-5" />
                  </span>
                  <span className="p-2.5 rounded-2xl bg-accent-subtle text-accent">
                    <Mic className="w-5 h-5" />
                  </span>
                </div>
                <div className="inline-flex p-1 rounded-full bg-surface-container border border-outline-variant">
                  <button
                    type="button"
                    onClick={() => setBentoMode("learn")}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                      bentoMode === "learn"
                        ? "bg-accent text-white"
                        : "text-on-surface-variant"
                    }`}
                  >
                    Learn
                  </button>
                  <button
                    type="button"
                    onClick={() => setBentoMode("solve")}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                      bentoMode === "solve"
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-variant"
                    }`}
                  >
                    Solve
                  </button>
                </div>
              </div>
              <h3 className="font-display text-xl font-bold text-on-surface">
                Check My Work &amp; Multimodal AI Tutor
              </h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Snap handwritten solutions for NEB partial step-marking, speak in EN/नेपाली,
                or ground answers in your own uploaded PDF Study Library.
              </p>
            </div>
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 text-xs font-mono-math text-on-surface flex items-center justify-between gap-2">
              <span className="truncate">
                {bentoMode === "learn"
                  ? "Hint 1: Convert 500 g → 0.5 kg before F = ma"
                  : "NEB Step Score: 2.5 / 4 · SI unit missed line 3"}
              </span>
              <span className="shrink-0 px-2 py-0.5 rounded-full bg-accent-subtle text-accent font-bold text-[10px]">
                RAG
              </span>
            </div>
          </div>

          {/* Card 4: NEB / Old is Gold Exam Simulator & Mastery Map */}
          <div className="rounded-3xl bg-surface border border-outline-variant p-6 shadow-sm flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2">
                  <span className="p-2.5 rounded-2xl bg-error-container text-on-error-container">
                    <GitBranch className="w-5 h-5" />
                  </span>
                  <span className="p-2.5 rounded-2xl bg-warning-container/70 text-on-warning-container">
                    <ClipboardCheck className="w-5 h-5" />
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold font-mono-math bg-surface-container text-on-surface-variant">
                  Group A / B / C
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-on-surface">
                Old is Gold Exam Sim &amp; Mastery Map
              </h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Timed NEB paper simulations with A+–NG GPA grading and deterministic analytics
                that trace weak scores back to prerequisite chapters.
              </p>
            </div>
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-on-surface">
                LCR Resonance → Electrical Circuits
              </span>
              <span className="font-bold text-error">Prereq gap</span>
            </div>
          </div>
        </div>
      </section>

      {/* NEB SYLLABUS STRIP */}
      <section
        id="syllabus"
        className="py-16 border-t border-outline-variant bg-surface/60"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-accent">
                Nepal&apos;s National Examination Board
              </span>
              <h2 className="font-display text-3xl font-extrabold text-on-surface mt-1">
                Structured around real grades &amp; streams
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {NEB_SYLLABUS_GRADES.map((g, idx) => (
                <button
                  key={g.grade}
                  type="button"
                  onClick={() => setSelectedGradeIdx(idx)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    idx === selectedGradeIdx
                      ? "bg-primary text-on-primary border-primary"
                      : "bg-surface text-on-surface-variant border-outline-variant hover:text-on-surface"
                  }`}
                >
                  {g.grade}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {NEB_SYLLABUS_GRADES[selectedGradeIdx].subjects.map((subj) => (
              <div
                key={subj.name}
                className="rounded-2xl bg-surface border border-outline-variant p-5 space-y-2 shadow-sm"
              >
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>{NEB_SYLLABUS_GRADES[selectedGradeIdx].tag}</span>
                </div>
                <h3 className="text-base font-bold text-on-surface">{subj.name}</h3>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {subj.chapters}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER CTA */}
      <footer className="py-14 border-t border-outline-variant bg-background">
        <div className="mx-auto max-w-4xl px-4 text-center space-y-5">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-on-surface">
            Ready to study smarter with Gyaana?
          </h2>
          <p className="font-editorial text-base text-on-surface-variant">
            Launch the Grade 12 Science Board Demo with real graded quizzes, NEB Exam Roadmap,
            live Gemini AI, and 6 interactive STEM labs in one click.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void handleLaunchDemo()}
              disabled={launchingDemo}
              className="inline-flex items-center gap-2 px-7 py-3 rounded-full text-sm font-bold bg-primary text-on-primary hover:bg-secondary shadow-sm transition cursor-pointer"
            >
              {launchingDemo && <Loader2 className="w-4 h-4 animate-spin" />}
              Try Grade 12 Board Demo
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate("/auth")}
              className="inline-flex items-center px-6 py-3 rounded-full text-sm font-semibold bg-surface border border-outline-variant text-on-surface hover:border-secondary transition cursor-pointer"
            >
              Create free account
            </button>
          </div>
          <p className="text-xs text-on-surface-variant pt-4">
            Gyaana · Built for Nepali NEB students · English &amp; नेपाली
          </p>
        </div>
      </footer>
    </div>
  );
}

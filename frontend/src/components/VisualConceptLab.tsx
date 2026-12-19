import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  ArrowRight,
  Atom,
  BookOpen,
  Pause,
  Play,
  RotateCcw,
  Sigma,
  Sliders,
  Sparkles,
} from "lucide-react";
import type { PreferredLanguage } from "../api/types";

interface VisualConceptLabProps {
  language: PreferredLanguage;
  compact?: boolean;
  onOpenTutorWithTopic?: (prompt: string) => void;
}

export function VisualConceptLab({
  language,
  compact = false,
  onOpenTutorWithTopic,
}: VisualConceptLabProps) {
  const [activeLab, setActiveLab] = useState<"physics" | "calculus">("physics");

  return (
    <div
      className={
        compact
          ? "space-y-6"
          : "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8"
      }
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-accent-subtle text-on-accent-container border border-accent/30 mb-3">
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            <span>Interactive Visual Concept Lab · &ldquo;See&rdquo; Mode</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-on-surface">
            {language === "ne"
              ? "भौतिकशास्त्र र क्याल्कुलस प्रत्यक्ष अनुभव गर्नुहोस्"
              : "Feel the physics & calculus before memorizing formulas."}
          </h2>
          <p className="font-editorial text-on-surface-variant mt-1.5 text-base sm:text-lg max-w-2xl">
            {language === "ne"
              ? "बल, पिण्ड, घर्षण र समाकलनको सीमाहरू तानेर NEB पाठ्यक्रमका अवधारणाहरू तुरुन्तै बुझ्नुहोस्।"
              : "Drag sliders and curve bounds to see live force vectors, acceleration, slopes, and shaded areas aligned with NEB Grade 11–12."}
          </p>
        </div>

        <div className="inline-flex p-1 rounded-full bg-surface-container border border-outline-variant self-start md:self-auto">
          <button
            type="button"
            onClick={() => setActiveLab("physics")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all cursor-pointer ${
              activeLab === "physics"
                ? "bg-surface text-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Atom className="w-4 h-4" />
            <span>Newton&apos;s 2nd Law</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveLab("calculus")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all cursor-pointer ${
              activeLab === "calculus"
                ? "bg-surface text-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Sigma className="w-4 h-4" />
            <span>Calculus Explorer</span>
          </button>
        </div>
      </div>

      {activeLab === "physics" ? (
        <PhysicsFrictionLab
          language={language}
          onOpenTutorWithTopic={onOpenTutorWithTopic}
        />
      ) : (
        <CalculusIntegralLab onOpenTutorWithTopic={onOpenTutorWithTopic} />
      )}
    </div>
  );
}

/* ============================================================================
 * LAB 1: PHYSICS — NEWTON'S 2ND LAW & FRICTION SANDBOX
 * ========================================================================== */
function PhysicsFrictionLab({
  language,
  onOpenTutorWithTopic,
}: {
  language: PreferredLanguage;
  onOpenTutorWithTopic?: (prompt: string) => void;
}) {
  const [appliedForce, setAppliedForce] = useState(36);
  const [mass, setMass] = useState(6);
  const [friction, setFriction] = useState(12);
  const [isPlaying, setIsPlaying] = useState(true);
  const [showNormalWeight, setShowNormalWeight] = useState(true);

  const [positionX, setPositionX] = useState(18);
  const [velocity, setVelocity] = useState(0);

  const effectiveFriction =
    appliedForce <= friction && velocity <= 0.05 ? appliedForce : friction;
  const netForce = Math.max(0, appliedForce - effectiveFriction);
  const acceleration = netForce / mass;
  const weightN = Number((mass * 9.8).toFixed(1));

  const velRef = useRef(0);
  const posRef = useRef(18);

  useEffect(() => {
    if (!isPlaying) return;
    let frameId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (acceleration > 0.01) {
        velRef.current = Math.min(velRef.current + acceleration * dt * 2.2, 24);
        posRef.current += velRef.current * dt * 3.4;
        if (posRef.current > 86) {
          posRef.current = 12;
          velRef.current = Math.min(velRef.current * 0.45, 6);
        }
      } else {
        velRef.current = Math.max(0, velRef.current - 5 * dt);
        posRef.current += velRef.current * dt * 3.4;
        if (posRef.current > 86) posRef.current = 12;
      }

      setPositionX(posRef.current);
      setVelocity(velRef.current);
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [isPlaying, acceleration]);

  const handleReset = () => {
    posRef.current = 18;
    velRef.current = 0;
    setPositionX(18);
    setVelocity(0);
    setAppliedForce(36);
    setMass(6);
    setFriction(12);
    setIsPlaying(true);
  };

  const applyPreset = (f: number, m: number, fr: number) => {
    posRef.current = 16;
    velRef.current = 0;
    setPositionX(16);
    setVelocity(0);
    setAppliedForce(f);
    setMass(m);
    setFriction(fr);
    setIsPlaying(true);
  };

  const blockCenterX = 80 + (positionX / 100) * 440;
  const blockSize = 54 + mass * 1.4;
  const groundY = 215;
  const blockTopY = groundY - blockSize;
  const blockMidY = blockTopY + blockSize / 2;

  const appliedArrowLen = Math.min(130, appliedForce * 1.45);
  const frictionArrowLen = Math.min(120, effectiveFriction * 1.45);
  const netArrowLen = Math.min(130, netForce * 1.45);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 rounded-3xl bg-surface border border-outline-variant shadow-sm overflow-hidden flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-outline-variant">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-teal-400/80" />
            </div>
            <span className="text-xs font-semibold text-on-surface-variant">
              Grade 11 Physics · Mechanics · Newton&apos;s 2nd Law &amp; Friction
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNormalWeight(!showNormalWeight)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                showNormalWeight
                  ? "bg-primary-subtle text-primary border-primary/40"
                  : "bg-surface-container-low text-on-surface-variant border-outline-variant"
              }`}
            >
              N &amp; mg
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary text-on-primary hover:bg-secondary transition cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? "Pause" : "Play"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset physics lab"
              className="p-1.5 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="relative bg-surface-container-low px-4 py-5 flex-1 flex items-center justify-center">
          <svg
            viewBox="0 0 640 280"
            className="w-full h-auto max-h-[300px] select-none"
            role="img"
            aria-label="Interactive Newton's 2nd law block and force vector diagram"
          >
            <defs>
              <pattern id="labGrid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path
                  d="M 32 0 L 0 0 0 32"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.6"
                  className="text-outline-variant/80"
                />
              </pattern>
              <marker
                id="arrowIndigo"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#4F46E5" />
              </marker>
              <marker
                id="arrowCrimson"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#BE123C" />
              </marker>
              <marker
                id="arrowTeal"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#0D9488" />
              </marker>
              <marker
                id="arrowSlate"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#64748B" />
              </marker>
            </defs>

            <rect width="640" height="280" fill="url(#labGrid)" rx="12" />

            <g transform="translate(20, 24)">
              <rect
                x="0"
                y="0"
                width="216"
                height="46"
                rx="12"
                className="fill-surface stroke-outline-variant"
                strokeWidth="1"
              />
              <text
                x="12"
                y="18"
                className="fill-on-surface-variant text-[10px] font-semibold uppercase tracking-wider"
              >
                Net Force Vector (F_net)
              </text>
              {netForce > 0 ? (
                <>
                  <line
                    x1="14"
                    y1="33"
                    x2={Math.min(185, 24 + netArrowLen * 0.9)}
                    y2="33"
                    stroke="#0D9488"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    markerEnd="url(#arrowTeal)"
                  />
                  <text
                    x="204"
                    y="37"
                    textAnchor="end"
                    className="fill-accent font-mono-math text-[12px] font-bold"
                  >
                    {netForce.toFixed(0)} N →
                  </text>
                </>
              ) : (
                <text
                  x="12"
                  y="36"
                  className="fill-warning font-mono-math text-[11px] font-semibold"
                >
                  0 N (Static Equilibrium)
                </text>
              )}
            </g>

            <g transform="translate(476, 24)">
              <rect
                x="0"
                y="0"
                width="144"
                height="46"
                rx="12"
                className="fill-surface stroke-outline-variant"
                strokeWidth="1"
              />
              <text
                x="12"
                y="18"
                className="fill-on-surface-variant text-[10px] font-semibold uppercase tracking-wider"
              >
                Live Speed v(t)
              </text>
              <text
                x="12"
                y="37"
                className="fill-primary font-mono-math text-[14px] font-bold"
              >
                {velocity.toFixed(1)} m/s
              </text>
            </g>

            <line
              x1="28"
              y1={groundY}
              x2="612"
              y2={groundY}
              stroke="currentColor"
              strokeWidth="2.5"
              className="text-outline"
            />
            {Array.from({ length: 28 }).map((_, idx) => (
              <line
                key={idx}
                x1={38 + idx * 20}
                y1={groundY}
                x2={30 + idx * 20}
                y2={groundY + (friction > 0 ? 10 : 4)}
                stroke="currentColor"
                strokeWidth={friction > 25 ? "1.8" : "1.1"}
                className={friction > 0 ? "text-outline/60" : "text-sky-400/60"}
              />
            ))}
            <text
              x="36"
              y={groundY + 28}
              className="fill-on-surface-variant text-[11px] font-medium"
            >
              {friction === 0
                ? "Frictionless Ice Track (μ = 0)"
                : friction > 25
                  ? "High-Friction Rough Surface"
                  : "Standard Lab Table Surface"}
            </text>

            {showNormalWeight && (
              <g opacity="0.78">
                <line
                  x1={blockCenterX}
                  y1={blockTopY}
                  x2={blockCenterX}
                  y2={blockTopY - 38}
                  stroke="#64748B"
                  strokeWidth="2"
                  strokeDasharray="3 2"
                  markerEnd="url(#arrowSlate)"
                />
                <text
                  x={blockCenterX + 8}
                  y={blockTopY - 26}
                  className="fill-on-surface-variant font-mono-math text-[10.5px] font-semibold"
                >
                  N = {weightN} N
                </text>
                <line
                  x1={blockCenterX}
                  y1={groundY}
                  x2={blockCenterX}
                  y2={groundY + 38}
                  stroke="#64748B"
                  strokeWidth="2"
                  strokeDasharray="3 2"
                  markerEnd="url(#arrowSlate)"
                />
                <text
                  x={blockCenterX + 8}
                  y={groundY + 34}
                  className="fill-on-surface-variant font-mono-math text-[10.5px] font-semibold"
                >
                  mg = {weightN} N
                </text>
              </g>
            )}

            <g>
              <rect
                x={blockCenterX - blockSize / 2}
                y={blockTopY}
                width={blockSize}
                height={blockSize}
                rx="10"
                className="fill-primary/15 stroke-primary"
                strokeWidth="2.5"
              />
              <text
                x={blockCenterX}
                y={blockMidY - 2}
                textAnchor="middle"
                className="fill-on-surface font-mono-math text-[14px] font-bold"
              >
                {mass} kg
              </text>
              <text
                x={blockCenterX}
                y={blockMidY + 14}
                textAnchor="middle"
                className="fill-primary text-[10px] font-medium"
              >
                mass (m)
              </text>
            </g>

            {appliedForce > 0 && (
              <g>
                <line
                  x1={blockCenterX + blockSize / 2 + 2}
                  y1={blockMidY}
                  x2={blockCenterX + blockSize / 2 + 12 + appliedArrowLen}
                  y2={blockMidY}
                  stroke="#4F46E5"
                  strokeWidth="4"
                  strokeLinecap="round"
                  markerEnd="url(#arrowIndigo)"
                />
                <text
                  x={blockCenterX + blockSize / 2 + 14 + appliedArrowLen / 2}
                  y={blockMidY - 12}
                  textAnchor="middle"
                  className="fill-primary font-mono-math text-[12px] font-bold"
                >
                  F = {appliedForce} N
                </text>
              </g>
            )}

            {effectiveFriction > 0 && (
              <g>
                <line
                  x1={blockCenterX - blockSize / 2 - 2}
                  y1={groundY - 10}
                  x2={blockCenterX - blockSize / 2 - 12 - frictionArrowLen}
                  y2={groundY - 10}
                  stroke="#BE123C"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  markerEnd="url(#arrowCrimson)"
                />
                <text
                  x={blockCenterX - blockSize / 2 - 12 - frictionArrowLen / 2}
                  y={groundY - 22}
                  textAnchor="middle"
                  className="fill-rose-700 dark:fill-rose-400 font-mono-math text-[11.5px] font-bold"
                >
                  f = {effectiveFriction} N
                </text>
              </g>
            )}
          </svg>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant border-t border-outline-variant bg-surface">
          <div className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
              Net Force (F_net = F − f)
            </div>
            <div className="font-mono-math text-lg font-bold text-on-surface mt-1">
              {appliedForce} − {effectiveFriction} ={" "}
              <span className="text-accent">{netForce.toFixed(1)} N</span>
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
              Acceleration (a = F_net / m)
            </div>
            <div className="font-mono-math text-lg font-bold text-primary mt-1">
              {acceleration.toFixed(2)} m/s²
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
              Motion State
            </div>
            <div className="text-sm font-semibold mt-1.5">
              {acceleration > 0 ? (
                <span className="text-accent">Accelerating right →</span>
              ) : (
                <span className="text-warning">Static Equilibrium (a = 0)</span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 flex flex-col gap-5">
        <div className="rounded-3xl bg-surface border border-outline-variant p-5 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-on-surface">
              <Sliders className="w-4 h-4 text-primary" />
              Experiment Controls
            </span>
            <span className="text-[11px] font-mono-math text-on-surface-variant">
              SI Units
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <label htmlFor="slider-force" className="font-semibold text-on-surface">
                Applied Force (F)
              </label>
              <span className="font-mono-math font-bold text-primary">
                {appliedForce} N
              </span>
            </div>
            <input
              id="slider-force"
              type="range"
              min={0}
              max={80}
              step={2}
              value={appliedForce}
              onChange={(e) => setAppliedForce(Number(e.target.value))}
              className="gyaana-slider w-full bg-primary-container"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <label htmlFor="slider-mass" className="font-semibold text-on-surface">
                Block Mass (m)
              </label>
              <span className="font-mono-math font-bold text-on-surface">{mass} kg</span>
            </div>
            <input
              id="slider-mass"
              type="range"
              min={1}
              max={20}
              step={1}
              value={mass}
              onChange={(e) => setMass(Number(e.target.value))}
              className="gyaana-slider w-full bg-surface-container-high"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <label htmlFor="slider-friction" className="font-semibold text-on-surface">
                Surface Friction (f)
              </label>
              <span className="font-mono-math font-bold text-rose-700 dark:text-rose-400">
                {friction} N
              </span>
            </div>
            <input
              id="slider-friction"
              type="range"
              min={0}
              max={50}
              step={2}
              value={friction}
              onChange={(e) => setFriction(Number(e.target.value))}
              className="gyaana-slider w-full bg-rose-200 dark:bg-rose-950"
            />
          </div>

          <div className="pt-2 border-t border-outline-variant">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant mb-2.5">
              Try NEB Exam Scenarios
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyPreset(30, 5, 0)}
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-surface-container hover:bg-primary-subtle hover:text-primary text-on-surface transition cursor-pointer"
              >
                Frictionless Ice
              </button>
              <button
                type="button"
                onClick={() => applyPreset(20, 8, 24)}
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-surface-container hover:bg-warning-container hover:text-on-warning-container text-on-surface transition cursor-pointer"
              >
                Stuck Crate (F &lt; f)
              </button>
              <button
                type="button"
                onClick={() => applyPreset(60, 12, 12)}
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-surface-container hover:bg-accent-subtle hover:text-on-accent-container text-on-surface transition cursor-pointer"
              >
                Heavy Truck Push
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-accent-subtle border border-accent/30 p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Gyaana Intuition · नेपाली सार</span>
          </div>
          <p className="font-editorial text-sm text-on-surface leading-relaxed">
            {acceleration === 0
              ? "When Applied Force does not beat Friction, the block stays put! Static friction balances your push up to its maximum limit."
              : `Doubling the mass (${mass} kg → ${mass * 2} kg) cuts acceleration in half (${(acceleration / 2).toFixed(2)} m/s²). That is inertia in action.`}
          </p>
          <p className="font-devanagari text-xs text-on-accent-container/90 leading-relaxed">
            {language === "ne" || language === "mixed"
              ? "सूत्र सम्झनुहोस्: खुद बल (F_net) जति धेरै हुन्छ, प्रवेग त्यति नै बढ्छ; तर पिण्ड (m) बढ्दा प्रवेग घट्छ।"
              : "नेपालीमा: खुद बल (F − f) बाट मात्र प्रवेग उत्पन्न हुन्छ।"}
          </p>
          {onOpenTutorWithTopic && (
            <button
              type="button"
              onClick={() =>
                onOpenTutorWithTopic(
                  `Explain why a ${mass} kg block with applied force F = ${appliedForce} N and friction f = ${friction} N has acceleration a = ${acceleration.toFixed(2)} m/s² in Learn Mode.`,
                )
              }
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline pt-1 cursor-pointer"
            >
              <span>Ask Gyaana Tutor about this state</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * LAB 2: MATH — CALCULUS DERIVATIVE & INTEGRAL EXPLORER f(x) = x²
 * ========================================================================== */
function CalculusIntegralLab({
  onOpenTutorWithTopic,
}: {
  onOpenTutorWithTopic?: (prompt: string) => void;
}) {
  const [boundA, setBoundA] = useState(0.5);
  const [boundB, setBoundB] = useState(3.0);
  const [tangentX, setTangentX] = useState(2.0);
  const [showRiemann, setShowRiemann] = useState(true);
  const [riemannN, setRiemannN] = useState(6);
  const [draggingHandle, setDraggingHandle] = useState<"a" | "b" | "t" | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const width = 620;
  const height = 310;
  const pad = { left: 54, right: 28, top: 24, bottom: 44 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const xMin = 0;
  const xMax = 4;
  const yMin = 0;
  const yMax = 16;

  const toSvgX = (x: number) => pad.left + ((x - xMin) / (xMax - xMin)) * plotW;
  const toSvgY = (y: number) => pad.top + plotH - ((y - yMin) / (yMax - yMin)) * plotH;

  const f = (x: number) => x * x;
  const fPrime = (x: number) => 2 * x;

  const low = Math.min(boundA, boundB);
  const high = Math.max(boundA, boundB);
  const exactArea = (Math.pow(high, 3) - Math.pow(low, 3)) / 3;
  const slopeAtT = fPrime(tangentX);
  const yAtT = f(tangentX);

  const curvePoints: string[] = [];
  for (let i = 0; i <= 80; i++) {
    const x = xMin + (i / 80) * (xMax - xMin);
    curvePoints.push(
      `${i === 0 ? "M" : "L"} ${toSvgX(x).toFixed(1)} ${toSvgY(f(x)).toFixed(1)}`,
    );
  }
  const curvePath = curvePoints.join(" ");

  const areaPoints: string[] = [`M ${toSvgX(low).toFixed(1)} ${toSvgY(0).toFixed(1)}`];
  for (let i = 0; i <= 60; i++) {
    const x = low + (i / 60) * (high - low);
    areaPoints.push(`L ${toSvgX(x).toFixed(1)} ${toSvgY(f(x)).toFixed(1)}`);
  }
  areaPoints.push(`L ${toSvgX(high).toFixed(1)} ${toSvgY(0).toFixed(1)} Z`);
  const areaPath = areaPoints.join(" ");

  const tanX1 = Math.max(0, tangentX - 0.9);
  const tanX2 = Math.min(4, tangentX + 0.9);
  const tanY1 = yAtT + slopeAtT * (tanX1 - tangentX);
  const tanY2 = yAtT + slopeAtT * (tanX2 - tangentX);

  const dx = (high - low) / riemannN;
  const riemannRects = Array.from({ length: riemannN }).map((_, i) => {
    const rx = low + i * dx;
    const mid = rx + dx / 2;
    return { x: rx, dx, h: f(mid) };
  });
  const riemannSum = riemannRects.reduce((acc, r) => acc + r.h * r.dx, 0);

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!draggingHandle || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const rawVal = xMin + ((relX - pad.left) / plotW) * (xMax - xMin);
    const snapped = Math.round(Math.max(0, Math.min(4, rawVal)) * 10) / 10;

    if (draggingHandle === "a") {
      setBoundA(Math.min(snapped, boundB - 0.2));
    } else if (draggingHandle === "b") {
      setBoundB(Math.max(snapped, boundA + 0.2));
    } else if (draggingHandle === "t") {
      setTangentX(snapped);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 rounded-3xl bg-surface border border-outline-variant shadow-sm overflow-hidden flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-outline-variant">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-teal-400/80" />
            </div>
            <span className="text-xs font-semibold text-on-surface-variant">
              Grade 11–12 Math · Definite Integral &amp; Tangent Slope of f(x) = x²
            </span>
          </div>

          <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-primary-subtle text-primary">
            Drag handles a, b, or x₀ on graph
          </span>
        </div>

        <div className="bg-surface-container-low px-3 sm:px-5 py-4 flex-1 flex items-center justify-center">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${width} ${height}`}
            onPointerMove={handlePointerMove}
            onPointerUp={() => setDraggingHandle(null)}
            onPointerLeave={() => setDraggingHandle(null)}
            className="w-full h-auto max-h-[330px] select-none touch-none"
            role="img"
            aria-label="Interactive calculus curve f(x) equals x squared with draggable bounds a and b"
          >
            {[0, 1, 2, 3, 4].map((gx) => (
              <g key={`gx-${gx}`}>
                <line
                  x1={toSvgX(gx)}
                  y1={pad.top}
                  x2={toSvgX(gx)}
                  y2={toSvgY(0)}
                  stroke="currentColor"
                  strokeWidth="1"
                  strokeDasharray={gx === 0 ? undefined : "3 3"}
                  className={gx === 0 ? "text-outline" : "text-outline-variant"}
                />
                <text
                  x={toSvgX(gx)}
                  y={toSvgY(0) + 18}
                  textAnchor="middle"
                  className="fill-on-surface-variant font-mono-math text-[11px]"
                >
                  {gx}
                </text>
              </g>
            ))}

            {[0, 4, 8, 12, 16].map((gy) => (
              <g key={`gy-${gy}`}>
                <line
                  x1={pad.left}
                  y1={toSvgY(gy)}
                  x2={width - pad.right}
                  y2={toSvgY(gy)}
                  stroke="currentColor"
                  strokeWidth="1"
                  strokeDasharray={gy === 0 ? undefined : "3 3"}
                  className={gy === 0 ? "text-outline" : "text-outline-variant"}
                />
                <text
                  x={pad.left - 12}
                  y={toSvgY(gy) + 4}
                  textAnchor="end"
                  className="fill-on-surface-variant font-mono-math text-[11px]"
                >
                  {gy}
                </text>
              </g>
            ))}

            <path d={areaPath} className="fill-primary/20" />

            {showRiemann &&
              riemannRects.map((r, i) => (
                <rect
                  key={i}
                  x={toSvgX(r.x)}
                  y={toSvgY(r.h)}
                  width={Math.max(0, toSvgX(r.x + r.dx) - toSvgX(r.x))}
                  height={Math.max(0, toSvgY(0) - toSvgY(r.h))}
                  className="fill-accent/15 stroke-accent/60"
                  strokeWidth="1.1"
                />
              ))}

            <path
              d={curvePath}
              fill="none"
              stroke="#4F46E5"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <text
              x={toSvgX(3.75)}
              y={toSvgY(15.3)}
              textAnchor="end"
              className="fill-primary font-mono-math text-[12px] font-bold"
            >
              f(x) = x²
            </text>

            <line
              x1={toSvgX(low)}
              y1={toSvgY(0)}
              x2={toSvgX(low)}
              y2={toSvgY(f(low))}
              stroke="#3730A3"
              strokeWidth="1.8"
              strokeDasharray="4 3"
            />
            <line
              x1={toSvgX(high)}
              y1={toSvgY(0)}
              x2={toSvgX(high)}
              y2={toSvgY(f(high))}
              stroke="#3730A3"
              strokeWidth="1.8"
              strokeDasharray="4 3"
            />

            <line
              x1={toSvgX(tanX1)}
              y1={toSvgY(Math.max(-1, Math.min(17, tanY1)))}
              x2={toSvgX(tanX2)}
              y2={toSvgY(Math.max(-1, Math.min(17, tanY2)))}
              stroke="#BE123C"
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            <g onPointerDown={() => setDraggingHandle("t")} className="cursor-ew-resize">
              <circle
                cx={toSvgX(tangentX)}
                cy={toSvgY(yAtT)}
                r="7.5"
                className="fill-rose-600 stroke-surface"
                strokeWidth="2.5"
              />
              <text
                x={toSvgX(tangentX) - 10}
                y={toSvgY(yAtT) - 12}
                textAnchor="end"
                className="fill-rose-700 dark:fill-rose-400 font-mono-math text-[11px] font-bold"
              >
                f&apos;({tangentX.toFixed(1)}) = {slopeAtT.toFixed(1)}
              </text>
            </g>

            <g onPointerDown={() => setDraggingHandle("a")} className="cursor-ew-resize">
              <circle
                cx={toSvgX(boundA)}
                cy={toSvgY(0)}
                r="9"
                className="fill-primary stroke-surface"
                strokeWidth="2.5"
              />
              <text
                x={toSvgX(boundA)}
                y={toSvgY(0) + 3.5}
                textAnchor="middle"
                className="fill-on-primary font-mono-math text-[10px] font-bold pointer-events-none"
              >
                a
              </text>
            </g>

            <g onPointerDown={() => setDraggingHandle("b")} className="cursor-ew-resize">
              <circle
                cx={toSvgX(boundB)}
                cy={toSvgY(0)}
                r="9"
                className="fill-accent stroke-surface"
                strokeWidth="2.5"
              />
              <text
                x={toSvgX(boundB)}
                y={toSvgY(0) + 3.5}
                textAnchor="middle"
                className="fill-white font-mono-math text-[10px] font-bold pointer-events-none"
              >
                b
              </text>
            </g>
          </svg>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant border-t border-outline-variant">
          <div className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
              Exact Integral ∫ₐᵇ x² dx
            </div>
            <div className="font-mono-math text-lg font-bold text-primary mt-1">
              {exactArea.toFixed(3)}{" "}
              <span className="text-xs font-normal text-on-surface-variant">sq.u</span>
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
              Antiderivative [x³/3]
            </div>
            <div className="font-mono-math text-sm font-semibold text-on-surface mt-1.5">
              ({high.toFixed(1)}³ − {low.toFixed(1)}³) / 3
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
              Derivative Slope f&apos;(x₀)
            </div>
            <div className="font-mono-math text-lg font-bold text-rose-700 dark:text-rose-400 mt-1">
              2({tangentX.toFixed(1)}) = {slopeAtT.toFixed(1)}
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 flex flex-col gap-5">
        <div className="rounded-3xl bg-surface border border-outline-variant p-5 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-on-surface">
              <Sliders className="w-4 h-4 text-primary" />
              Bounds &amp; Tangent Controls
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <label className="font-semibold text-on-surface">Lower Bound (a)</label>
              <span className="font-mono-math font-bold text-primary">
                a = {boundA.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0.2, Number((boundB - 0.2).toFixed(1)))}
              step={0.1}
              value={boundA}
              onChange={(e) => setBoundA(Number(e.target.value))}
              className="gyaana-slider w-full bg-primary-container"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <label className="font-semibold text-on-surface">Upper Bound (b)</label>
              <span className="font-mono-math font-bold text-accent">
                b = {boundB.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={Math.min(3.8, Number((boundA + 0.2).toFixed(1)))}
              max={4}
              step={0.1}
              value={boundB}
              onChange={(e) => setBoundB(Number(e.target.value))}
              className="gyaana-slider w-full bg-accent-container/60"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <label className="font-semibold text-on-surface">Tangent Point (x₀)</label>
              <span className="font-mono-math font-bold text-rose-700 dark:text-rose-400">
                x₀ = {tangentX.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={4}
              step={0.1}
              value={tangentX}
              onChange={(e) => setTangentX(Number(e.target.value))}
              className="gyaana-slider w-full bg-rose-200 dark:bg-rose-950"
            />
          </div>

          <div className="pt-3 border-t border-outline-variant space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface">
                Show Riemann Rectangles
              </span>
              <button
                type="button"
                onClick={() => setShowRiemann(!showRiemann)}
                aria-label="Toggle Riemann rectangles"
                className={`w-10 h-[22px] rounded-full transition-colors p-0.5 cursor-pointer ${
                  showRiemann ? "bg-accent" : "bg-surface-container-high"
                }`}
              >
                <div
                  className={`w-[18px] h-[18px] rounded-full bg-white shadow-sm transition-transform ${
                    showRiemann ? "translate-x-[18px]" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            {showRiemann && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-on-surface-variant">
                  <span>Sub-intervals (n = {riemannN})</span>
                  <span className="font-mono-math text-accent">
                    Approx: {riemannSum.toFixed(3)}
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={24}
                  step={1}
                  value={riemannN}
                  onChange={(e) => setRiemannN(Number(e.target.value))}
                  className="gyaana-slider w-full bg-accent-container/60"
                />
              </div>
            )}
          </div>
        </div>

        <div className="rounded-3xl bg-primary-subtle border border-primary/25 p-5 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-primary">
            Fundamental Theorem Connection
          </div>
          <p className="font-editorial text-sm text-on-surface leading-relaxed">
            As you increase <span className="font-mono-math font-semibold">n</span>, the
            teal rectangles hug the curve tightly and converge to the exact definite
            integral <span className="font-mono-math font-bold">{exactArea.toFixed(3)}</span>.
          </p>
          {onOpenTutorWithTopic && (
            <button
              type="button"
              onClick={() =>
                onOpenTutorWithTopic(
                  `Explain step-by-step how to evaluate the definite integral of x^2 from a=${low.toFixed(1)} to b=${high.toFixed(1)} for NEB Grade 11/12 in Learn Mode.`,
                )
              }
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline pt-1 cursor-pointer"
            >
              <span>Practice definite integrals with Gyaana</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

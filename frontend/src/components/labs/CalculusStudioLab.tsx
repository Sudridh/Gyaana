import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import {
  AskTutorButton,
  ChallengeBanner,
  LabStageFrame,
  PresetPills,
  SliderControl,
  TelemetryTile,
  getLabPalette,
  type LabCommonProps,
} from "./LabPrimitives";

type FuncKey = "quad" | "sin" | "exp" | "cubic";

interface FuncDef {
  id: FuncKey;
  label: string;
  formula: string;
  f: (x: number) => number;
  df: (x: number) => number;
  F: (x: number) => number;
  yMin: number;
  yMax: number;
}

const FUNCTIONS: Record<FuncKey, FuncDef> = {
  quad: {
    id: "quad",
    label: "x²",
    formula: "f(x) = x²",
    f: (x) => x * x,
    df: (x) => 2 * x,
    F: (x) => (x * x * x) / 3,
    yMin: -2,
    yMax: 10,
  },
  sin: {
    id: "sin",
    label: "sin(x)",
    formula: "f(x) = sin(x)",
    f: (x) => Math.sin(x),
    df: (x) => Math.cos(x),
    F: (x) => -Math.cos(x),
    yMin: -1.8,
    yMax: 1.8,
  },
  exp: {
    id: "exp",
    label: "e^(0.5x)",
    formula: "f(x) = e^(0.5x)",
    f: (x) => Math.exp(0.5 * x),
    df: (x) => 0.5 * Math.exp(0.5 * x),
    F: (x) => 2 * Math.exp(0.5 * x),
    yMin: -1,
    yMax: 6,
  },
  cubic: {
    id: "cubic",
    label: "0.3x³−x",
    formula: "f(x) = 0.3x³ − x",
    f: (x) => 0.3 * x * x * x - x,
    df: (x) => 0.9 * x * x - 1,
    F: (x) => 0.075 * Math.pow(x, 4) - 0.5 * x * x,
    yMin: -3.2,
    yMax: 3.2,
  },
};

const X_MIN = -3.2;
const X_MAX = 3.2;
const SVG_W = 680;
const SVG_H = 380;
const PAD = { l: 46, r: 22, t: 22, b: 36 };
const PLOT_W = SVG_W - PAD.l - PAD.r;
const PLOT_H = SVG_H - PAD.t - PAD.b;

export function CalculusStudioLab({
  dark,
  solved,
  onSolveChallenge,
  onAskTutor,
}: LabCommonProps) {
  const [funcKey, setFuncKey] = useState<FuncKey>("cubic");
  const [aVal, setAVal] = useState(-1.2);
  const [bVal, setBVal] = useState(2.0);
  const [x0, setX0] = useState(1.6);
  const [showRiemann, setShowRiemann] = useState(true);
  const [nRects, setNRects] = useState(12);
  const [showDerivative, setShowDerivative] = useState(true);
  const [dragging, setDragging] = useState<"a" | "b" | "x0" | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const solveRef = useRef(onSolveChallenge);
  solveRef.current = onSolveChallenge;

  const fn = FUNCTIONS[funcKey];
  const pal = getLabPalette(dark);

  const lo = Math.min(aVal, bVal);
  const hi = Math.max(aVal, bVal);
  const exactIntegral = fn.F(bVal) - fn.F(aVal);
  const fx0 = fn.f(x0);
  const slope = fn.df(x0);
  const isStationaryMission = funcKey === "cubic" && Math.abs(slope) < 0.08;

  useEffect(() => {
    if (isStationaryMission) {
      solveRef.current();
    }
  }, [isStationaryMission]);

  const toX = (x: number) => PAD.l + ((x - X_MIN) / (X_MAX - X_MIN)) * PLOT_W;
  const toY = (y: number) =>
    PAD.t + PLOT_H - ((y - fn.yMin) / (fn.yMax - fn.yMin)) * PLOT_H;
  const fromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return 0;
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * SVG_W;
    const wx = X_MIN + ((sx - PAD.l) / PLOT_W) * (X_MAX - X_MIN);
    return Math.round(Math.max(-3, Math.min(3, wx)) * 20) / 20;
  };

  // Compute Riemann rectangles & sum (midpoint rule)
  const riemann = useMemo(() => {
    const rects: Array<{ x: number; y: number; w: number; h: number; pos: boolean }> = [];
    let sum = 0;
    if (Math.abs(hi - lo) < 0.05) return { rects, sum: 0 };
    const dx = (hi - lo) / nRects;
    const yZero = toY(0);
    for (let i = 0; i < nRects; i++) {
      const xm = lo + (i + 0.5) * dx;
      const val = fn.f(xm);
      sum += val * dx;
      const x1 = toX(lo + i * dx);
      const x2 = toX(lo + (i + 1) * dx);
      const yVal = toY(val);
      rects.push({
        x: x1,
        w: Math.max(1, x2 - x1),
        y: Math.min(yZero, yVal),
        h: Math.abs(yZero - yVal),
        pos: val >= 0,
      });
    }
    return { rects, sum: bVal >= aVal ? sum : -sum };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [funcKey, lo, hi, nRects, aVal, bVal]);

  // Build curve paths
  const { curvePath, derivPath, posAreaPaths, negAreaPaths } = useMemo(() => {
    const samples = 140;
    let cPath = "";
    let dPath = "";
    for (let i = 0; i <= samples; i++) {
      const x = X_MIN + (i / samples) * (X_MAX - X_MIN);
      const y = fn.f(x);
      const dy = fn.df(x);
      const cmd = i === 0 ? "M" : "L";
      cPath += `${cmd} ${toX(x).toFixed(1)} ${Math.max(PAD.t - 10, Math.min(PAD.t + PLOT_H + 10, toY(y))).toFixed(1)} `;
      dPath += `${cmd} ${toX(x).toFixed(1)} ${Math.max(PAD.t - 10, Math.min(PAD.t + PLOT_H + 10, toY(dy))).toFixed(1)} `;
    }

    // Signed area segments separated into positive and negative
    const pPaths: string[] = [];
    const nPaths: string[] = [];
    if (Math.abs(hi - lo) >= 0.05) {
      const segs = 100;
      const y0 = toY(0);
      let currentPos: boolean | null = null;
      let pts: string[] = [];
      let startX = lo;
      for (let i = 0; i <= segs; i++) {
        const x = lo + (i / segs) * (hi - lo);
        const y = fn.f(x);
        const pos = y >= 0;
        const clampedY = Math.max(PAD.t, Math.min(PAD.t + PLOT_H, toY(y)));
        if (currentPos === null) {
          currentPos = pos;
          startX = x;
          pts = [`M ${toX(x).toFixed(1)} ${y0.toFixed(1)}`, `L ${toX(x).toFixed(1)} ${clampedY.toFixed(1)}`];
        } else if (pos !== currentPos) {
          pts.push(`L ${toX(x).toFixed(1)} ${y0.toFixed(1)} Z`);
          (currentPos ? pPaths : nPaths).push(pts.join(" "));
          currentPos = pos;
          startX = x;
          pts = [`M ${toX(startX).toFixed(1)} ${y0.toFixed(1)}`, `L ${toX(x).toFixed(1)} ${clampedY.toFixed(1)}`];
        } else {
          pts.push(`L ${toX(x).toFixed(1)} ${clampedY.toFixed(1)}`);
        }
      }
      if (pts.length > 0 && currentPos !== null) {
        pts.push(`L ${toX(hi).toFixed(1)} ${y0.toFixed(1)} Z`);
        (currentPos ? pPaths : nPaths).push(pts.join(" "));
      }
    }

    return { curvePath: cPath, derivPath: dPath, posAreaPaths: pPaths, negAreaPaths: nPaths };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [funcKey, lo, hi]);

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const x = fromClientX(e.clientX);
    if (dragging === "a") setAVal(x);
    else if (dragging === "b") setBVal(x);
    else setX0(x);
  };

  const yZero = toY(0);
  const xZero = toX(0);
  const tanSpan = 1.1;
  const tx1 = x0 - tanSpan;
  const ty1 = fx0 - slope * tanSpan;
  const tx2 = x0 + tanSpan;
  const ty2 = fx0 + slope * tanSpan;

  const askPrompt = `In the Calculus Studio lab with ${fn.formula}, bounds [a, b] = [${aVal.toFixed(2)}, ${bVal.toFixed(2)}] give exact integral ∫ f(x) dx = ${exactIntegral.toFixed(3)} (Riemann N=${nRects}: ${riemann.sum.toFixed(3)}). At x₀ = ${x0.toFixed(2)}, f(x₀) = ${fx0.toFixed(2)} and tangent slope f'(x₀) = ${slope.toFixed(2)}. Explain the geometric connection between area under the curve and stationary points where f'(x₀) = 0.`;

  return (
    <LabStageFrame
      viewport={
        <>
          <ChallengeBanner
            mission="Find a stationary point on 0.3x³ − x where slope |f′(x₀)| < 0.08"
            solved={solved}
            hintChip={
              isStationaryMission
                ? "f′(x₀) ≈ 0!"
                : `f′(x₀) = ${slope.toFixed(2)}`
            }
          />
          <div className="relative rounded-2xl border border-outline-variant overflow-hidden bg-surface shadow-sm">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full h-auto block select-none touch-none"
              style={{ backgroundColor: pal.bg }}
              onPointerMove={handlePointerMove}
              onPointerUp={() => setDragging(null)}
              onPointerLeave={() => setDragging(null)}
            >
              {/* Grid */}
              {[-3, -2, -1, 0, 1, 2, 3].map((gx) => (
                <g key={gx}>
                  <line
                    x1={toX(gx)}
                    y1={PAD.t}
                    x2={toX(gx)}
                    y2={PAD.t + PLOT_H}
                    stroke={gx === 0 ? pal.axis : pal.grid}
                    strokeWidth={gx === 0 ? 1.5 : 1}
                  />
                  <text
                    x={toX(gx)}
                    y={PAD.t + PLOT_H + 18}
                    textAnchor="middle"
                    fontSize={10}
                    fill={pal.muted}
                    fontFamily="Spline Sans Mono, monospace"
                  >
                    {gx}
                  </text>
                </g>
              ))}

              <line
                x1={PAD.l}
                y1={yZero}
                x2={PAD.l + PLOT_W}
                y2={yZero}
                stroke={pal.axis}
                strokeWidth={1.5}
              />

              {/* Signed area */}
              {posAreaPaths.map((d, i) => (
                <path key={`p-${i}`} d={d} fill={pal.teal} fillOpacity={dark ? 0.28 : 0.22} />
              ))}
              {negAreaPaths.map((d, i) => (
                <path key={`n-${i}`} d={d} fill={pal.rose} fillOpacity={dark ? 0.28 : 0.22} />
              ))}

              {/* Riemann rectangles */}
              {showRiemann
                ? riemann.rects.map((r, i) => (
                    <rect
                      key={i}
                      x={r.x}
                      y={r.y}
                      width={r.w}
                      height={r.h}
                      fill={r.pos ? pal.teal : pal.rose}
                      fillOpacity={0.18}
                      stroke={r.pos ? pal.teal : pal.rose}
                      strokeOpacity={0.65}
                      strokeWidth={1}
                    />
                  ))
                : null}

              {/* Derivative curve f'(x) */}
              {showDerivative ? (
                <>
                  <path
                    d={derivPath}
                    fill="none"
                    stroke={pal.amber}
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    strokeOpacity={0.9}
                  />
                  <circle
                    cx={toX(x0)}
                    cy={Math.max(PAD.t, Math.min(PAD.t + PLOT_H, toY(slope)))}
                    r={4.5}
                    fill={pal.amber}
                  />
                </>
              ) : null}

              {/* Main curve f(x) */}
              <path
                d={curvePath}
                fill="none"
                stroke={pal.indigo}
                strokeWidth={3}
                strokeLinecap="round"
              />

              {/* Tangent line at x0 */}
              <line
                x1={toX(tx1)}
                y1={toY(ty1)}
                x2={toX(tx2)}
                y2={toY(ty2)}
                stroke={isStationaryMission ? pal.emerald : pal.amber}
                strokeWidth={2.2}
                strokeLinecap="round"
              />

              {/* Draggable bound handles a, b */}
              {[
                { key: "a" as const, val: aVal, color: pal.teal, label: "a" },
                { key: "b" as const, val: bVal, color: pal.teal, label: "b" },
              ].map((h) => (
                <g
                  key={h.key}
                  className="cursor-ew-resize"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    (e.currentTarget as Element).setPointerCapture(e.pointerId);
                    setDragging(h.key);
                  }}
                >
                  <line
                    x1={toX(h.val)}
                    y1={PAD.t}
                    x2={toX(h.val)}
                    y2={PAD.t + PLOT_H}
                    stroke={h.color}
                    strokeWidth={1.3}
                    strokeDasharray="3 3"
                  />
                  <circle cx={toX(h.val)} cy={yZero} r={8} fill={h.color} stroke="#fff" strokeWidth={2} />
                  <text
                    x={toX(h.val)}
                    y={yZero + 3.5}
                    textAnchor="middle"
                    fontSize={9}
                    fontWeight={700}
                    fill="#fff"
                    fontFamily="Spline Sans Mono, monospace"
                  >
                    {h.label}
                  </text>
                </g>
              ))}

              {/* Draggable tangent point x0 */}
              <g
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  (e.currentTarget as Element).setPointerCapture(e.pointerId);
                  setDragging("x0");
                }}
              >
                <circle
                  cx={toX(x0)}
                  cy={Math.max(PAD.t, Math.min(PAD.t + PLOT_H, toY(fx0)))}
                  r={8.5}
                  fill={isStationaryMission ? pal.emerald : pal.amber}
                  stroke="#fff"
                  strokeWidth={2.2}
                />
                <text
                  x={toX(x0)}
                  y={Math.max(PAD.t + 14, Math.min(PAD.t + PLOT_H - 10, toY(fx0) - 13))}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={700}
                  fill={isStationaryMission ? pal.emerald : pal.amber}
                  fontFamily="Spline Sans Mono, monospace"
                >
                  x₀={x0.toFixed(2)}
                </text>
              </g>

              {/* Axis legend */}
              <text
                x={xZero + 8}
                y={PAD.t + 12}
                fontSize={10}
                fontWeight={700}
                fill={pal.indigo}
                fontFamily="Spline Sans Mono, monospace"
              >
                {fn.formula}
              </text>
              <text
                x={SVG_W - 18}
                y={PAD.t + 12}
                textAnchor="end"
                fontSize={10}
                fill={pal.muted}
                fontFamily="Spline Sans Mono, monospace"
              >
                Drag handles a, b, x₀
              </text>
            </svg>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <TelemetryTile
              label="Exact ∫ₐᵇ f(x)dx"
              value={exactIntegral.toFixed(2)}
              tone="teal"
            />
            <TelemetryTile
              label={showRiemann ? `Riemann (N=${nRects})` : "Bounds [a, b]"}
              value={
                showRiemann
                  ? riemann.sum.toFixed(2)
                  : `${aVal.toFixed(1)}, ${bVal.toFixed(1)}`
              }
              tone="indigo"
            />
            <TelemetryTile
              label="Slope f′(x₀)"
              value={slope.toFixed(2)}
              tone={isStationaryMission ? "emerald" : "amber"}
            />
            <TelemetryTile label="f(x₀)" value={fx0.toFixed(2)} tone="neutral" />
          </div>
        </>
      }
      controls={
        <div className="rounded-2xl border border-outline-variant bg-surface p-4 flex flex-col justify-between gap-4 h-full">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">
                Function f(x)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(FUNCTIONS) as FuncKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFuncKey(key)}
                    className={`rounded-xl py-1.5 text-xs font-mono-math font-bold border transition-all cursor-pointer ${
                      funcKey === key
                        ? "bg-primary text-on-primary border-primary shadow-sm"
                        : "bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {FUNCTIONS[key].label}
                  </button>
                ))}
              </div>
            </div>

            <SliderControl
              label="Tangent Point x₀"
              value={x0}
              min={-3}
              max={3}
              step={0.05}
              displayValue={x0.toFixed(2)}
              accentClass={isStationaryMission ? "text-emerald-500" : "text-amber-500"}
              onChange={setX0}
            />
            <SliderControl
              label="Lower Bound a"
              value={aVal}
              min={-3}
              max={3}
              step={0.1}
              displayValue={aVal.toFixed(1)}
              accentClass="text-accent"
              onChange={setAVal}
            />
            <SliderControl
              label="Upper Bound b"
              value={bVal}
              min={-3}
              max={3}
              step={0.1}
              displayValue={bVal.toFixed(1)}
              accentClass="text-accent"
              onChange={setBVal}
            />

            <div className="space-y-2 rounded-xl bg-surface-container-low border border-outline-variant p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-on-surface">
                  Riemann Sum Overlay
                </span>
                <button
                  type="button"
                  onClick={() => setShowRiemann((v) => !v)}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                    showRiemann
                      ? "bg-accent text-white"
                      : "bg-surface border border-outline-variant text-on-surface-variant"
                  }`}
                >
                  {showRiemann ? "ON" : "OFF"}
                </button>
              </div>
              {showRiemann ? (
                <SliderControl
                  label="Rectangles N"
                  value={nRects}
                  min={4}
                  max={40}
                  step={1}
                  accentClass="text-accent"
                  onChange={setNRects}
                />
              ) : null}
              <div className="flex items-center justify-between pt-1 border-t border-outline-variant/60">
                <span className="text-xs font-semibold text-on-surface">
                  Derivative Curve f′(x)
                </span>
                <button
                  type="button"
                  onClick={() => setShowDerivative((v) => !v)}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                    showDerivative
                      ? "bg-amber-500 text-white"
                      : "bg-surface border border-outline-variant text-on-surface-variant"
                  }`}
                >
                  {showDerivative ? "ON" : "OFF"}
                </button>
              </div>
            </div>

            <PresetPills
              presets={[
                {
                  label: "Signed Area",
                  onClick: () => {
                    setFuncKey("sin");
                    setAVal(-2.4);
                    setBVal(2.4);
                    setX0(0);
                  },
                },
                {
                  label: "Local Max",
                  onClick: () => {
                    setFuncKey("cubic");
                    setX0(-1.05);
                    setAVal(-1.8);
                    setBVal(1.8);
                  },
                },
              ]}
            />
          </div>

          <AskTutorButton
            onClick={onAskTutor ? () => onAskTutor(askPrompt) : undefined}
          />
        </div>
      }
    />
  );
}

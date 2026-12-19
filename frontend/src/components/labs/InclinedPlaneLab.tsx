import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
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

export function InclinedPlaneLab({
  dark,
  solved,
  onSolveChallenge,
  onAskTutor,
}: LabCommonProps) {
  const [angleDeg, setAngleDeg] = useState(25);
  const [mass, setMass] = useState(5);
  const [mu, setMu] = useState(0.35);
  const [appliedF, setAppliedF] = useState(0); // + uphill, - downhill
  const [playing, setPlaying] = useState(true);

  const [pos, setPos] = useState(0.35); // 0 top .. 1 bottom along ramp
  const [vel, setVel] = useState(0); // + down-slope, - up-slope
  const [vHistory, setVHistory] = useState<number[]>(Array(36).fill(0));

  const posRef = useRef(0.35);
  const velRef = useRef(0);
  const solveRef = useRef(onSolveChallenge);
  solveRef.current = onSolveChallenge;

  const g = 9.8;
  const rad = (angleDeg * Math.PI) / 180;
  const mg = mass * g;
  const mgSin = mg * Math.sin(rad); // down-slope (+)
  const mgCos = mg * Math.cos(rad); // normal
  const normal = mgCos;
  const fMaxStatic = mu * normal;
  const thetaC = (Math.atan(mu) * 180) / Math.PI;

  // Driving force along slope (+ down-slope, - up-slope)
  const drive = mgSin - appliedF;
  let friction = 0; // opposes motion/tendency
  let fNet = 0;
  let accel = 0;

  if (Math.abs(vel) < 0.04 && Math.abs(drive) <= fMaxStatic) {
    friction = -drive;
    fNet = 0;
    accel = 0;
  } else {
    const sign = Math.abs(vel) >= 0.04 ? Math.sign(vel) : Math.sign(drive);
    friction = -sign * fMaxStatic;
    fNet = drive + friction;
    accel = fNet / mass;
  }

  const isMissionHit =
    Math.abs(appliedF) < 0.1 &&
    Math.abs(mu - 0.5) < 0.02 &&
    accel >= 0.1 &&
    accel <= 1.0;

  useEffect(() => {
    if (isMissionHit) {
      solveRef.current();
    }
  }, [isMissionHit]);

  const accelRef = useRef(accel);
  accelRef.current = accel;
  const playingRef = useRef(playing);
  playingRef.current = playing;

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    let histTimer = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (playingRef.current) {
        const a = accelRef.current;
        if (Math.abs(a) < 0.01 && Math.abs(velRef.current) < 0.05) {
          velRef.current = 0;
        } else {
          velRef.current = Math.max(-14, Math.min(14, velRef.current + a * dt));
          posRef.current += velRef.current * dt * 0.14;
          if (posRef.current > 0.92) {
            posRef.current = 0.08;
            velRef.current = 0;
          } else if (posRef.current < 0.06) {
            posRef.current = 0.9;
            velRef.current = 0;
          }
        }
        setPos(posRef.current);
        setVel(velRef.current);
        histTimer += dt;
        if (histTimer > 0.09) {
          histTimer = 0;
          setVHistory((prev) => [...prev.slice(1), velRef.current]);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const resetBlock = () => {
    posRef.current = 0.35;
    velRef.current = 0;
    setPos(0.35);
    setVel(0);
    setVHistory(Array(36).fill(0));
  };

  const pal = getLabPalette(dark);
  const W = 680;
  const H = 370;
  const baseL = 110;
  const baseR = 540;
  const groundY = 300;
  const rampLen = baseR - baseL;
  const rise = Math.min(220, rampLen * Math.tan(rad));
  const topX = baseL;
  const topY = groundY - rise;
  const realAngle = Math.atan2(rise, rampLen);
  const realLen = Math.hypot(rampLen, rise);

  // Block center position along ramp
  const s = 0.12 + pos * 0.72;
  const ux = Math.cos(realAngle);
  const uy = Math.sin(realAngle); // down-slope unit vector in SVG
  const nx = uy; // outward normal unit vector
  const ny = -ux;
  const bx = topX + ux * realLen * s;
  const by = topY + uy * realLen * s;
  const blockSize = 36 + Math.min(18, mass * 0.8);
  const cx = bx + nx * (blockSize / 2);
  const cy = by + ny * (blockSize / 2);

  // Force arrow scale
  const fScale = 1.0;
  const clampLen = (f: number) => Math.max(0, Math.min(88, Math.abs(f) * fScale));

  const sparkPath = vHistory
    .map((v, i) => {
      const sx = (i / (vHistory.length - 1)) * 150;
      const sy = 36 - Math.max(-1, Math.min(1, v / 10)) * 28;
      return `${i === 0 ? "M" : "L"} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
    })
    .join(" ");

  const askPrompt = `In the Inclined Plane lab (θ = ${angleDeg}°, m = ${mass} kg, μ = ${mu.toFixed(2)}, applied uphill force F = ${appliedF} N), I have mg sinθ = ${mgSin.toFixed(1)} N, friction f = ${Math.abs(friction).toFixed(1)} N, net force = ${fNet.toFixed(1)} N, acceleration a = ${accel.toFixed(2)} m/s², and critical angle θc = ${thetaC.toFixed(1)}°. Walk me through the free-body diagram and why static friction holds up to θc.`;

  return (
    <LabStageFrame
      viewport={
        <>
          <ChallengeBanner
            mission="With F = 0 and μ = 0.50, tilt θ just above θc so 0.1 ≤ a ≤ 1.0 m/s²"
            solved={solved}
            hintChip={
              isMissionHit
                ? "SLIDING!"
                : `θc = ${thetaC.toFixed(1)}°`
            }
          />
          <div className="relative rounded-2xl border border-outline-variant overflow-hidden bg-surface shadow-sm">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto block"
              style={{ backgroundColor: pal.bg }}
            >
              <defs>
                <marker id="inc-indigo" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill={pal.indigo} />
                </marker>
                <marker id="inc-teal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill={pal.teal} />
                </marker>
                <marker id="inc-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill={pal.amber} />
                </marker>
                <marker id="inc-rose" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill={pal.rose} />
                </marker>
              </defs>

              {/* Ground line */}
              <line x1={40} y1={groundY} x2={W - 40} y2={groundY} stroke={pal.axis} strokeWidth={2} />

              {/* Ramp wedge */}
              <polygon
                points={`${topX},${topY} ${baseR},${groundY} ${topX},${groundY}`}
                fill={dark ? "rgba(99, 102, 241, 0.14)" : "rgba(79, 70, 229, 0.10)"}
                stroke={pal.indigo}
                strokeWidth={2}
              />

              {/* Angle arc θ */}
              {angleDeg > 2 ? (
                <>
                  <path
                    d={`M ${baseR - 52} ${groundY} A 52 52 0 0 1 ${baseR - 52 * Math.cos(realAngle)} ${groundY - 52 * Math.sin(realAngle)}`}
                    fill="none"
                    stroke={pal.amber}
                    strokeWidth={1.8}
                  />
                  <text
                    x={baseR - 74}
                    y={groundY - 12}
                    fontSize={12}
                    fontWeight={700}
                    fill={pal.amber}
                    fontFamily="Spline Sans Mono, monospace"
                  >
                    {angleDeg}°
                  </text>
                </>
              ) : null}

              {/* Mass Block */}
              <g
                transform={`translate(${cx} ${cy}) rotate(${(realAngle * 180) / Math.PI})`}
              >
                <rect
                  x={-blockSize / 2}
                  y={-blockSize / 2}
                  width={blockSize}
                  height={blockSize}
                  rx={8}
                  fill={dark ? "#1E293B" : "#FFFFFF"}
                  stroke={isMissionHit ? pal.emerald : pal.indigo}
                  strokeWidth={2.4}
                />
                <text
                  x={0}
                  y={4}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill={pal.text}
                  fontFamily="Spline Sans Mono, monospace"
                >
                  {mass}kg
                </text>
              </g>

              {/* Weight vector mg (straight down) */}
              <line
                x1={cx}
                y1={cy}
                x2={cx}
                y2={cy + clampLen(mg)}
                stroke={pal.rose}
                strokeWidth={2.2}
                markerEnd="url(#inc-rose)"
              />
              <text x={cx + 8} y={cy + clampLen(mg) + 2} fontSize={10} fontWeight={700} fill={pal.rose} fontFamily="Spline Sans Mono, monospace">
                mg
              </text>

              {/* Dashed components mg cosθ and mg sinθ */}
              <line
                x1={cx}
                y1={cy}
                x2={cx - nx * clampLen(mgCos)}
                y2={cy - ny * clampLen(mgCos)}
                stroke={pal.rose}
                strokeOpacity={0.55}
                strokeWidth={1.6}
                strokeDasharray="4 3"
              />
              <line
                x1={cx}
                y1={cy}
                x2={cx + ux * clampLen(mgSin)}
                y2={cy + uy * clampLen(mgSin)}
                stroke={pal.amber}
                strokeWidth={2}
                strokeDasharray="4 3"
                markerEnd="url(#inc-amber)"
              />

              {/* Normal force N */}
              <line
                x1={cx}
                y1={cy}
                x2={cx + nx * clampLen(normal)}
                y2={cy + ny * clampLen(normal)}
                stroke={pal.teal}
                strokeWidth={2.4}
                markerEnd="url(#inc-teal)"
              />
              <text
                x={cx + nx * (clampLen(normal) + 12)}
                y={cy + ny * (clampLen(normal) + 12)}
                fontSize={10}
                fontWeight={700}
                fill={pal.teal}
                fontFamily="Spline Sans Mono, monospace"
              >
                N
              </text>

              {/* Friction f */}
              {Math.abs(friction) > 0.5 ? (
                <>
                  <line
                    x1={bx}
                    y1={by}
                    x2={bx + ux * Math.sign(friction) * clampLen(friction)}
                    y2={by + uy * Math.sign(friction) * clampLen(friction)}
                    stroke={pal.indigo}
                    strokeWidth={2.6}
                    markerEnd="url(#inc-indigo)"
                  />
                  <text
                    x={bx + ux * Math.sign(friction) * (clampLen(friction) + 10)}
                    y={by + uy * Math.sign(friction) * (clampLen(friction) + 10) + 12}
                    fontSize={10}
                    fontWeight={700}
                    fill={pal.indigo}
                    fontFamily="Spline Sans Mono, monospace"
                  >
                    f
                  </text>
                </>
              ) : null}

              {/* Live v(t) sparkline card inside SVG */}
              <g transform="translate(490, 20)">
                <rect
                  x={0}
                  y={0}
                  width={170}
                  height={82}
                  rx={10}
                  fill={pal.bgSubtle}
                  stroke={pal.border}
                />
                <text x={10} y={16} fontSize={9.5} fontWeight={700} fill={pal.muted} fontFamily="Spline Sans Mono, monospace">
                  LIVE v(t) = {vel.toFixed(1)} m/s
                </text>
                <g transform="translate(10, 12)">
                  <line x1={0} y1={36} x2={150} y2={36} stroke={pal.gridMajor} strokeDasharray="2 2" />
                  <path d={sparkPath} fill="none" stroke={pal.teal} strokeWidth={2} />
                </g>
              </g>
            </svg>

            <div className="absolute top-3 left-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPlaying((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-surface/85 backdrop-blur border border-outline-variant px-2.5 py-1 text-[11px] font-bold text-on-surface cursor-pointer"
              >
                {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {playing ? "Pause" : "Play"}
              </button>
              <button
                type="button"
                onClick={resetBlock}
                className="inline-flex items-center gap-1 rounded-full bg-surface/85 backdrop-blur border border-outline-variant px-2.5 py-1 text-[11px] font-bold text-on-surface cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <TelemetryTile label="mg sinθ" value={mgSin.toFixed(1)} sub="N" tone="amber" />
            <TelemetryTile label="Friction f" value={Math.abs(friction).toFixed(1)} sub="N" tone="indigo" />
            <TelemetryTile label="Net Force" value={fNet.toFixed(1)} sub="N" tone="rose" />
            <TelemetryTile
              label="Accel a"
              value={accel.toFixed(2)}
              sub="m/s²"
              tone={isMissionHit ? "emerald" : "teal"}
            />
            <TelemetryTile label="Critical θc" value={`${thetaC.toFixed(1)}°`} tone="neutral" />
          </div>
        </>
      }
      controls={
        <div className="rounded-2xl border border-outline-variant bg-surface p-4 flex flex-col justify-between gap-4 h-full">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Ramp Controls
              </span>
              <span className="font-mono-math text-[11px] font-semibold text-primary">
                θc = tan⁻¹(μ)
              </span>
            </div>

            <SliderControl
              label="Ramp Angle θ"
              value={angleDeg}
              min={0}
              max={45}
              step={1}
              unit="°"
              accentClass="text-amber-500"
              onChange={(v) => {
                setAngleDeg(v);
              }}
            />
            <SliderControl
              label="Mass m"
              value={mass}
              min={1}
              max={20}
              step={1}
              unit="kg"
              onChange={setMass}
            />
            <SliderControl
              label="Friction μ"
              value={mu}
              min={0}
              max={0.8}
              step={0.02}
              displayValue={mu.toFixed(2)}
              accentClass="text-primary"
              onChange={setMu}
            />
            <SliderControl
              label="Applied Push F"
              value={appliedF}
              min={-40}
              max={40}
              step={1}
              displayValue={`${appliedF > 0 ? "+" : ""}${appliedF} N`}
              accentClass="text-accent"
              onChange={setAppliedF}
            />

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant block">
                Presets
              </span>
              <PresetPills
                presets={[
                  {
                    label: "Frictionless",
                    onClick: () => {
                      setMu(0);
                      setAppliedF(0);
                      setAngleDeg(22);
                      resetBlock();
                    },
                  },
                  {
                    label: "Set μ = 0.50",
                    onClick: () => {
                      setMu(0.5);
                      setAppliedF(0);
                      setAngleDeg(24);
                      resetBlock();
                    },
                  },
                  {
                    label: "Push Uphill",
                    onClick: () => {
                      setMu(0.2);
                      setAngleDeg(20);
                      setAppliedF(35);
                      resetBlock();
                    },
                  },
                ]}
              />
            </div>

            <div className="rounded-xl bg-surface-container-low border border-outline-variant p-3 text-xs font-mono-math flex items-center justify-between">
              <span className="text-on-surface-variant">State</span>
              <span className={`font-bold ${Math.abs(accel) < 0.01 ? "text-amber-500" : "text-emerald-500"}`}>
                {Math.abs(accel) < 0.01 && Math.abs(vel) < 0.05
                  ? "STATIC HOLD"
                  : accel > 0
                    ? "SLIDING DOWN"
                    : "MOVING UP"}
              </span>
            </div>
          </div>

          <AskTutorButton
            onClick={onAskTutor ? () => onAskTutor(askPrompt) : undefined}
          />
        </div>
      }
    />
  );
}

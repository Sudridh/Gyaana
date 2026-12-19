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
  useRetinaCanvas,
  type LabCommonProps,
} from "./LabPrimitives";

interface GravityBody {
  id: "earth" | "moon" | "mars";
  label: string;
  g: number;
  skyTint: string;
}

const GRAVITY_BODIES: GravityBody[] = [
  { id: "earth", label: "Earth 9.8", g: 9.8, skyTint: "rgba(99, 102, 241, 0.08)" },
  { id: "moon", label: "Moon 1.62", g: 1.62, skyTint: "rgba(148, 163, 184, 0.08)" },
  { id: "mars", label: "Mars 3.72", g: 3.72, skyTint: "rgba(249, 115, 22, 0.08)" },
];

interface GhostArc {
  angleDeg: number;
  speed: number;
  g: number;
}

export function ProjectileLab({
  dark,
  solved,
  onSolveChallenge,
  onAskTutor,
}: LabCommonProps) {
  const [angleDeg, setAngleDeg] = useState(45);
  const [speed, setSpeed] = useState(25);
  const [bodyId, setBodyId] = useState<GravityBody["id"]>("earth");
  const [targetX, setTargetX] = useState(60);
  const [ghost, setGhost] = useState<GhostArc | null>({
    angleDeg: 30,
    speed: 25,
    g: 9.8,
  });
  const [playing, setPlaying] = useState(true);
  const [hitBurst, setHitBurst] = useState(false);

  const [simSnapshot, setSimSnapshot] = useState({ t: 0, speedNow: 25, x: 0, y: 0 });
  const simTimeRef = useRef(0);
  const burstRef = useRef(0);
  const draggingTargetRef = useRef(false);
  const solveRef = useRef(onSolveChallenge);
  solveRef.current = onSolveChallenge;

  const body = GRAVITY_BODIES.find((b) => b.id === bodyId) ?? GRAVITY_BODIES[0];
  const g = body.g;
  const rad = (angleDeg * Math.PI) / 180;
  const vx0 = speed * Math.cos(rad);
  const vy0 = speed * Math.sin(rad);

  const maxHeight = (vy0 * vy0) / (2 * g);
  const flightTime = (2 * vy0) / g;
  const range = (speed * speed * Math.sin(2 * rad)) / g;

  const onTargetHit =
    bodyId === "earth" && Math.abs(range - targetX) <= 1.5;

  const { canvasRef, sizeRef } = useRetinaCanvas();

  // Keep latest physics params accessible inside RAF loop without restarting on every render
  const paramsRef = useRef({
    angleDeg,
    speed,
    g,
    vx0,
    vy0,
    maxHeight,
    flightTime,
    range,
    targetX,
    ghost,
    playing,
    dark,
    bodyId,
    skyTint: body.skyTint,
  });
  paramsRef.current = {
    angleDeg,
    speed,
    g,
    vx0,
    vy0,
    maxHeight,
    flightTime,
    range,
    targetX,
    ghost,
    playing,
    dark,
    bodyId,
    skyTint: body.skyTint,
  };

  // Trigger mission check & celebration when shot reaches landing
  useEffect(() => {
    if (bodyId === "earth" && Math.abs(range - 60) <= 1.5 && targetX === 60) {
      setHitBurst(true);
      burstRef.current = 1.0;
      solveRef.current();
    } else if (Math.abs(range - targetX) <= 1.5) {
      setHitBurst(true);
      burstRef.current = 1.0;
    } else {
      setHitBurst(false);
    }
  }, [angleDeg, speed, bodyId, range, targetX]);

  // Relaunch smoothly on parameter change
  const launch = (nextGhost?: GhostArc | null) => {
    if (nextGhost !== undefined) setGhost(nextGhost);
    simTimeRef.current = 0;
    setPlaying(true);
  };

  const applyPreset = (
    nextAngle: number,
    nextSpeed: number,
    nextBody: GravityBody["id"],
    saveGhost = true,
  ) => {
    if (saveGhost) {
      setGhost({ angleDeg, speed, g });
    }
    setAngleDeg(nextAngle);
    setSpeed(nextSpeed);
    setBodyId(nextBody);
    simTimeRef.current = 0;
    setPlaying(true);
  };

  // Pointer drag for target flag
  const getWorldXFromClient = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return targetX;
    const rect = canvas.getBoundingClientRect();
    const padL = 52;
    const padR = 28;
    const maxW = Math.max(90, Math.ceil(Math.max(range, targetX, 80) * 1.12));
    const px = clientX - rect.left - padL;
    const plotW = Math.max(100, rect.width - padL - padR);
    return Math.round(Math.max(15, Math.min(maxW - 5, (px / plotW) * maxW)));
  };

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    let uiTick = 0;

    const drawArrow = (
      ctx: CanvasRenderingContext2D,
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      color: string,
      label?: string,
      width = 2.2,
    ) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 3) return;
      const ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      const head = 7;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(
        x2 - head * Math.cos(ang - 0.45),
        y2 - head * Math.sin(ang - 0.45),
      );
      ctx.lineTo(
        x2 - head * Math.cos(ang + 0.45),
        y2 - head * Math.sin(ang + 0.45),
      );
      ctx.closePath();
      ctx.fill();

      if (label) {
        ctx.font = "600 10px 'Spline Sans Mono', monospace";
        ctx.fillText(label, x2 + Math.cos(ang) * 6 - 4, y2 + Math.sin(ang) * 6 + 3);
      }
      ctx.restore();
    };

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const p = paramsRef.current;
      const pal = getLabPalette(p.dark);
      const canvas = canvasRef.current;
      const { width, height, dpr } = sizeRef.current;

      if (p.playing) {
        const speedScale = p.flightTime > 8 ? 2.2 : 1.15;
        simTimeRef.current += dt * speedScale;
        if (simTimeRef.current > p.flightTime + 0.55) {
          simTimeRef.current = 0;
        }
      }
      if (burstRef.current > 0) {
        burstRef.current = Math.max(0, burstRef.current - dt * 1.1);
      }

      const t = Math.min(simTimeRef.current, p.flightTime);

      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          // Background
          ctx.fillStyle = pal.bg;
          ctx.fillRect(0, 0, width, height);

          // Subtle ambient glow
          const grad = ctx.createRadialGradient(
            width * 0.2,
            height * 0.85,
            10,
            width * 0.2,
            height * 0.85,
            width * 0.75,
          );
          grad.addColorStop(0, p.skyTint);
          grad.addColorStop(1, "transparent");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);

          const padL = 52;
          const padR = 28;
          const padT = 32;
          const padB = 46;
          const plotW = width - padL - padR;
          const plotH = height - padT - padB;

          const worldMaxX = Math.max(95, Math.ceil(Math.max(p.range, p.targetX, 75) * 1.12));
          const ghostH = p.ghost
            ? (Math.pow(p.ghost.speed * Math.sin((p.ghost.angleDeg * Math.PI) / 180), 2) /
                (2 * p.ghost.g))
            : 0;
          const worldMaxY = Math.max(32, Math.ceil(Math.max(p.maxHeight, ghostH, 24) * 1.28));

          // Preserve visual aspect reasonably while filling space
          const toX = (wx: number) => padL + (wx / worldMaxX) * plotW;
          const toY = (wy: number) => padT + plotH - (wy / worldMaxY) * plotH;

          // Grid lines
          const stepX = worldMaxX > 180 ? 40 : worldMaxX > 110 ? 20 : 10;
          const stepY = worldMaxY > 90 ? 20 : worldMaxY > 45 ? 10 : 5;
          ctx.lineWidth = 1;
          for (let wx = 0; wx <= worldMaxX; wx += stepX) {
            const sx = toX(wx);
            ctx.strokeStyle = wx === 0 ? pal.axis : pal.grid;
            ctx.beginPath();
            ctx.moveTo(sx, padT);
            ctx.lineTo(sx, padT + plotH);
            ctx.stroke();

            ctx.fillStyle = pal.muted;
            ctx.font = "500 10px 'Spline Sans Mono', monospace";
            ctx.textAlign = "center";
            ctx.fillText(`${wx}m`, sx, padT + plotH + 16);
          }
          for (let wy = 0; wy <= worldMaxY; wy += stepY) {
            const sy = toY(wy);
            ctx.strokeStyle = wy === 0 ? pal.axis : pal.grid;
            ctx.beginPath();
            ctx.moveTo(padL, sy);
            ctx.lineTo(padL + plotW, sy);
            ctx.stroke();

            if (wy > 0) {
              ctx.fillStyle = pal.muted;
              ctx.font = "500 10px 'Spline Sans Mono', monospace";
              ctx.textAlign = "right";
              ctx.fillText(`${wy}`, padL - 8, sy + 3);
            }
          }

          // Ground strip
          ctx.fillStyle = p.dark ? "rgba(30, 41, 59, 0.85)" : "rgba(226, 232, 240, 0.9)";
          ctx.fillRect(padL, padT + plotH, plotW, 5);

          // Ghost comparison arc
          if (p.ghost) {
            const gRad = (p.ghost.angleDeg * Math.PI) / 180;
            const gT = (2 * p.ghost.speed * Math.sin(gRad)) / p.ghost.g;
            const gVx = p.ghost.speed * Math.cos(gRad);
            const gVy = p.ghost.speed * Math.sin(gRad);
            ctx.save();
            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = p.dark
              ? "rgba(148, 163, 184, 0.35)"
              : "rgba(100, 116, 139, 0.38)";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            for (let i = 0; i <= 60; i++) {
              const tt = (i / 60) * gT;
              const wx = gVx * tt;
              const wy = Math.max(0, gVy * tt - 0.5 * p.ghost.g * tt * tt);
              if (i === 0) ctx.moveTo(toX(wx), toY(wy));
              else ctx.lineTo(toX(wx), toY(wy));
            }
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = pal.muted;
            ctx.font = "500 10px 'Spline Sans Mono', monospace";
            ctx.textAlign = "left";
            ctx.fillText(
              `prev ${p.ghost.angleDeg}°`,
              toX(gVx * gT * 0.5),
              Math.max(padT + 14, toY(ghostH) - 6),
            );
            ctx.restore();
          }

          // Full predicted curve (faint)
          ctx.save();
          ctx.setLineDash([3, 5]);
          ctx.strokeStyle = pal.indigoSoft;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i <= 80; i++) {
            const tt = (i / 80) * p.flightTime;
            const wx = p.vx0 * tt;
            const wy = Math.max(0, p.vy0 * tt - 0.5 * p.g * tt * tt);
            if (i === 0) ctx.moveTo(toX(wx), toY(wy));
            else ctx.lineTo(toX(wx), toY(wy));
          }
          ctx.stroke();
          ctx.restore();

          // Draggable Target Flag
          const tx = toX(p.targetX);
          const ty = padT + plotH;
          const isHit = Math.abs(p.range - p.targetX) <= 1.5;
          ctx.save();
          ctx.fillStyle = isHit ? pal.emeraldSoft : pal.roseSoft;
          ctx.beginPath();
          ctx.ellipse(tx, ty, 14, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isHit ? pal.emerald : pal.rose;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx, ty - 28);
          ctx.stroke();
          ctx.fillStyle = isHit ? pal.emerald : pal.rose;
          ctx.beginPath();
          ctx.moveTo(tx, ty - 28);
          ctx.lineTo(tx + 16, ty - 22);
          ctx.lineTo(tx, ty - 16);
          ctx.closePath();
          ctx.fill();
          ctx.font = "700 10px 'Spline Sans Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(`${p.targetX}m`, tx, ty + 30);
          ctx.restore();

          // Bullseye burst ring
          if (burstRef.current > 0) {
            const r = (1 - burstRef.current) * 46 + 8;
            ctx.save();
            ctx.strokeStyle = pal.emerald;
            ctx.globalAlpha = burstRef.current;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(toX(p.range), ty, r, Math.PI, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Glowing active trajectory trail up to current t
          ctx.save();
          ctx.strokeStyle = pal.indigo;
          ctx.lineWidth = 3;
          ctx.shadowColor = pal.indigo;
          ctx.shadowBlur = p.dark ? 10 : 4;
          ctx.beginPath();
          const steps = 64;
          for (let i = 0; i <= steps; i++) {
            const tt = (i / steps) * t;
            const wx = p.vx0 * tt;
            const wy = Math.max(0, p.vy0 * tt - 0.5 * p.g * tt * tt);
            if (i === 0) ctx.moveTo(toX(wx), toY(wy));
            else ctx.lineTo(toX(wx), toY(wy));
          }
          ctx.stroke();
          ctx.restore();

          // Apex marker H
          const apexX = toX(p.range / 2);
          const apexY = toY(p.maxHeight);
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = pal.amber;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(apexX, apexY);
          ctx.lineTo(apexX, padT + plotH);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = pal.amber;
          ctx.beginPath();
          ctx.arc(apexX, apexY, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = "700 10px 'Spline Sans Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(`H=${p.maxHeight.toFixed(1)}m`, apexX, Math.max(padT + 12, apexY - 8));
          ctx.restore();

          // Cannon barrel at origin
          const ox = toX(0);
          const oy = toY(0);
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate((-p.angleDeg * Math.PI) / 180);
          ctx.fillStyle = p.dark ? "#334155" : "#475569";
          ctx.beginPath();
          ctx.roundRect(0, -5, 22, 10, 4);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = pal.indigo;
          ctx.beginPath();
          ctx.arc(ox, oy, 7, 0, Math.PI * 2);
          ctx.fill();

          // Projectile ball & velocity vectors
          const curX = p.vx0 * t;
          const curY = Math.max(0, p.vy0 * t - 0.5 * p.g * t * t);
          const curVy = p.vy0 - p.g * t;
          const bx = toX(curX);
          const by = toY(curY);
          const vecScale = 1.65;

          drawArrow(ctx, bx, by, bx + p.vx0 * vecScale, by, pal.teal, "vx", 2);
          drawArrow(ctx, bx, by, bx, by - curVy * vecScale, pal.rose, "vy", 2);
          drawArrow(
            ctx,
            bx,
            by,
            bx + p.vx0 * vecScale,
            by - curVy * vecScale,
            pal.indigo,
            "v",
            2.4,
          );

          ctx.save();
          ctx.fillStyle = pal.indigo;
          ctx.shadowColor = pal.indigo;
          ctx.shadowBlur = p.dark ? 14 : 6;
          ctx.beginPath();
          ctx.arc(bx, by, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.arc(bx, by, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Corner legend chip inside canvas
          ctx.fillStyle = pal.muted;
          ctx.font = "600 10px 'Spline Sans Mono', monospace";
          ctx.textAlign = "right";
          ctx.fillText("Drag target flag along ground", width - 16, 18);

          uiTick += dt;
          if (uiTick > 0.08) {
            uiTick = 0;
            setSimSnapshot({
              t,
              speedNow: Math.hypot(p.vx0, curVy),
              x: curX,
              y: curY,
            });
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [canvasRef, sizeRef]);

  const askPrompt = `In the Projectile Motion lab on ${body.id} (g = ${g} m/s²), I launched at θ = ${angleDeg}° and u = ${speed} m/s, getting max height H = ${maxHeight.toFixed(1)} m, range R = ${range.toFixed(1)} m, and flight time T = ${flightTime.toFixed(2)} s. Explain how θ and u affect R and why complementary angles give the same range.`;

  return (
    <LabStageFrame
      viewport={
        <>
          <ChallengeBanner
            mission="Hit the 60 m target on Earth within ±1.5 m"
            solved={solved}
            hintChip={onTargetHit ? "BULLSEYE!" : `Δ = ${Math.abs(range - targetX).toFixed(1)} m`}
          />
          <div className="relative h-[340px] sm:h-[390px] w-full rounded-2xl border border-outline-variant overflow-hidden bg-surface shadow-sm">
            <canvas
              ref={canvasRef}
              className="w-full h-full block cursor-crosshair touch-none"
              onPointerDown={(e) => {
                draggingTargetRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                setTargetX(getWorldXFromClient(e.clientX));
              }}
              onPointerMove={(e) => {
                if (!draggingTargetRef.current) return;
                setTargetX(getWorldXFromClient(e.clientX));
              }}
              onPointerUp={() => {
                draggingTargetRef.current = false;
              }}
            />
            <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1 rounded-full bg-surface/85 backdrop-blur border border-outline-variant px-2.5 py-1 text-[11px] font-bold text-on-surface hover:border-primary/40 cursor-pointer"
              >
                {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {playing ? "Pause" : "Play"}
              </button>
              <button
                type="button"
                onClick={() => launch()}
                className="inline-flex items-center gap-1 rounded-full bg-surface/85 backdrop-blur border border-outline-variant px-2.5 py-1 text-[11px] font-bold text-on-surface hover:border-primary/40 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Launch
              </button>
            </div>
            {hitBurst ? (
              <div className="absolute bottom-14 right-3 rounded-full bg-emerald-500/20 border border-emerald-500/50 px-3 py-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-300 backdrop-blur">
                Direct Hit! {range.toFixed(1)} m
              </div>
            ) : null}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <TelemetryTile
              label="Max Height H"
              value={maxHeight.toFixed(1)}
              sub="m"
              tone="amber"
            />
            <TelemetryTile
              label="Range R"
              value={range.toFixed(1)}
              sub="m"
              tone={onTargetHit ? "emerald" : "indigo"}
            />
            <TelemetryTile
              label="Flight Time T"
              value={flightTime.toFixed(2)}
              sub="s"
              tone="teal"
            />
            <TelemetryTile
              label="Live Speed |v|"
              value={simSnapshot.speedNow.toFixed(1)}
              sub="m/s"
              tone="rose"
            />
          </div>
        </>
      }
      controls={
        <div className="rounded-2xl border border-outline-variant bg-surface p-4 flex flex-col justify-between gap-4 h-full">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Launch Controls
              </span>
              <span className="font-mono-math text-[11px] font-semibold text-primary">
                R = u²sin2θ / g
              </span>
            </div>

            <SliderControl
              label="Launch Angle θ"
              value={angleDeg}
              min={5}
              max={85}
              step={1}
              unit="°"
              onChange={(v) => {
                setGhost({ angleDeg, speed, g });
                setAngleDeg(v);
              }}
            />

            <SliderControl
              label="Initial Speed u"
              value={speed}
              min={10}
              max={50}
              step={0.5}
              unit="m/s"
              accentClass="text-accent"
              onChange={(v) => setSpeed(v)}
            />

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-on-surface block">
                Gravity (g)
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {GRAVITY_BODIES.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => applyPreset(angleDeg, speed, b.id)}
                    className={`rounded-xl py-1.5 text-[11px] font-bold border transition-all cursor-pointer ${
                      bodyId === b.id
                        ? "bg-primary text-on-primary border-primary shadow-sm"
                        : "bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant block">
                Quick Presets
              </span>
              <PresetPills
                presets={[
                  {
                    label: "30° vs 60°",
                    onClick: () => {
                      setTargetX(60);
                      applyPreset(60, 26, "earth", true);
                      setGhost({ angleDeg: 30, speed: 26, g: 9.8 });
                    },
                  },
                  {
                    label: "45° Max Range",
                    onClick: () => {
                      setTargetX(60);
                      applyPreset(45, 24.5, "earth");
                    },
                  },
                  {
                    label: "Moon Jump",
                    onClick: () => applyPreset(45, 14, "moon"),
                  },
                ]}
              />
            </div>

            <div className="rounded-xl bg-surface-container-low border border-outline-variant p-3 grid grid-cols-3 gap-2 text-center font-mono-math text-[11px]">
              <div>
                <div className="text-[10px] text-accent font-bold">vₓ</div>
                <div className="font-bold text-on-surface">{vx0.toFixed(1)}</div>
              </div>
              <div>
                <div className="text-[10px] text-rose-500 font-bold">vᵧ₀</div>
                <div className="font-bold text-on-surface">{vy0.toFixed(1)}</div>
              </div>
              <div>
                <div className="text-[10px] text-amber-500 font-bold">Target</div>
                <div className="font-bold text-on-surface">{targetX}m</div>
              </div>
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

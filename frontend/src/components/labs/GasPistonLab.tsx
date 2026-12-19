import { useEffect, useRef, useState } from "react";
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

interface Particle {
  x: number; // normalized 0..1 inside chamber width
  y: number; // normalized 0..1 inside chamber height
  vx: number;
  vy: number;
}

const R_ATM = 0.08206; // L·atm / (mol·K)

function tempToColor(T: number): string {
  // Smooth cool cyan (150K) -> amber (375K) -> crimson (600K)
  const u = Math.max(0, Math.min(1, (T - 150) / 450));
  if (u < 0.5) {
    const k = u * 2;
    const r = Math.round(56 + (251 - 56) * k);
    const g = Math.round(189 + (191 - 189) * k);
    const b = Math.round(248 + (36 - 248) * k);
    return `rgb(${r}, ${g}, ${b})`;
  }
  const k = (u - 0.5) * 2;
  const r = Math.round(251 + (244 - 251) * k);
  const g = Math.round(191 + (63 - 191) * k);
  const b = Math.round(36 + (94 - 36) * k);
  return `rgb(${r}, ${g}, ${b})`;
}

function makeParticles(count: number): Particle[] {
  return Array.from({ length: count }, (_, i) => {
    const ang = (i * 2.39996) % (Math.PI * 2);
    return {
      x: 0.1 + ((i * 0.37) % 0.8),
      y: 0.12 + ((i * 0.53) % 0.78),
      vx: Math.cos(ang),
      vy: Math.sin(ang),
    };
  });
}

export function GasPistonLab({
  dark,
  solved,
  onSolveChallenge,
  onAskTutor,
}: LabCommonProps) {
  const [volume, setVolume] = useState(2.5); // L (1.0 .. 5.0)
  const [tempK, setTempK] = useState(300); // K (150 .. 600)
  const [moles, setMoles] = useState(1.0); // mol (0.5 .. 3.0)

  const pressureAtm = (moles * R_ATM * tempK) / volume;
  const pressureKpa = pressureAtm * 101.325;
  const tempC = tempK - 273.15;
  const vRmsRatio = Math.sqrt(tempK / 300);
  const isMissionHit = Math.abs(pressureAtm - 12.0) <= 0.5;

  const solveRef = useRef(onSolveChallenge);
  solveRef.current = onSolveChallenge;

  useEffect(() => {
    if (isMissionHit) {
      solveRef.current();
    }
  }, [isMissionHit]);

  const { canvasRef, sizeRef } = useRetinaCanvas();
  const particlesRef = useRef<Particle[]>(makeParticles(24));
  const paramsRef = useRef({ volume, tempK, moles, pressureAtm, dark });
  paramsRef.current = { volume, tempK, moles, pressureAtm, dark };

  // Keep particle count synced with moles
  useEffect(() => {
    const targetCount = Math.round(moles * 24);
    const cur = particlesRef.current;
    if (targetCount > cur.length) {
      const extras = makeParticles(targetCount - cur.length).map((p, idx) => ({
        ...p,
        x: 0.15 + ((idx * 0.29) % 0.7),
        y: 0.2 + ((idx * 0.43) % 0.65),
      }));
      particlesRef.current = [...cur, ...extras];
    } else if (targetCount < cur.length) {
      particlesRef.current = cur.slice(0, targetCount);
    }
  }, [moles]);

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const p = paramsRef.current;
      const pal = getLabPalette(p.dark);
      const canvas = canvasRef.current;
      const { width, height, dpr } = sizeRef.current;

      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = pal.bg;
          ctx.fillRect(0, 0, width, height);

          const pad = 18;
          const chamberW = Math.floor((width - pad * 3) * 0.48);
          const pvX = pad * 2 + chamberW;
          const pvW = width - pvX - pad;

          // --- 1. PISTON CHAMBER ---
          const chTop = 36;
          const chBottom = height - 28;
          const chMaxH = chBottom - chTop;
          const chX = pad + 8;
          const chW = chamberW - 16;

          const volFrac = p.volume / 5.0; // 0.2..1.0
          const gasH = Math.max(46, chMaxH * volFrac);
          const pistonY = chBottom - gasH;

          // Cylinder walls
          ctx.strokeStyle = p.dark ? "#475569" : "#334155";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(chX, chTop - 8);
          ctx.lineTo(chX, chBottom);
          ctx.lineTo(chX + chW, chBottom);
          ctx.lineTo(chX + chW, chTop - 8);
          ctx.stroke();

          // Thermal glow inside chamber
          const pColor = tempToColor(p.tempK);
          const glowGrad = ctx.createLinearGradient(0, pistonY, 0, chBottom);
          glowGrad.addColorStop(0, `${pColor.replace("rgb", "rgba").replace(")", ", 0.08)")}`);
          glowGrad.addColorStop(1, `${pColor.replace("rgb", "rgba").replace(")", ", 0.16)")}`);
          ctx.fillStyle = glowGrad;
          ctx.fillRect(chX + 2, pistonY, chW - 4, gasH - 2);

          // Move & draw bouncing gas particles
          const speed = 0.55 * Math.sqrt(p.tempK / 300);
          for (const pt of particlesRef.current) {
            pt.x += pt.vx * speed * dt;
            pt.y += pt.vy * speed * dt * (1 / Math.max(0.25, volFrac));
            if (pt.x < 0.04) {
              pt.x = 0.04;
              pt.vx = Math.abs(pt.vx);
            } else if (pt.x > 0.96) {
              pt.x = 0.96;
              pt.vx = -Math.abs(pt.vx);
            }
            if (pt.y < 0.06) {
              pt.y = 0.06;
              pt.vy = Math.abs(pt.vy);
            } else if (pt.y > 0.94) {
              pt.y = 0.94;
              pt.vy = -Math.abs(pt.vy);
            }
            const px = chX + 4 + pt.x * (chW - 8);
            const py = pistonY + 4 + pt.y * (gasH - 8);
            ctx.fillStyle = pColor;
            ctx.beginPath();
            ctx.arc(px, py, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }

          // Heavy metallic piston lid
          const lidGrad = ctx.createLinearGradient(chX, pistonY - 14, chX, pistonY);
          lidGrad.addColorStop(0, p.dark ? "#64748B" : "#94A3B8");
          lidGrad.addColorStop(1, p.dark ? "#334155" : "#475569");
          ctx.fillStyle = lidGrad;
          ctx.beginPath();
          ctx.roundRect(chX + 2, pistonY - 14, chW - 4, 14, 4);
          ctx.fill();
          // Rod
          ctx.fillStyle = p.dark ? "#475569" : "#64748B";
          ctx.fillRect(chX + chW / 2 - 5, 10, 10, Math.max(4, pistonY - 24));

          ctx.fillStyle = pal.muted;
          ctx.font = "700 10px 'Spline Sans Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(`V = ${p.volume.toFixed(1)} L`, chX + chW / 2, chBottom + 16);

          // --- 2. P-V INDICATOR DIAGRAM ---
          ctx.save();
          ctx.fillStyle = pal.bgSubtle;
          ctx.strokeStyle = pal.border;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(pvX, pad, pvW, height - pad * 2, 12);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = pal.muted;
          ctx.font = "700 10px 'Spline Sans Mono', monospace";
          ctx.textAlign = "left";
          ctx.fillText("P–V ISOTHERM", pvX + 12, pad + 18);

          const gx = pvX + 38;
          const gy = pad + 32;
          const gw = pvW - 54;
          const gh = height - pad * 2 - 64;

          const pMax = 40;
          const toVX = (v: number) => gx + ((v - 0.8) / (5.2 - 0.8)) * gw;
          const toPY = (pr: number) => gy + gh - (Math.min(pMax, pr) / pMax) * gh;

          // Target P = 12 atm dashed line
          const targetY = toPY(12);
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = pal.emerald;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(gx, targetY);
          ctx.lineTo(gx + gw, targetY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = pal.emerald;
          ctx.font = "600 9px 'Spline Sans Mono', monospace";
          ctx.textAlign = "right";
          ctx.fillText("12 atm", gx + gw, targetY - 4);

          // Axes
          ctx.strokeStyle = pal.axis;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx, gy + gh);
          ctx.lineTo(gx + gw, gy + gh);
          ctx.stroke();

          // Isothermal curve P = nRT / V
          ctx.beginPath();
          for (let i = 0; i <= 80; i++) {
            const vv = 1.0 + (i / 80) * 4.0;
            const pp = (p.moles * R_ATM * p.tempK) / vv;
            const sx = toVX(vv);
            const sy = toPY(pp);
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.strokeStyle = pColor;
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Live state dot
          const dx = toVX(p.volume);
          const dy = toPY(p.pressureAtm);
          ctx.fillStyle = Math.abs(p.pressureAtm - 12) <= 0.5 ? pal.emerald : pColor;
          ctx.shadowColor = pColor;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(dx, dy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.arc(dx, dy, 2.3, 0, Math.PI * 2);
          ctx.fill();

          // Axis labels
          ctx.fillStyle = pal.muted;
          ctx.font = "600 9px 'Spline Sans Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText("Volume (L)", gx + gw / 2, gy + gh + 20);
          ctx.textAlign = "right";
          ctx.fillText("40", gx - 6, gy + 4);
          ctx.fillText("0", gx - 6, gy + gh + 3);
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [canvasRef, sizeRef]);

  const askPrompt = `In the Ideal Gas Law (PV = nRT) lab with V = ${volume.toFixed(1)} L, T = ${tempK} K (${tempC.toFixed(0)} °C), and n = ${moles.toFixed(1)} mol, the pressure is P = ${pressureAtm.toFixed(2)} atm (${pressureKpa.toFixed(0)} kPa). Explain how molecular collisions create pressure and how changing T, V, or n moves the state on the P-V isotherm.`;

  return (
    <LabStageFrame
      viewport={
        <>
          <ChallengeBanner
            mission="Compress or heat the gas to hit Pressure P = 12.0 ± 0.5 atm"
            solved={solved}
            hintChip={
              isMissionHit ? "TARGET HIT!" : `P = ${pressureAtm.toFixed(1)} atm`
            }
          />
          <div className="relative h-[340px] sm:h-[390px] w-full rounded-2xl border border-outline-variant overflow-hidden bg-surface shadow-sm">
            <canvas ref={canvasRef} className="w-full h-full block" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <TelemetryTile
              label="Pressure P"
              value={pressureAtm.toFixed(2)}
              sub="atm"
              tone={isMissionHit ? "emerald" : "indigo"}
            />
            <TelemetryTile
              label="Metric kPa"
              value={pressureKpa.toFixed(0)}
              sub="kPa"
              tone="teal"
            />
            <TelemetryTile
              label="Temperature"
              value={`${tempK} K`}
              sub={`${tempC.toFixed(0)}°C`}
              tone="amber"
            />
            <TelemetryTile
              label="Speed v_rms"
              value={`${vRmsRatio.toFixed(2)}×`}
              sub="rel 300K"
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
                Gas Chamber
              </span>
              <span className="font-mono-math text-[11px] font-semibold text-primary">
                PV = nRT
              </span>
            </div>

            <SliderControl
              label="Volume V"
              value={volume}
              min={1.0}
              max={5.0}
              step={0.1}
              displayValue={`${volume.toFixed(1)} L`}
              accentClass="text-accent"
              onChange={setVolume}
            />
            <SliderControl
              label="Temperature T"
              value={tempK}
              min={150}
              max={600}
              step={5}
              unit="K"
              colorDot={tempToColor(tempK)}
              accentClass="text-amber-500"
              onChange={setTempK}
            />
            <SliderControl
              label="Moles n"
              value={moles}
              min={0.5}
              max={3.0}
              step={0.1}
              displayValue={`${moles.toFixed(1)} mol`}
              onChange={setMoles}
            />

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant block">
                Presets
              </span>
              <PresetPills
                presets={[
                  {
                    label: "Isothermal Compress",
                    onClick: () => {
                      setTempK(300);
                      setMoles(1.0);
                      setVolume(1.5);
                    },
                  },
                  {
                    label: "Isochoric Heating",
                    onClick: () => {
                      setVolume(2.5);
                      setMoles(1.0);
                      setTempK(580);
                    },
                  },
                  {
                    label: "Cryo Cool-Down",
                    onClick: () => {
                      setVolume(3.2);
                      setMoles(1.0);
                      setTempK(160);
                    },
                  },
                ]}
              />
            </div>

            <div className="rounded-xl bg-surface-container-low border border-outline-variant p-3 flex items-center justify-between font-mono-math text-[11px]">
              <span className="text-on-surface-variant">Particles</span>
              <span className="font-bold text-on-surface">
                {Math.round(moles * 24)} molecules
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

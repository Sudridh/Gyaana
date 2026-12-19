import { useEffect, useRef, useState } from "react";
import { Pause, Play, Zap } from "lucide-react";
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

export function LcrResonanceLab({
  dark,
  solved,
  onSolveChallenge,
  onAskTutor,
}: LabCommonProps) {
  const [freq, setFreq] = useState(50); // Hz
  const [inductanceMh, setInductanceMh] = useState(120); // mH
  const [capacitanceUf, setCapacitanceUf] = useState(40); // µF
  const [resistance, setResistance] = useState(25); // Ω
  const [playing, setPlaying] = useState(true);

  const solveRef = useRef(onSolveChallenge);
  solveRef.current = onSolveChallenge;

  const L = inductanceMh / 1000;
  const C = capacitanceUf / 1e6;
  const omega = 2 * Math.PI * freq;
  const xl = omega * L;
  const xc = 1 / (omega * C);
  const diff = xl - xc;
  const impedance = Math.sqrt(resistance * resistance + diff * diff);
  const phiRad = Math.atan2(diff, resistance);
  const phiDeg = (phiRad * 180) / Math.PI;
  const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
  const vRms = 100;
  const iRms = vRms / impedance;
  const isResonant = Math.abs(phiDeg) <= 2.0;

  useEffect(() => {
    if (isResonant) {
      solveRef.current();
    }
  }, [isResonant]);

  const { canvasRef, sizeRef } = useRetinaCanvas();
  const phaseRef = useRef(0);

  const paramsRef = useRef({
    freq,
    xl,
    xc,
    impedance,
    resistance,
    phiRad,
    phiDeg,
    f0,
    L,
    C,
    iRms,
    vRms,
    isResonant,
    playing,
    dark,
  });
  paramsRef.current = {
    freq,
    xl,
    xc,
    impedance,
    resistance,
    phiRad,
    phiDeg,
    f0,
    L,
    C,
    iRms,
    vRms,
    isResonant,
    playing,
    dark,
  };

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

      if (p.playing) {
        phaseRef.current += dt * (1.2 + p.freq / 45);
      }

      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = pal.bg;
          ctx.fillRect(0, 0, width, height);

          // Layout: Top Dual-Trace Oscilloscope, Bottom Left Phasor, Bottom Right Resonance Curve
          const pad = 16;
          const scopeH = Math.floor(height * 0.50);
          const bottomY = scopeH + 22;
          const bottomH = height - bottomY - pad;
          const phasorW = Math.floor((width - pad * 3) * 0.44);
          const curveX = pad * 2 + phasorW;
          const curveW = width - curveX - pad;

          // --- 1. OSCILLOSCOPE ---
          ctx.save();
          ctx.fillStyle = pal.bgSubtle;
          ctx.strokeStyle = p.isResonant ? pal.emerald : pal.border;
          ctx.lineWidth = p.isResonant ? 1.8 : 1;
          ctx.beginPath();
          ctx.roundRect(pad, pad, width - pad * 2, scopeH - pad + 4, 12);
          ctx.fill();
          ctx.stroke();

          const scX = pad + 10;
          const scW = width - pad * 2 - 20;
          const scMidY = pad + (scopeH - pad + 4) / 2;
          const scAmp = (scopeH - pad) * 0.34;

          // Grid lines inside scope
          ctx.strokeStyle = pal.grid;
          ctx.lineWidth = 1;
          for (let i = 1; i < 6; i++) {
            const gx = scX + (scW * i) / 6;
            ctx.beginPath();
            ctx.moveTo(gx, pad + 8);
            ctx.lineTo(gx, scopeH - 4);
            ctx.stroke();
          }
          ctx.strokeStyle = pal.axis;
          ctx.beginPath();
          ctx.moveTo(scX, scMidY);
          ctx.lineTo(scX + scW, scMidY);
          ctx.stroke();

          // Voltage V(t) wave (indigo)
          const cycles = 1.8 + p.freq / 75;
          ctx.strokeStyle = pal.indigo;
          ctx.lineWidth = 2.4;
          ctx.shadowColor = pal.indigo;
          ctx.shadowBlur = p.dark ? 8 : 0;
          ctx.beginPath();
          for (let i = 0; i <= 160; i++) {
            const u = i / 160;
            const y = scMidY - Math.sin(u * cycles * Math.PI * 2 - phaseRef.current) * scAmp;
            const x = scX + u * scW;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();

          // Current I(t) wave (teal or emerald when resonant), scaled by I/Imax
          const iRatio = Math.max(0.2, Math.min(1, p.resistance / p.impedance));
          const iColor = p.isResonant ? pal.emerald : pal.teal;
          ctx.strokeStyle = iColor;
          ctx.lineWidth = 2.4;
          ctx.shadowColor = iColor;
          ctx.shadowBlur = p.dark ? 8 : 0;
          ctx.beginPath();
          for (let i = 0; i <= 160; i++) {
            const u = i / 160;
            const y =
              scMidY -
              Math.sin(u * cycles * Math.PI * 2 - phaseRef.current - p.phiRad) *
                scAmp *
                (0.28 + 0.68 * iRatio);
            const x = scX + u * scW;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Labels
          ctx.font = "700 10px 'Spline Sans Mono', monospace";
          ctx.textAlign = "left";
          ctx.fillStyle = pal.indigo;
          ctx.fillText("V(t)", scX + 4, pad + 20);
          ctx.fillStyle = iColor;
          ctx.fillText("I(t)", scX + 40, pad + 20);
          ctx.textAlign = "right";
          ctx.fillStyle = p.isResonant ? pal.emerald : pal.muted;
          ctx.fillText(
            p.isResonant
              ? "IN PHASE · φ ≈ 0°"
              : p.phiDeg > 0
                ? `INDUCTIVE · I lags V by ${p.phiDeg.toFixed(1)}°`
                : `CAPACITIVE · I leads V by ${Math.abs(p.phiDeg).toFixed(1)}°`,
            scX + scW - 4,
            pad + 20,
          );
          ctx.restore();

          // --- 2. ROTATING PHASOR DIAGRAM ---
          ctx.save();
          ctx.fillStyle = pal.bgSubtle;
          ctx.strokeStyle = pal.border;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(pad, bottomY, phasorW, bottomH, 12);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = pal.muted;
          ctx.font = "700 10px 'Spline Sans Mono', monospace";
          ctx.textAlign = "left";
          ctx.fillText("PHASOR", pad + 10, bottomY + 16);

          const cx = pad + phasorW / 2;
          const cy = bottomY + bottomH / 2 + 6;
          const maxR = Math.max(24, Math.min(phasorW, bottomH) * 0.34);

          ctx.strokeStyle = pal.gridMajor;
          ctx.beginPath();
          ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
          ctx.stroke();

          const norm = Math.max(p.resistance, p.xl, p.xc, p.impedance, 1);
          const vrLen = (p.resistance / norm) * maxR;
          const vlLen = (p.xl / norm) * maxR;
          const vcLen = (p.xc / norm) * maxR;
          const vLen = (p.impedance / norm) * maxR;

          const drawVec = (
            angle: number,
            len: number,
            color: string,
            label: string,
          ) => {
            const x2 = cx + Math.cos(angle) * len;
            const y2 = cy - Math.sin(angle) * len;
            ctx.strokeStyle = color;
            ctx.fillStyle = color;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(x2, y2, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = "700 9px 'Spline Sans Mono', monospace";
            ctx.textAlign = "center";
            ctx.fillText(
              label,
              cx + Math.cos(angle) * (len + 12),
              cy - Math.sin(angle) * (len + 12) + 3,
            );
          };

          const base = phaseRef.current * 0.7;
          drawVec(base, vrLen, pal.teal, "VR");
          drawVec(base + Math.PI / 2, vlLen, pal.amber, "VL");
          drawVec(base - Math.PI / 2, vcLen, pal.rose, "VC");
          drawVec(base + p.phiRad, vLen, p.isResonant ? pal.emerald : pal.indigo, "V");
          ctx.restore();

          // --- 3. RESONANCE CURVE (I vs f) ---
          ctx.save();
          ctx.fillStyle = pal.bgSubtle;
          ctx.strokeStyle = pal.border;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(curveX, bottomY, curveW, bottomH, 12);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = pal.muted;
          ctx.font = "700 10px 'Spline Sans Mono', monospace";
          ctx.textAlign = "left";
          ctx.fillText("RESONANCE I(f)", curveX + 10, bottomY + 16);

          const gx = curveX + 14;
          const gy = bottomY + 26;
          const gw = curveW - 28;
          const gh = bottomH - 46;
          const fMin = 10;
          const fMax = 150;
          const iMax = p.vRms / p.resistance;

          const toFX = (f: number) => gx + ((f - fMin) / (fMax - fMin)) * gw;
          const toIY = (i: number) => gy + gh - (i / Math.max(0.01, iMax)) * gh;

          // Axis
          ctx.strokeStyle = pal.axis;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(gx, gy + gh);
          ctx.lineTo(gx + gw, gy + gh);
          ctx.stroke();

          // f0 dashed marker
          if (p.f0 >= fMin && p.f0 <= fMax) {
            const f0x = toFX(p.f0);
            ctx.setLineDash([4, 3]);
            ctx.strokeStyle = pal.emerald;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(f0x, gy);
            ctx.lineTo(f0x, gy + gh);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = pal.emerald;
            ctx.font = "700 9px 'Spline Sans Mono', monospace";
            ctx.textAlign = "center";
            ctx.fillText(`f₀=${p.f0.toFixed(0)}`, f0x, gy + gh + 13);
          }

          // Curve fill + stroke
          ctx.beginPath();
          for (let i = 0; i <= 100; i++) {
            const ff = fMin + (i / 100) * (fMax - fMin);
            const w = 2 * Math.PI * ff;
            const z = Math.sqrt(
              p.resistance * p.resistance + Math.pow(w * p.L - 1 / (w * p.C), 2),
            );
            const cur = p.vRms / z;
            const px = toFX(ff);
            const py = toIY(cur);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.strokeStyle = pal.indigo;
          ctx.lineWidth = 2.2;
          ctx.stroke();

          // Live dot at current f
          const dotX = toFX(p.freq);
          const dotY = toIY(p.iRms);
          ctx.fillStyle = p.isResonant ? pal.emerald : pal.teal;
          ctx.shadowColor = p.isResonant ? pal.emerald : pal.teal;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(dotX, dotY, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.arc(dotX, dotY, 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = pal.muted;
          ctx.font = "500 9px 'Spline Sans Mono', monospace";
          ctx.textAlign = "left";
          ctx.fillText("10", gx, gy + gh + 13);
          ctx.textAlign = "right";
          ctx.fillText("150 Hz", gx + gw, gy + gh + 13);
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [canvasRef, sizeRef]);

  const askPrompt = `In the Series LCR Resonance lab with f = ${freq} Hz, L = ${inductanceMh} mH, C = ${capacitanceUf} µF, and R = ${resistance} Ω, I see XL = ${xl.toFixed(1)} Ω, XC = ${xc.toFixed(1)} Ω, impedance Z = ${impedance.toFixed(1)} Ω, and phase angle φ = ${phiDeg.toFixed(1)}° (f₀ = ${f0.toFixed(1)} Hz). Explain why the current leads/lags and how to reach resonance.`;

  return (
    <LabStageFrame
      viewport={
        <>
          <ChallengeBanner
            mission="Tune frequency f to hit Resonance (|φ| ≤ 2°)"
            solved={solved}
            hintChip={
              isResonant ? "LOCKED!" : `f₀ = ${f0.toFixed(1)} Hz`
            }
          />
          <div className="relative h-[360px] sm:h-[400px] w-full rounded-2xl border border-outline-variant overflow-hidden bg-surface shadow-sm">
            <canvas ref={canvasRef} className="w-full h-full block" />
            <div className="absolute top-6 right-7 flex items-center gap-2">
              {isResonant ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-300 backdrop-blur">
                  <Zap className="w-3 h-3" />
                  RESONANCE LOCKED · XL = XC
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => setPlaying((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-surface/85 backdrop-blur border border-outline-variant px-2.5 py-0.5 text-[10px] font-bold text-on-surface cursor-pointer"
              >
                {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {playing ? "Freeze" : "Run"}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <TelemetryTile label="XL = ωL" value={xl.toFixed(1)} sub="Ω" tone="amber" />
            <TelemetryTile label="XC = 1/ωC" value={xc.toFixed(1)} sub="Ω" tone="rose" />
            <TelemetryTile label="Impedance Z" value={impedance.toFixed(1)} sub="Ω" tone="indigo" />
            <TelemetryTile
              label="Phase φ"
              value={`${phiDeg > 0 ? "+" : ""}${phiDeg.toFixed(1)}°`}
              tone={isResonant ? "emerald" : "teal"}
            />
            <TelemetryTile
              label="Resonant f₀"
              value={f0.toFixed(1)}
              sub="Hz"
              tone={isResonant ? "emerald" : "neutral"}
            />
          </div>
        </>
      }
      controls={
        <div className="rounded-2xl border border-outline-variant bg-surface p-4 flex flex-col justify-between gap-4 h-full">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                LCR Parameters
              </span>
              <span className="font-mono-math text-[11px] font-semibold text-primary">
                f₀ = 1/(2π√LC)
              </span>
            </div>

            <SliderControl
              label="AC Frequency f"
              value={freq}
              min={10}
              max={150}
              step={0.5}
              unit="Hz"
              accentClass={isResonant ? "text-emerald-500" : "text-primary"}
              onChange={setFreq}
            />
            <SliderControl
              label="Inductance L"
              value={inductanceMh}
              min={20}
              max={300}
              step={5}
              unit="mH"
              accentClass="text-amber-500"
              onChange={setInductanceMh}
            />
            <SliderControl
              label="Capacitance C"
              value={capacitanceUf}
              min={5}
              max={150}
              step={1}
              unit="µF"
              accentClass="text-rose-500"
              onChange={setCapacitanceUf}
            />
            <SliderControl
              label="Resistance R"
              value={resistance}
              min={5}
              max={100}
              step={1}
              unit="Ω"
              accentClass="text-accent"
              onChange={setResistance}
            />

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant block">
                Presets
              </span>
              <PresetPills
                presets={[
                  {
                    label: "Sharp Peak",
                    onClick: () => {
                      setInductanceMh(120);
                      setCapacitanceUf(40);
                      setResistance(12);
                      setFreq(42);
                    },
                  },
                  {
                    label: "Auto-Tune f₀",
                    onClick: () => setFreq(Number(Math.min(150, Math.max(10, f0)).toFixed(1))),
                  },
                  {
                    label: "Inductive Lag",
                    onClick: () => {
                      setInductanceMh(180);
                      setCapacitanceUf(30);
                      setResistance(30);
                      setFreq(115);
                    },
                  },
                ]}
              />
            </div>

            <div className="rounded-xl bg-surface-container-low border border-outline-variant p-3 flex items-center justify-between text-xs font-mono-math">
              <span className="text-on-surface-variant">RMS Current I</span>
              <span className="font-bold text-accent">{iRms.toFixed(2)} A</span>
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

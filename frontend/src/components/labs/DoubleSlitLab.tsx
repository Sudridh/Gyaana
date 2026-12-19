import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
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

function wavelengthToRgb(nm: number): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm >= 380 && nm < 440) {
    r = -(nm - 440) / 60;
    b = 1;
  } else if (nm >= 440 && nm < 490) {
    g = (nm - 440) / 50;
    b = 1;
  } else if (nm >= 490 && nm < 510) {
    g = 1;
    b = -(nm - 510) / 20;
  } else if (nm >= 510 && nm < 580) {
    r = (nm - 510) / 70;
    g = 1;
  } else if (nm >= 580 && nm < 645) {
    r = 1;
    g = -(nm - 645) / 65;
  } else if (nm >= 645 && nm <= 750) {
    r = 1;
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

function spectralName(nm: number): string {
  if (nm < 450) return "Violet";
  if (nm < 495) return "Blue";
  if (nm < 520) return "Cyan";
  if (nm < 565) return "Green";
  if (nm < 595) return "Yellow";
  if (nm < 625) return "Orange";
  return "Red";
}

export function DoubleSlitLab({
  dark,
  solved,
  onSolveChallenge,
  onAskTutor,
}: LabCommonProps) {
  const [lambdaNm, setLambdaNm] = useState(540); // nm
  const [slitMm, setSlitMm] = useState(0.5); // mm
  const [screenM, setScreenM] = useState(1.2); // m
  const [playing, setPlaying] = useState(true);

  const solveRef = useRef(onSolveChallenge);
  solveRef.current = onSolveChallenge;

  // Fringe width β = λD / d in millimeters
  const betaMm = ((lambdaNm * 1e-9) * screenM) / (slitMm * 1e-3) * 1000;
  const isMissionHit = Math.abs(betaMm - 1.5) <= 0.08;
  const [cr, cg, cb] = wavelengthToRgb(lambdaNm);
  const rgbStr = `rgb(${cr}, ${cg}, ${cb})`;

  useEffect(() => {
    if (isMissionHit) {
      solveRef.current();
    }
  }, [isMissionHit]);

  const { canvasRef, sizeRef } = useRetinaCanvas();
  const phaseRef = useRef(0);
  const paramsRef = useRef({
    lambdaNm,
    slitMm,
    screenM,
    betaMm,
    cr,
    cg,
    cb,
    playing,
    dark,
  });
  paramsRef.current = {
    lambdaNm,
    slitMm,
    screenM,
    betaMm,
    cr,
    cg,
    cb,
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
        phaseRef.current += dt * 4.4;
      }

      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = p.dark ? "#070B14" : "#0F172A";
          ctx.fillRect(0, 0, width, height);

          const barrierX = Math.floor(width * 0.14);
          const screenX = Math.floor(width * 0.72);
          const graphX = screenX + 26;
          const graphW = width - graphX - 18;
          const midY = height / 2;

          // Slit spacing scaled visually
          const slitGapPx = 18 + ((p.slitMm - 0.2) / 1.0) * 58;
          const s1Y = midY - slitGapPx / 2;
          const s2Y = midY + slitGapPx / 2;
          const waveLenPx = 14 + ((p.lambdaNm - 400) / 300) * 14;
          const k = (Math.PI * 2) / waveLenPx;

          // Incoming plane waves left of barrier
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, barrierX, height);
          ctx.clip();
          for (let x = ((phaseRef.current * waveLenPx) / (Math.PI * 2)) % waveLenPx; x < barrierX; x += waveLenPx) {
            ctx.strokeStyle = `rgba(${p.cr}, ${p.cg}, ${p.cb}, 0.55)`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
          }
          ctx.restore();

          // 2D coherent wave field rendered at crisp sub-grid for 60fps
          const fieldW = screenX - barrierX;
          const cell = 5;
          for (let x = 0; x < fieldW; x += cell) {
            const wx = barrierX + x;
            for (let y = 0; y < height; y += cell) {
              const r1 = Math.hypot(x, y - s1Y);
              const r2 = Math.hypot(x, y - s2Y);
              const w1 = Math.sin(k * r1 - phaseRef.current);
              const w2 = Math.sin(k * r2 - phaseRef.current);
              const amp = (w1 + w2) * 0.5; // -1..1
              const env = Math.max(0.18, 1 - (x / fieldW) * 0.35);
              const intensity = Math.max(0, amp * amp) * env;
              if (intensity > 0.08) {
                ctx.fillStyle = `rgba(${p.cr}, ${p.cg}, ${p.cb}, ${(intensity * 0.72).toFixed(2)})`;
                ctx.fillRect(wx, y, cell, cell);
              }
            }
          }

          // Double-slit opaque barrier
          ctx.fillStyle = "#1E293B";
          ctx.fillRect(barrierX - 4, 0, 8, s1Y - 5);
          ctx.fillRect(barrierX - 4, s1Y + 5, 8, s2Y - s1Y - 10);
          ctx.fillRect(barrierX - 4, s2Y + 5, 8, height - s2Y - 5);

          // Glowing slits S1 & S2
          ctx.fillStyle = `rgb(${p.cr}, ${p.cg}, ${p.cb})`;
          ctx.fillRect(barrierX - 2, s1Y - 4, 4, 8);
          ctx.fillRect(barrierX - 2, s2Y - 4, 4, 8);

          ctx.fillStyle = "#E2E8F0";
          ctx.font = "700 10px 'Spline Sans Mono', monospace";
          ctx.textAlign = "right";
          ctx.fillText("S₁", barrierX - 10, s1Y + 4);
          ctx.fillText("S₂", barrierX - 10, s2Y + 4);

          // Projection screen fringe band
          const screenPxPerMm = 32; // visual scale so β=1.5mm -> 48px
          const fringeStripW = 16;
          for (let y = 0; y < height; y += 2) {
            const yMm = (y - midY) / screenPxPerMm;
            const phase = (Math.PI * yMm) / Math.max(0.15, p.betaMm);
            const I = Math.cos(phase) ** 2;
            ctx.fillStyle = `rgba(${p.cr}, ${p.cg}, ${p.cb}, ${I.toFixed(3)})`;
            ctx.fillRect(screenX, y, fringeStripW, 2);
          }
          ctx.strokeStyle = "rgba(255,255,255,0.22)";
          ctx.lineWidth = 1;
          ctx.strokeRect(screenX, 0, fringeStripW, height);

          // Intensity curve I ∝ cos²(πdy/λD)
          if (graphW > 30) {
            ctx.strokeStyle = "rgba(148,163,184,0.2)";
            ctx.beginPath();
            ctx.moveTo(graphX, 0);
            ctx.lineTo(graphX, height);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(graphX, 0);
            for (let y = 0; y <= height; y += 2) {
              const yMm = (y - midY) / screenPxPerMm;
              const I = Math.cos((Math.PI * yMm) / Math.max(0.15, p.betaMm)) ** 2;
              ctx.lineTo(graphX + I * (graphW - 8), y);
            }
            ctx.strokeStyle = `rgb(${p.cr}, ${p.cg}, ${p.cb})`;
            ctx.lineWidth = 2.2;
            ctx.stroke();

            // Fringe width β caliper between central max (0) and 1st max (β)
            const y0 = midY;
            const y1 = Math.min(height - 16, midY + p.betaMm * screenPxPerMm);
            if (y1 - y0 > 14) {
              const calX = graphX + graphW - 14;
              ctx.strokeStyle = pal.emerald;
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(calX, y0);
              ctx.lineTo(calX, y1);
              ctx.moveTo(calX - 5, y0);
              ctx.lineTo(calX + 5, y0);
              ctx.moveTo(calX - 5, y1);
              ctx.lineTo(calX + 5, y1);
              ctx.stroke();

              ctx.fillStyle = pal.emerald;
              ctx.font = "700 10px 'Spline Sans Mono', monospace";
              ctx.textAlign = "right";
              ctx.fillText(`β=${p.betaMm.toFixed(2)}mm`, calX - 6, (y0 + y1) / 2 + 3);
            }

            ctx.fillStyle = "#CBD5E1";
            ctx.font = "700 10px 'Spline Sans Mono', monospace";
            ctx.textAlign = "left";
            ctx.fillText("I(y)", graphX + 4, 16);
          }

          // Top label
          ctx.fillStyle = "#CBD5E1";
          ctx.font = "600 10px 'Spline Sans Mono', monospace";
          ctx.textAlign = "left";
          ctx.fillText(`λ = ${p.lambdaNm} nm · D = ${p.screenM.toFixed(2)} m`, barrierX + 14, 18);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [canvasRef, sizeRef]);

  const askPrompt = `In Young's Double Slit lab with λ = ${lambdaNm} nm (${spectralName(lambdaNm)}), slit separation d = ${slitMm.toFixed(2)} mm, and screen distance D = ${screenM.toFixed(2)} m, the fringe width is β = ${betaMm.toFixed(2)} mm. Explain the path-difference condition for bright/dark fringes and how each variable changes β.`;

  return (
    <LabStageFrame
      viewport={
        <>
          <ChallengeBanner
            mission="Tune λ, d, and D to hit Fringe Width β = 1.50 ± 0.08 mm"
            solved={solved}
            hintChip={isMissionHit ? "HIT!" : `β = ${betaMm.toFixed(2)} mm`}
          />
          <div className="relative h-[340px] sm:h-[390px] w-full rounded-2xl border border-outline-variant overflow-hidden bg-surface shadow-sm">
            <canvas ref={canvasRef} className="w-full h-full block" />
            <div className="absolute bottom-2.5 left-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-slate-900/80 border border-white/15 px-2.5 py-1 text-[10px] font-bold text-slate-100 backdrop-blur cursor-pointer"
              >
                {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {playing ? "Freeze" : "Wave"}
              </button>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/80 border border-white/15 px-2.5 py-1 text-[10px] font-mono-math font-bold text-slate-100 backdrop-blur">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: rgbStr }}
                />
                {spectralName(lambdaNm)}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <TelemetryTile
              label="Wavelength λ"
              value={`${lambdaNm}`}
              sub="nm"
              tone="indigo"
            />
            <TelemetryTile
              label="Fringe Width β"
              value={betaMm.toFixed(2)}
              sub="mm"
              tone={isMissionHit ? "emerald" : "teal"}
            />
            <TelemetryTile
              label="Constructive Δx"
              value="nλ"
              sub="bright"
              tone="amber"
            />
            <TelemetryTile
              label="Spectrum"
              value={spectralName(lambdaNm)}
              tone="neutral"
            />
          </div>
        </>
      }
      controls={
        <div className="rounded-2xl border border-outline-variant bg-surface p-4 flex flex-col justify-between gap-4 h-full">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Optics Controls
              </span>
              <span className="font-mono-math text-[11px] font-semibold text-primary">
                β = λD / d
              </span>
            </div>

            <SliderControl
              label="Wavelength λ"
              value={lambdaNm}
              min={400}
              max={700}
              step={5}
              unit="nm"
              colorDot={rgbStr}
              onChange={setLambdaNm}
            />
            <SliderControl
              label="Slit Gap d"
              value={slitMm}
              min={0.2}
              max={1.2}
              step={0.02}
              displayValue={`${slitMm.toFixed(2)} mm`}
              accentClass="text-accent"
              onChange={setSlitMm}
            />
            <SliderControl
              label="Screen Dist D"
              value={screenM}
              min={0.5}
              max={2.5}
              step={0.05}
              displayValue={`${screenM.toFixed(2)} m`}
              accentClass="text-amber-500"
              onChange={setScreenM}
            />

            {/* Visible spectrum reference bar */}
            <div className="space-y-1">
              <div
                className="h-2 w-full rounded-full"
                style={{
                  background:
                    "linear-gradient(90deg, #7c3aed 0%, #2563eb 22%, #06b6d4 40%, #22c55e 56%, #eab308 72%, #f97316 86%, #ef4444 100%)",
                }}
              />
              <div className="flex justify-between font-mono-math text-[9px] text-on-surface-variant">
                <span>400 nm</span>
                <span>550 nm</span>
                <span>700 nm</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant block">
                Presets
              </span>
              <PresetPills
                presets={[
                  {
                    label: "Red Laser",
                    onClick: () => {
                      setLambdaNm(650);
                      setSlitMm(0.45);
                      setScreenM(1.4);
                    },
                  },
                  {
                    label: "Violet Narrow",
                    onClick: () => {
                      setLambdaNm(420);
                      setSlitMm(0.8);
                      setScreenM(1.0);
                    },
                  },
                  {
                    label: "β = 1.50 mm",
                    onClick: () => {
                      setLambdaNm(600);
                      setSlitMm(0.6);
                      setScreenM(1.5);
                    },
                  },
                ]}
              />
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

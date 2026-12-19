import { useMemo, useState } from "react";
import { BookOpenText, Check, Copy, MessageSquareText, Search, X } from "lucide-react";
import { useToast } from "../context/ToastContext";
import { InlineMathText } from "./FormattedContent";

interface FormulaEntry {
  title: string;
  latex: string;
  units?: string;
  note: string;
}

interface FormulaGroup {
  chapter: string;
  items: FormulaEntry[];
}

const FORMULA_DATA: Record<"physics" | "math", FormulaGroup[]> = {
  physics: [
    {
      chapter: "Kinematics",
      items: [
        {
          title: "Velocity–time relation",
          latex: "$v = u + at$",
          units: "m/s",
          note: "Constant acceleration motion in a straight line.",
        },
        {
          title: "Displacement–time relation",
          latex: "$s = ut + \\frac{1}{2}at^2$",
          units: "m",
          note: "Keep positive direction sign consistent.",
        },
        {
          title: "Velocity–displacement relation",
          latex: "$v^2 = u^2 + 2as$",
          units: "(m/s)²",
          note: "Useful when time t is not given.",
        },
      ],
    },
    {
      chapter: "Newton's Laws of Motion",
      items: [
        {
          title: "Linear momentum",
          latex: "$p = m \\cdot v$",
          units: "kg·m/s",
          note: "Vector quantity in the direction of velocity.",
        },
        {
          title: "Newton's Second Law (general)",
          latex: "$F_{\\text{net}} = \\frac{dp}{dt}$",
          units: "N",
          note: "Applies even when mass varies.",
        },
        {
          title: "Newton's Second Law (constant mass)",
          latex: "$F_{\\text{net}} = m \\cdot a$",
          units: "N (kg·m/s²)",
          note: "Always convert g → kg before substituting.",
        },
      ],
    },
    {
      chapter: "Work, Energy & Power",
      items: [
        {
          title: "Work done by constant force",
          latex: "$W = F \\cdot s \\cos\\theta$",
          units: "J (N·m)",
          note: "Zero when force is perpendicular to displacement (θ = 90°).",
        },
        {
          title: "Kinetic energy",
          latex: "$KE = \\frac{1}{2}mv^2$",
          units: "J",
          note: "Work-energy theorem: W_net = ΔKE.",
        },
        {
          title: "Gravitational potential energy",
          latex: "$PE = mgh$",
          units: "J",
          note: "Near Earth's surface (g ≈ 9.8 m/s²).",
        },
        {
          title: "Power",
          latex: "$P = \\frac{W}{t} = F \\cdot v$",
          units: "W (J/s)",
          note: "Rate of doing work or energy transfer.",
        },
      ],
    },
    {
      chapter: "Gravitation",
      items: [
        {
          title: "Universal gravitation",
          latex: "$F = G\\frac{m_1 m_2}{r^2}$",
          units: "N",
          note: "G = 6.674 × 10⁻¹¹ N·m²/kg².",
        },
        {
          title: "Gravity with altitude",
          latex: "$g_h = g\\left(1 - \\frac{2h}{R}\\right)$",
          units: "m/s²",
          note: "Valid for h ≪ R (e.g., high-altitude regions like Sagarmatha).",
        },
      ],
    },
  ],
  math: [
    {
      chapter: "Algebra",
      items: [
        {
          title: "Quadratic formula",
          latex: "$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$",
          note: "Solutions to ax² + bx + c = 0 (a ≠ 0).",
        },
        {
          title: "Discriminant",
          latex: "$D = b^2 - 4ac$",
          note: "D > 0: real distinct · D = 0: equal · D < 0: complex roots.",
        },
      ],
    },
    {
      chapter: "Trigonometry",
      items: [
        {
          title: "Pythagorean identity",
          latex: "$\\sin^2\\theta + \\cos^2\\theta = 1$",
          note: "Fundamental identity used across calculus & vectors.",
        },
        {
          title: "Double angle (sine)",
          latex: "$\\sin(2\\theta) = 2\\sin\\theta\\cos\\theta$",
          note: "Frequently used in integration simplifications.",
        },
      ],
    },
    {
      chapter: "Differentiation",
      items: [
        {
          title: "Power rule",
          latex: "$\\frac{d}{dx}(x^n) = n x^{n-1}$",
          note: "Rate of change / slope of tangent.",
        },
        {
          title: "Product rule",
          latex: "$\\frac{d}{dx}(uv) = u\\frac{dv}{dx} + v\\frac{du}{dx}$",
          note: "For differentiable products u(x)·v(x).",
        },
        {
          title: "Quotient rule",
          latex: "$\\frac{d}{dx}\\left(\\frac{u}{v}\\right) = \\frac{v\\frac{du}{dx} - u\\frac{dv}{dx}}{v^2}$",
          note: "Requires v(x) ≠ 0.",
        },
        {
          title: "Chain rule",
          latex: "$\\frac{d}{dx}f(g(x)) = f'(g(x))\\cdot g'(x)$",
          note: "Essential for composite functions.",
        },
      ],
    },
    {
      chapter: "Integration",
      items: [
        {
          title: "Power rule",
          latex: "$\\int x^n\\,dx = \\frac{x^{n+1}}{n+1} + C \\quad (n \\neq -1)$",
          note: "Never forget + C in indefinite integrals.",
        },
        {
          title: "Reciprocal integral",
          latex: "$\\int \\frac{1}{x}\\,dx = \\ln|x| + C$",
          note: "Special case when n = -1.",
        },
        {
          title: "Fundamental theorem",
          latex: "$\\int_a^b f(x)\\,dx = F(b) - F(a)$",
          note: "Where F'(x) = f(x).",
        },
      ],
    },
  ],
};

interface Props {
  onClose: () => void;
  onAskFormula?: (prompt: string) => void;
  initialSubject?: "physics" | "math";
}

export function FormulaSheetDrawer({
  onClose,
  onAskFormula,
  initialSubject = "physics",
}: Props) {
  const { showToast } = useToast();
  const [subject, setSubject] = useState<"physics" | "math">(initialSubject);
  const [query, setQuery] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const groups = FORMULA_DATA[subject];
    if (!q) return groups;
    return groups
      .map((grp) => ({
        ...grp,
        items: grp.items.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.note.toLowerCase().includes(q) ||
            item.latex.toLowerCase().includes(q) ||
            grp.chapter.toLowerCase().includes(q),
        ),
      }))
      .filter((grp) => grp.items.length > 0);
  }, [subject, query]);

  const handleCopy = async (key: string, latex: string) => {
    const clean = latex.replace(/^\$|\$$/g, "");
    try {
      await navigator.clipboard.writeText(clean);
      setCopiedKey(key);
      showToast("LaTeX formula copied.");
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      showToast("Could not copy formula.", "error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end print:hidden">
      <div className="fixed inset-0 bg-on-background/40" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-surface border-l border-outline-variant shadow-subtle">
        <div className="flex items-center justify-between px-5 py-4 border-b border-outline-variant">
          <div className="flex items-center gap-2">
            <BookOpenText className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-base font-semibold text-on-surface leading-tight">
                NEB Quick Formula Sheet
              </h2>
              <p className="text-[11px] text-on-surface-variant">
                Grade 11 Science · Core equations &amp; SI units
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-DEFAULT text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            aria-label="Close formula sheet"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-outline-variant space-y-2.5 bg-surface-container-low">
          <div className="grid grid-cols-2 rounded-DEFAULT bg-surface-container p-1 gap-1">
            <button
              type="button"
              onClick={() => setSubject("physics")}
              className={`rounded-sm py-1.5 text-xs font-semibold transition-colors ${
                subject === "physics"
                  ? "bg-surface text-primary shadow-subtle"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Physics (PHY-11)
            </button>
            <button
              type="button"
              onClick={() => setSubject("math")}
              className={`rounded-sm py-1.5 text-xs font-semibold transition-colors ${
                subject === "math"
                  ? "bg-surface text-primary shadow-subtle"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Mathematics (MATH-11)
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search formula, topic, or rule..."
              className="w-full rounded-DEFAULT border border-outline-variant bg-surface pl-8 pr-3 py-1.5 text-xs text-on-surface focus:border-secondary focus:ring-secondary"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {filteredGroups.length === 0 ? (
            <p className="text-xs text-on-surface-variant text-center py-8">
              No formulas matched "{query}".
            </p>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.chapter} className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                  {group.chapter}
                </h3>
                <div className="space-y-2">
                  {group.items.map((item) => {
                    const key = `${group.chapter}-${item.title}`;
                    return (
                      <div
                        key={key}
                        className="rounded-DEFAULT border border-outline-variant bg-surface-container-low p-3 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-on-surface">
                            {item.title}
                          </span>
                          {item.units && (
                            <span className="shrink-0 rounded-full bg-primary-subtle px-2 py-0.5 text-[10px] font-mono font-medium text-primary">
                              {item.units}
                            </span>
                          )}
                        </div>

                        <div className="py-1.5 px-2.5 rounded-sm bg-surface border border-outline-variant/70 overflow-x-auto text-sm text-on-surface">
                          <InlineMathText text={item.latex} />
                        </div>

                        <p className="text-[11px] text-on-surface-variant leading-snug">
                          {item.note}
                        </p>

                        <div className="flex items-center gap-3 pt-0.5">
                          <button
                            type="button"
                            onClick={() => void handleCopy(key, item.latex)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-on-surface-variant hover:text-on-surface"
                          >
                            {copiedKey === key ? (
                              <Check className="w-3 h-3 text-success" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedKey === key ? "Copied" : "Copy LaTeX"}
                          </button>

                          {onAskFormula && (
                            <button
                              type="button"
                              onClick={() => {
                                onAskFormula(
                                  `Explain the formula ${item.title} (${item.latex}) and give a simple Grade 11 example in Learn Mode.`,
                                );
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
                            >
                              <MessageSquareText className="w-3 h-3" />
                              Ask Tutor
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}

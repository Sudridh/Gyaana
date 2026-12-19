"""Official Nepal NEB / CDC final exam roadmap blueprints and deterministic readiness math.

All marks weightages, pass thresholds, and question paper group formats follow CDC/NEB
specification grids (Grade 12 Science, Grade 11 Science, Grade 10 SEE). No past-paper
years are fabricated.
"""

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class ExamSectionSlot:
    group_label: str
    title: str
    question_count: int
    marks_each: float
    total_marks: float
    recommended_minutes: int


@dataclass(frozen=True, slots=True)
class RoadmapUnitBlueprint:
    unit_slug: str
    title: str
    phase: int  # 1..3 core study phases (Phase 4 is final rapid revision/mock papers)
    marks_weight: float
    teaching_hours: int
    priority_tier: str  # "high_yield" | "core" | "quick_win"
    paper_slots: str
    chapters: tuple[str, ...]
    must_know_focus: tuple[str, ...]
    examiner_traps: tuple[str, ...]
    matching_topic_slugs: tuple[str, ...] = ()
    visual_lab_available: bool = False
    tutor_prompt_seed: str = ""


@dataclass(frozen=True, slots=True)
class SubjectRoadmapBlueprint:
    grade_number: int
    subject_code: str
    subject_name: str
    board_exam_name: str
    theory_full_marks: float
    practical_full_marks: float
    theory_pass_marks: float
    exam_duration_minutes: int
    paper_groups: tuple[ExamSectionSlot, ...]
    exam_hall_tip: str
    units: tuple[RoadmapUnitBlueprint, ...]


@dataclass(frozen=True, slots=True)
class PhasePlanWindow:
    phase_number: int
    title: str
    subtitle: str
    day_start: int
    day_end: int
    focus_badge: str


STATUS_MASTERY_WEIGHT: dict[str, float] = {
    "not_started": 0.0,
    "in_progress": 0.35,
    "revised": 0.72,
    "mastered": 1.0,
}

_STANDARD_75_GROUPS: tuple[ExamSectionSlot, ...] = (
    ExamSectionSlot("Group A", "Multiple Choice Questions (MCQs)", 11, 1.0, 11.0, 20),
    ExamSectionSlot("Group B", "Short Answer Questions (with OR)", 8, 5.0, 40.0, 90),
    ExamSectionSlot("Group C", "Long Answer Questions (with OR)", 3, 8.0, 24.0, 60),
)

_CS_50_GROUPS: tuple[ExamSectionSlot, ...] = (
    ExamSectionSlot("Group A", "Objective MCQs", 9, 1.0, 9.0, 15),
    ExamSectionSlot("Group B", "Short Answer Questions", 5, 5.0, 25.0, 55),
    ExamSectionSlot("Group C", "Long Programming / Design Questions", 2, 8.0, 16.0, 40),
)

_SEE_75_GROUPS: tuple[ExamSectionSlot, ...] = (
    ExamSectionSlot("Group A", "Multiple Choice Questions", 10, 1.0, 10.0, 15),
    ExamSectionSlot("Group B", "Very Short Answers", 9, 1.0, 9.0, 20),
    ExamSectionSlot("Group C", "Short Answers", 14, 2.0, 28.0, 75),
    ExamSectionSlot("Group D", "Long Analytical Questions", 7, 4.0, 28.0, 60),
)


# ---------------------------------------------------------------------------
# GRADE 12 SCIENCE (FLAGSHIP — NEB NATIONAL BOARD EXAM)
# ---------------------------------------------------------------------------

GRADE_12_PHYSICS = SubjectRoadmapBlueprint(
    grade_number=12,
    subject_code="PHY-12",
    subject_name="Physics",
    board_exam_name="NEB Grade 12 Board Examination",
    theory_full_marks=75.0,
    practical_full_marks=25.0,
    theory_pass_marks=27.0,
    exam_duration_minutes=180,
    paper_groups=_STANDARD_75_GROUPS,
    exam_hall_tip=(
        "Reserve the last 10 minutes to verify SI units, vector directions, and circuit/ray diagrams. "
        "Electricity & Magnetism + Modern Physics alone cover 40/75 marks (53% of the board paper)."
    ),
    units=(
        RoadmapUnitBlueprint(
            unit_slug="electricity-magnetism",
            title="Electricity & Magnetism",
            phase=1,
            marks_weight=21.0,
            teaching_hours=36,
            priority_tier="high_yield",
            paper_slots="3 MCQs · 2 Short (5m) · 1 Long (8m)",
            chapters=(
                "Electrical Circuits (Kirchhoff's Laws, Wheatstone & Meter Bridge, Potentiometer)",
                "Thermoelectric Effects (Seebeck, Peltier & Thomson Effects)",
                "Magnetic Field (Biot-Savart Law, Ampere's Law, Hall Effect, Lorentz Force)",
                "Magnetic Properties of Materials (Dia-, Para-, Ferromagnetism & Hysteresis)",
                "Electromagnetic Induction (Faraday & Lenz Laws, AC Generator, Transformer)",
                "Alternating Currents (LCR Series Resonance, Impedance, Power Factor)",
            ),
            must_know_focus=(
                "Kirchhoff's loop numericals & Potentiometer internal resistance comparison",
                "Biot-Savart derivation for circular coil & Ampere's law for solenoid",
                "LCR series circuit phasor diagram, resonance frequency f_0 = 1/(2π√LC) & choke coil",
            ),
            examiner_traps=(
                "Missing phasor diagrams or sign conventions in Kirchhoff loops costs 1–2 step marks.",
                "Mixing RMS vs peak voltage/current in AC power calculations (P = V_rms I_rms cos φ).",
            ),
            matching_topic_slugs=("electromagnetism-circuits", "ac-circuits-resonance"),
            visual_lab_available=True,
            tutor_prompt_seed="Give me a high-yield NEB Grade 12 Physics revision breakdown of Electricity & Magnetism (Kirchhoff's laws, Potentiometer, and LCR resonance).",
        ),
        RoadmapUnitBlueprint(
            unit_slug="modern-physics",
            title="Modern Physics",
            phase=1,
            marks_weight=19.0,
            teaching_hours=32,
            priority_tier="high_yield",
            paper_slots="3 MCQs · 2 Short (5m) · 1 Long (8m)",
            chapters=(
                "Electrons (Millikan's Oil Drop Experiment, Thomson's e/m Ratio)",
                "Photons (Photoelectric Effect, Einstein's Equation, Stopping Potential)",
                "Semiconductor Devices (PN Junction Diode, Zener Diode, Rectifiers, Logic Gates)",
                "Quantization of Energy (Bohr's Hydrogen Model, X-rays, de Broglie Wavelength)",
                "Radioactivity & Nuclear Reactions (Decay Law, Half-Life, Mass Defect, Binding Energy)",
                "Recent Trends in Physics (Seismology, Gravitational Waves, Nanotechnology)",
            ),
            must_know_focus=(
                "Millikan's oil drop & Thomson cross-field derivation + numericals",
                "Einstein's photoelectric equation (hf = φ + K_max) & threshold frequency graphs",
                "Radioactive decay law N = N_0 e^(-λt), half-life T_1/2, and logic gate truth tables",
            ),
            examiner_traps=(
                "Forgetting to convert electron-volts (eV) to Joules (1 eV = 1.6×10^-19 J) in photoelectric numericals.",
                "Omitting energy-level transition arrows or axis labels in spectral series diagrams.",
            ),
            matching_topic_slugs=("photoelectric-modern-physics", "radioactivity-nuclear"),
            tutor_prompt_seed="Walk me through NEB Grade 12 Modern Physics high-yield derivations: Photoelectric Effect, Bohr's Model, and Half-Life numericals.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="wave-and-optics",
            title="Wave & Optics",
            phase=2,
            marks_weight=15.0,
            teaching_hours=28,
            priority_tier="core",
            paper_slots="2 MCQs · 1–2 Short (5m) · 1 Long (8m)",
            chapters=(
                "Wave Motion & Mechanical Waves (Progressive & Stationary Waves, Newton-Laplace Formula)",
                "Waves in Pipes & Strings (Open/Closed Organ Pipes, End Correction, Sonometer)",
                "Acoustic Phenomena (Beats, Doppler Effect in Sound)",
                "Nature & Propagation of Light (Huygens' Principle, Laws of Reflection/Refraction)",
                "Interference (Young's Double Slit Experiment, Fringe Width)",
                "Diffraction & Polarization (Single Slit, Diffraction Grating, Brewster's Law)",
            ),
            must_know_focus=(
                "Laplace correction to Newton's speed of sound formula & organ pipe harmonics",
                "Doppler effect sign rules for moving source/observer",
                "Young's Double Slit fringe width β = λD/d & diffraction grating d sin θ = nλ",
            ),
            examiner_traps=(
                "Confusing constructive vs destructive path-difference conditions between interference and single-slit diffraction.",
                "Wrong sign in Doppler's formula when source moves toward vs away from observer.",
            ),
            matching_topic_slugs=("wave-optics-interference",),
            visual_lab_available=True,
            tutor_prompt_seed="Explain NEB Grade 12 Wave & Optics essentials: Young's Double Slit Experiment, Diffraction Grating, and Organ Pipe harmonics.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="rotational-shm-fluids",
            title="Mechanics (Rotational, SHM & Fluids)",
            phase=2,
            marks_weight=13.0,
            teaching_hours=20,
            priority_tier="core",
            paper_slots="2 MCQs · 1–2 Short (5m) · Optional Long (8m)",
            chapters=(
                "Rotational Dynamics (Moment of Inertia, Torque τ = Iα, Angular Momentum Conservation)",
                "Periodic Motion (Simple Harmonic Motion, Simple Pendulum, Spring-Mass Oscillator)",
                "Fluid Statics (Surface Tension, Capillary Rise, Viscosity, Stokes' Law, Bernoulli's Equation)",
            ),
            must_know_focus=(
                "Conservation of angular momentum & rotational kinetic energy derivations",
                "SHM differential equation, time period of simple pendulum & total energy graph",
                "Bernoulli's theorem statement/proof & Stokes' law terminal velocity derivation",
            ),
            examiner_traps=(
                "Confusing linear momentum p = mv with angular momentum L = Iω, or dropping radius r in τ = Iα.",
                "Forgetting the small-angle approximation (sin θ ≈ θ) in the simple pendulum proof.",
            ),
            matching_topic_slugs=("rotational-dynamics", "simple-harmonic-motion"),
            visual_lab_available=True,
            tutor_prompt_seed="Explain NEB Grade 12 Rotational Dynamics (torque, moment of inertia, angular momentum) and SHM derivations step by step.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="heat-thermodynamics",
            title="Heat & Thermodynamics",
            phase=3,
            marks_weight=7.0,
            teaching_hours=12,
            priority_tier="quick_win",
            paper_slots="1 MCQ · 1 Short (5m) · Quick Numerical",
            chapters=(
                "First Law of Thermodynamics (Isothermal & Adiabatic Work, Mayer's Relation Cp - Cv = R)",
                "Second Law of Thermodynamics (Heat Engine, Carnot Cycle Efficiency, Refrigerator, Entropy)",
            ),
            must_know_focus=(
                "Derivation of work done during isothermal and adiabatic expansion + P-V indicator diagrams",
                "Proof of Cp - Cv = R & Carnot engine efficiency η = 1 - T_2/T_1 numericals",
            ),
            examiner_traps=(
                "Plugging Celsius (°C) instead of Kelvin (K) into Carnot efficiency η = 1 - T_2/T_1.",
                "Mixing up sign convention for work done BY the gas (+W) vs ON the gas (-W).",
            ),
            matching_topic_slugs=("thermodynamics-laws",),
            visual_lab_available=True,
            tutor_prompt_seed="Review NEB Grade 12 First and Second Laws of Thermodynamics, Cp - Cv = R proof, and Carnot engine efficiency numericals.",
        ),
    ),
)

GRADE_12_CHEMISTRY = SubjectRoadmapBlueprint(
    grade_number=12,
    subject_code="CHE-12",
    subject_name="Chemistry",
    board_exam_name="NEB Grade 12 Board Examination",
    theory_full_marks=75.0,
    practical_full_marks=25.0,
    theory_pass_marks=27.0,
    exam_duration_minutes=180,
    paper_groups=_STANDARD_75_GROUPS,
    exam_hall_tip=(
        "Organic Chemistry (~29 marks) and Physical Chemistry numericals (~23 marks) make up ~70% of the paper. "
        "Always write balanced chemical equations with reagents/conditions above reaction arrows."
    ),
    units=(
        RoadmapUnitBlueprint(
            unit_slug="organic-chemistry-12",
            title="Organic Chemistry (Name Reactions & Conversions)",
            phase=1,
            marks_weight=29.0,
            teaching_hours=55,
            priority_tier="high_yield",
            paper_slots="4 MCQs · 3 Short (5m) · 1–2 Long (8m)",
            chapters=(
                "Haloalkanes (SN1/SN2 Mechanisms, Chloroform) & Haloarenes (Chlorobenzene)",
                "Alcohols (Victor Meyer's Distinction Test, Ethanol) & Phenols (Reimer-Tiemann, Kolbe)",
                "Ethers (Williamson's Synthesis) & Organometallic Compounds (Grignard Reagents)",
                "Aldehydes & Ketones (Aldol, Cannizzaro, Tollen's & Fehling's Tests)",
                "Carboxylic Acids & Derivatives, Nitro Compounds & Amines (Carbylamine, Hinsberg Test)",
            ),
            must_know_focus=(
                "Distinction tests: Victor Meyer (1°/2°/3° alcohols), Tollen's/Fehling's, Iodoform, Hinsberg",
                "High-frequency name reactions: Aldol, Cannizzaro, Perkin, Reimer-Tiemann, Williamson, Hofmann",
                "Multi-step aliphatic/aromatic conversion sequences & SN1 vs SN2 stereochemistry",
            ),
            examiner_traps=(
                "Writing organic reactions without reagents, catalysts, or temperature conditions loses partial marks.",
                "Confusing Aldol condensation (needs α-hydrogen) with Cannizzaro reaction (no α-hydrogen).",
            ),
            matching_topic_slugs=("organic-name-reactions",),
            tutor_prompt_seed="Teach me the highest-yield NEB Grade 12 Organic Chemistry name reactions and distinction tests (Victor Meyer, Aldol, Cannizzaro, Reimer-Tiemann).",
        ),
        RoadmapUnitBlueprint(
            unit_slug="physical-chemistry-12",
            title="Physical Chemistry (Numericals & Equilibrium)",
            phase=1,
            marks_weight=23.0,
            teaching_hours=40,
            priority_tier="high_yield",
            paper_slots="3 MCQs · 2–3 Short (5m) · 1 Long (8m)",
            chapters=(
                "Volumetric Analysis (Equivalent Weight, Normality, Molarity, Acid-Base Titrations)",
                "Ionic Equilibrium (pH/pOH, Buffer Solutions, Solubility Product Ksp, Common-Ion Effect)",
                "Chemical Kinetics (Rate Law, Order vs Molecularity, Half-Life, Arrhenius Equation)",
                "Chemical Thermodynamics (Enthalpy, Hess's Law, Entropy, Gibbs Free Energy ΔG)",
                "Electrochemistry (Standard Hydrogen Electrode, Nernst Equation, Galvanic Cells)",
            ),
            must_know_focus=(
                "Volumetric titration numericals (N1V1 = N2V2, percentage purity, normality/molarity)",
                "First-order kinetics rate constant k = (2.303/t) log(a/(a-x)) & half-life numericals",
                "Nernst equation E_cell calculations, buffer pH (Henderson-Hasselbalch), and ΔG = ΔH - TΔS",
            ),
            examiner_traps=(
                "Confusing Normality with Molarity for diprotic acids like H2SO4 or oxalic acid.",
                "Using natural log (ln) instead of log10 when applying the 2.303 factor in kinetics/Nernst equations.",
            ),
            matching_topic_slugs=("volumetric-ionic-equilibrium", "chemical-kinetics-electrochem"),
            visual_lab_available=True,
            tutor_prompt_seed="Walk me through NEB Grade 12 Physical Chemistry numericals: Volumetric titration, First-order kinetics, and Nernst equation.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="inorganic-heavy-metals",
            title="Inorganic Chemistry (Transition & Heavy Metals)",
            phase=2,
            marks_weight=13.0,
            teaching_hours=20,
            priority_tier="core",
            paper_slots="2 MCQs · 1–2 Short (5m) · Optional Long (8m)",
            chapters=(
                "Transition Metals (Variable Oxidation States, Colored Ions, Magnetic & Catalytic Behavior)",
                "Extraction, Properties & Uses of Copper (Cu) and Zinc (Zn)",
                "Extraction & Metallurgy of Iron (Fe), Steel Manufacture, Rusting & Mercury/Silver (Hg, Ag)",
            ),
            must_know_focus=(
                "Smelting & Bessemerization reactions for blister copper from copper pyrites",
                "Blast furnace temperature zones and chemical reactions in Iron extraction",
                "Why transition metals form colored complexes and show variable valency",
            ),
            examiner_traps=(
                "Writing unbalanced extraction equations or omitting slag-formation reactions in blast furnace/smelting.",
            ),
            matching_topic_slugs=("transition-heavy-metals",),
            tutor_prompt_seed="Summarize NEB Grade 12 Inorganic Chemistry: Copper and Iron extraction reactions and key properties of transition metals.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="applied-nuclear-chemistry",
            title="Applied & Nuclear Chemistry",
            phase=3,
            marks_weight=10.0,
            teaching_hours=13,
            priority_tier="quick_win",
            paper_slots="2 MCQs · 1–2 Short (5m)",
            chapters=(
                "Chemistry in Service of Mankind (Analgesics, Antibiotics, Antacids, Polymers & Plastics)",
                "Cement (Portland Cement Raw Materials, Clinker Reactions & Flowchart)",
                "Paper & Pulp Manufacturing Process",
                "Nuclear Chemistry & Applications of Radioactivity",
            ),
            must_know_focus=(
                "Portland cement rotary kiln flowchart & role of gypsum",
                "Addition vs condensation polymers (PVC, Bakelite, Nylon-6,6) & common drug classes",
            ),
            examiner_traps=(
                "Skipping the manufacturing flowchart diagram for Cement or Paper & Pulp in 5-mark questions.",
            ),
            tutor_prompt_seed="Give me a crisp NEB Grade 12 Applied Chemistry summary covering Portland cement manufacturing, polymers, and drug classifications.",
        ),
    ),
)

GRADE_12_MATH = SubjectRoadmapBlueprint(
    grade_number=12,
    subject_code="MATH-12",
    subject_name="Mathematics",
    board_exam_name="NEB Grade 12 Board Examination",
    theory_full_marks=75.0,
    practical_full_marks=25.0,
    theory_pass_marks=27.0,
    exam_duration_minutes=180,
    paper_groups=_STANDARD_75_GROUPS,
    exam_hall_tip=(
        "Algebra (20m) + Calculus (20m) + Geometry/Vectors/Trig (17m) account for 57/75 marks (76%). "
        "Show every algebraic transformation clearly—NEB awards partial marks for every valid intermediate step."
    ),
    units=(
        RoadmapUnitBlueprint(
            unit_slug="algebra-12",
            title="Algebra",
            phase=1,
            marks_weight=20.0,
            teaching_hours=34,
            priority_tier="high_yield",
            paper_slots="3 MCQs · 2 Short (5m) · 1 Long (8m)",
            chapters=(
                "Permutation & Combination",
                "Binomial Theorem (General/Middle Terms & Series Coefficients)",
                "Complex Numbers (Polar Form, De Moivre's Theorem, Cube Roots of Unity)",
                "Exponential & Logarithmic Series & Mathematical Induction",
                "Matrices & Determinants (Inverse Matrix, Row-Equivalent Method, Cramer's Rule)",
            ),
            must_know_focus=(
                "Solving 3-variable linear systems by Matrix Inverse, Row-Equivalent, and Cramer's Rule",
                "De Moivre's theorem nth-root problems & properties of ω (1 + ω + ω² = 0)",
                "Binomial coefficient proofs & Mathematical Induction base/inductive step proofs",
            ),
            examiner_traps=(
                "Forgetting to check Δ ≠ 0 before applying Cramer's Rule or matrix inversion.",
                "Leaving out k = 0, 1, ..., n-1 roots when applying De Moivre's theorem for fractional powers.",
            ),
            matching_topic_slugs=("complex-de-moivre", "matrices-cramers-rule"),
            tutor_prompt_seed="Help me master NEB Grade 12 Algebra: De Moivre's theorem, Binomial theorem proofs, and solving 3×3 systems using Cramer's rule.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="calculus-12",
            title="Calculus (Derivatives, Integrals & Diff. Equations)",
            phase=1,
            marks_weight=20.0,
            teaching_hours=34,
            priority_tier="high_yield",
            paper_slots="3 MCQs · 2 Short (5m) · 1 Long (8m)",
            chapters=(
                "Limits, Continuity & L'Hôpital's Rule",
                "Derivatives & Applications (Tangents, Normals, Rate of Change, Maxima & Minima)",
                "Integration (Substitution, Integration by Parts, Partial Fractions, Definite Integrals)",
                "First-Order Differential Equations (Variable Separable, Homogeneous, Linear Integrating Factor)",
            ),
            must_know_focus=(
                "L'Hôpital's rule for 0/0 and ∞/∞ indeterminate forms + second-derivative test for maxima/minima",
                "Standard integration forms (by parts, rational/trigonometric substitution) & area under curves",
                "Linear differential equations dy/dx + Py = Q using integrating factor e^(∫P dx)",
            ),
            examiner_traps=(
                "Forgetting the constant of integration (+C) in indefinite integrals or differential equations.",
                "Applying L'Hôpital's rule without first verifying the 0/0 or ∞/∞ indeterminate form.",
            ),
            matching_topic_slugs=("integration-methods-12", "differential-equations-12"),
            visual_lab_available=True,
            tutor_prompt_seed="Guide me through NEB Grade 12 Calculus: Integration by parts, L'Hôpital's rule, and solving First-Order Linear Differential Equations.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="trig-geometry-vectors-12",
            title="Trigonometry, Analytic Geometry & Vectors",
            phase=2,
            marks_weight=17.0,
            teaching_hours=28,
            priority_tier="core",
            paper_slots="2–3 MCQs · 2 Short (5m) · Optional Long (8m)",
            chapters=(
                "Properties of Triangles (Sine/Cosine Laws) & Inverse Circular Functions",
                "Conic Sections (Parabola, Ellipse & Hyperbola Standard Equations, Tangents & Normals)",
                "Vectors in Space (Dot Product, Cross Product, Scalar & Vector Triple Products)",
            ),
            must_know_focus=(
                "Inverse trigonometric identities (tan^-1 x + tan^-1 y) & triangle law proofs",
                "Standard equations, vertices, foci, eccentricity & tangent conditions of Parabola/Ellipse/Hyperbola",
                "Vector proof of area of triangle/parallelogram and sine/cosine laws using dot & cross products",
            ),
            examiner_traps=(
                "Confusing a² and b² orientation for vertical vs horizontal ellipses and hyperbolas.",
                "Dropping vector arrows or mixing dot product (scalar) with cross product (vector).",
            ),
            matching_topic_slugs=("conic-sections-vectors",),
            tutor_prompt_seed="Summarize NEB Grade 12 Conic Sections (Parabola, Ellipse, Hyperbola) and 3D Vector Products with key exam formulas.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="stats-probability-12",
            title="Statistics & Probability",
            phase=2,
            marks_weight=6.0,
            teaching_hours=11,
            priority_tier="quick_win",
            paper_slots="1 MCQ · 1 Short (5m)",
            chapters=(
                "Correlation & Simple Linear Regression",
                "Conditional Probability, Bayes' Theorem & Binomial Distribution",
            ),
            must_know_focus=(
                "Karl Pearson's correlation coefficient r & regression lines (y on x, x on y)",
                "Bayes' theorem tree/table problems & Binomial probability P(X = r) = C(n,r) p^r q^(n-r)",
            ),
            examiner_traps=(
                "Swapping regression equations of y on x with x on y when predicting values.",
            ),
            tutor_prompt_seed="Give me a quick NEB Grade 12 Statistics & Probability review on Correlation, Regression, and Bayes' Theorem.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="computational-methods-12",
            title="Computational Methods",
            phase=3,
            marks_weight=6.0,
            teaching_hours=11,
            priority_tier="quick_win",
            paper_slots="1 MCQ · 1 Short (5m)",
            chapters=(
                "Root Finding (Bisection Method & Newton-Raphson Method)",
                "Numerical Integration (Trapezoidal Rule & Simpson's 1/3 Rule)",
            ),
            must_know_focus=(
                "Newton-Raphson iteration table x_{n+1} = x_n - f(x_n)/f'(x_n) to 3–4 decimal places",
                "Trapezoidal & Simpson's 1/3 numerical integration tables (remember even n for Simpson's!)",
            ),
            examiner_traps=(
                "Using an odd number of sub-intervals n for Simpson's 1/3 rule or rounding too early in tables.",
            ),
            tutor_prompt_seed="Show me step-by-step NEB Grade 12 Computational Methods: Newton-Raphson and Simpson's 1/3 rule worked examples.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="math-mechanics-12",
            title="Mechanics (Science Stream Option)",
            phase=3,
            marks_weight=6.0,
            teaching_hours=10,
            priority_tier="quick_win",
            paper_slots="1 MCQ · 1 Short (5m)",
            chapters=(
                "Statics (Resolution of Forces, Lami's Theorem, Moments & Couples)",
                "Dynamics (Newton's Laws, Connected Particles & Projectile Motion)",
            ),
            must_know_focus=(
                "Lami's theorem equilibrium numericals & resultant of coplanar forces",
                "Projectile max height H, time of flight T, and horizontal range R = u² sin(2θ)/g",
            ),
            examiner_traps=(
                "Forgetting to resolve velocity into horizontal (u cos θ) and vertical (u sin θ) components.",
            ),
            visual_lab_available=True,
            tutor_prompt_seed="Review NEB Grade 12 Math Mechanics: Lami's theorem and Projectile Motion derivations and numericals.",
        ),
    ),
)

GRADE_12_BIOLOGY = SubjectRoadmapBlueprint(
    grade_number=12,
    subject_code="BIO-12",
    subject_name="Biology",
    board_exam_name="NEB Grade 12 Board Examination",
    theory_full_marks=75.0,
    practical_full_marks=25.0,
    theory_pass_marks=27.0,
    exam_duration_minutes=180,
    paper_groups=_STANDARD_75_GROUPS,
    exam_hall_tip=(
        "Biology is split equally: Botany (37.5m) + Zoology (37.5m). "
        "Neat, fully-labelled pencil diagrams in Human Physiology, Plant Anatomy, and Genetics earn guaranteed step marks."
    ),
    units=(
        RoadmapUnitBlueprint(
            unit_slug="human-biology-health",
            title="Zoology: Human Biology & Health",
            phase=1,
            marks_weight=20.0,
            teaching_hours=40,
            priority_tier="high_yield",
            paper_slots="3 MCQs · 2 Short (5m) · 1 Long (8m)",
            chapters=(
                "Human Physiology: Digestive, Respiratory & Circulatory Systems",
                "Nervous System (Brain, Impulse Conduction), Sense Organs & Endocrine Glands",
                "Excretory System (Nephron & Urine Formation) & Human Reproductive System",
                "Human Health, Immunity, Vaccines & Major Communicable/Lifestyle Diseases",
            ),
            must_know_focus=(
                "Structure & working of human heart (cardiac cycle), nephron ultrafiltration, and synapse conduction",
                "Endocrine hormones & deficiency disorders + menstrual cycle hormonal control",
            ),
            examiner_traps=(
                "Writing long paragraphs without a clear labelled diagram of the heart, nephron, or brain.",
            ),
            matching_topic_slugs=("human-physiology-systems",),
            tutor_prompt_seed="Give me an NEB Grade 12 Zoology high-yield guide on Human Physiology (Heart, Nephron, and Nervous System) with diagram checklists.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="botany-genetics-biotech",
            title="Botany: Genetics & Biotechnology",
            phase=1,
            marks_weight=17.5,
            teaching_hours=32,
            priority_tier="high_yield",
            paper_slots="3 MCQs · 2 Short (5m) · 1 Long (8m)",
            chapters=(
                "Genetic Material (DNA/RNA Structure, Semiconservative Replication, Genetic Code)",
                "Mendelian Inheritance, Incomplete Dominance, Linkage, Crossing Over & Mutation",
                "Biotechnology (Recombinant DNA Technology, Tissue Culture, PCR, Applications)",
            ),
            must_know_focus=(
                "Watson-Crick DNA double helix, DNA replication enzymes, and protein synthesis (transcription/translation)",
                "Mendel's dihybrid Punnett squares & recombinant DNA steps (restriction enzymes, plasmids, vectors)",
            ),
            examiner_traps=(
                "Omitting phenotypic/genotypic ratios in Mendelian genetic crosses or mixing up transcription vs translation.",
            ),
            matching_topic_slugs=("genetics-biotechnology",),
            tutor_prompt_seed="Explain NEB Grade 12 Botany Genetics (DNA replication, Mendel's laws, crossing over) and Recombinant DNA technology.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="botany-physiology",
            title="Botany: Plant Physiology",
            phase=2,
            marks_weight=11.0,
            teaching_hours=20,
            priority_tier="core",
            paper_slots="2 MCQs · 1–2 Short (5m) · Optional Long",
            chapters=(
                "Water Relations (Osmosis, Ascent of Sap, Transpiration & Stomatal Mechanism)",
                "Photosynthesis (Light Reaction, Calvin Cycle, C3 vs C4 Plants)",
                "Respiration (Glycolysis, Krebs Cycle, ETS) & Plant Hormones (Auxins, Gibberellins, Cytokinins)",
            ),
            must_know_focus=(
                "Difference between C3 and C4 pathways + non-cyclic photophosphorylation",
                "Glycolysis vs Krebs cycle ATP yield & physiological roles of plant growth regulators",
            ),
            examiner_traps=(
                "Confusing light-dependent reactions (thylakoid) with Calvin cycle (stroma).",
            ),
            tutor_prompt_seed="Break down NEB Grade 12 Plant Physiology: Photosynthesis (C3 vs C4), Respiration (Glycolysis & Krebs cycle), and Plant Hormones.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="zoology-evolution-applied",
            title="Zoology: Evolution, Tissues, Frog Dev & Applied Biology",
            phase=2,
            marks_weight=17.5,
            teaching_hours=35,
            priority_tier="core",
            paper_slots="2 MCQs · 2 Short (5m) · Optional Long",
            chapters=(
                "Animal Tissues (Epithelial, Connective, Muscular, Nervous) & Frog Embryology",
                "Origin of Life & Theories of Evolution (Lamarckism, Darwinism, Modern Synthetic Theory)",
                "Applied Biology (Poultry, Fishery, Apiculture, Sericulture & Human Parasites)",
            ),
            must_know_focus=(
                "Darwin's natural selection vs Lamarckism + evidences of organic evolution",
                "Frog cleavage, blastulation & gastrulation stages + economic importance of apiculture/fishery",
            ),
            examiner_traps=(
                "Skipping comparative diagrams when contrasting Epithelial/Muscular tissues or Frog gastrulation.",
            ),
            tutor_prompt_seed="Review NEB Grade 12 Zoology Evolution theories, Frog developmental stages, and Applied Biology.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="botany-anatomy-embryology",
            title="Botany: Plant Anatomy & Embryology",
            phase=3,
            marks_weight=9.0,
            teaching_hours=16,
            priority_tier="quick_win",
            paper_slots="1 MCQ · 1–2 Short (5m)",
            chapters=(
                "Meristematic & Permanent Tissues, Dicot vs Monocot Root/Stem/Leaf Anatomy, Secondary Growth",
                "Plant Reproduction (Pollination, Double Fertilization, Embryo Development)",
            ),
            must_know_focus=(
                "T.S. of Dicot vs Monocot stem/root comparison table & secondary growth via vascular cambium",
                "Double fertilization & triple fusion diagram in angiosperms",
            ),
            examiner_traps=(
                "Mixing up xylem/phloem arrangement (radial in roots vs conjoint in stems).",
            ),
            tutor_prompt_seed="Compare Dicot vs Monocot stem anatomy and explain Double Fertilization for NEB Grade 12 Botany.",
        ),
    ),
)

GRADE_12_CS = SubjectRoadmapBlueprint(
    grade_number=12,
    subject_code="CS-12",
    subject_name="Computer Science",
    board_exam_name="NEB Grade 12 Board Examination (Com. 428)",
    theory_full_marks=50.0,
    practical_full_marks=50.0,
    theory_pass_marks=18.0,
    exam_duration_minutes=120,
    paper_groups=_CS_50_GROUPS,
    exam_hall_tip=(
        "Class 12 Computer Science theory is 50 marks in 2 hours (50 marks practical). "
        "Keep 10 minutes at the end to dry-run every C program and SQL query for syntax/semicolon errors!"
    ),
    units=(
        RoadmapUnitBlueprint(
            unit_slug="networking-12",
            title="Data Communication & Networking",
            phase=1,
            marks_weight=10.0,
            teaching_hours=15,
            priority_tier="high_yield",
            paper_slots="2 MCQs · 1 Short (5m) · Optional Long (8m)",
            chapters=(
                "Transmission Modes (Simplex, Half/Full Duplex) & Guided/Unguided Media",
                "Network Topologies, LAN/MAN/WAN, OSI 7-Layer Model & IP Addressing",
                "Client-Server vs Peer-to-Peer Architectures & Network Devices (Switch, Router, Gateway)",
            ),
            must_know_focus=(
                "OSI 7-layer functions & protocols + Bus/Star/Ring/Mesh topology trade-offs",
                "Twisted pair vs coaxial vs fiber optic comparison & IPv4 classes",
            ),
            examiner_traps=(
                "Listing OSI layers in the wrong order or confusing Switch (Layer 2) with Router (Layer 3).",
            ),
            matching_topic_slugs=("networking-osi-dbms",),
            tutor_prompt_seed="Summarize NEB Grade 12 Computer Science Networking: OSI 7 layers, topologies, transmission media, and IP addressing.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="dbms-normalization-12",
            title="Database Management System (DBMS)",
            phase=1,
            marks_weight=9.0,
            teaching_hours=12,
            priority_tier="high_yield",
            paper_slots="2 MCQs · 1 Short (5m) · Optional Long (8m)",
            chapters=(
                "Database Models (Hierarchical, Network, Relational), Keys (Primary, Foreign, Candidate)",
                "SQL DDL & DML Queries (CREATE, INSERT, SELECT, UPDATE, DELETE, JOIN)",
                "Normalization (1NF, 2NF, 3NF), Distributed DB & Database Security",
            ),
            must_know_focus=(
                "Step-by-step normalization from unnormalized table → 1NF → 2NF → 3NF with concrete example tables",
                "Writing accurate SQL CREATE TABLE, SELECT WHERE, and UPDATE statements",
            ),
            examiner_traps=(
                "Defining 1NF/2NF/3NF only in words without showing an actual sample table decomposition.",
            ),
            matching_topic_slugs=("networking-osi-dbms",),
            tutor_prompt_seed="Teach me NEB Grade 12 DBMS Normalization (1NF, 2NF, 3NF) with a worked example table and essential SQL queries.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="c-programming-12",
            title="Programming in C (Structures, Pointers & Files)",
            phase=1,
            marks_weight=8.0,
            teaching_hours=12,
            priority_tier="high_yield",
            paper_slots="1 MCQ · 1 Long Coding Question (8m)",
            chapters=(
                "Functions & Recursion in C",
                "Structures & Unions (Array of Structures)",
                "Pointers & File Handling (fopen, fprintf, fscanf, fwrite, fread)",
            ),
            must_know_focus=(
                "Writing complete C programs using struct arrays (e.g., store & sort N student records)",
                "File handling in C: writing/reading records with FILE *fp and modes ('w', 'r', 'a')",
            ),
            examiner_traps=(
                "Forgetting #include <stdio.h>, fclose(fp), or '&' address-of operator in scanf().",
            ),
            matching_topic_slugs=("c-structures-file-handling",),
            tutor_prompt_seed="Give me NEB Grade 12 C Programming exam patterns for Structures, Pointers, and File Handling with clean worked code.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="web-tech-ii-12",
            title="Web Technology II (JavaScript & PHP)",
            phase=2,
            marks_weight=8.0,
            teaching_hours=12,
            priority_tier="core",
            paper_slots="2 MCQs · 1 Short (5m) · Optional Coding",
            chapters=(
                "Client-Side JavaScript (Variables, Functions, Events, Form Validation)",
                "Server-Side PHP (Syntax, $_GET/$_POST Forms, MySQL Database Connectivity)",
            ),
            must_know_focus=(
                "JavaScript form validation snippet & client-side vs server-side scripting differences",
                "PHP mysqli_connect() + INSERT/SELECT form-handling script",
            ),
            examiner_traps=(
                "Missing '$' prefix on PHP variables or confusing GET vs POST security/visibility.",
            ),
            tutor_prompt_seed="Explain NEB Grade 12 Web Technology II: JavaScript form validation and PHP-MySQL form handling examples.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="oop-concepts-12",
            title="Object-Oriented Programming (OOP)",
            phase=2,
            marks_weight=6.0,
            teaching_hours=10,
            priority_tier="core",
            paper_slots="1 MCQ · 1 Short (5m)",
            chapters=(
                "Classes, Objects, Encapsulation & Abstraction",
                "Inheritance, Polymorphism, Constructors & Destructors",
            ),
            must_know_focus=(
                "Procedural vs OOP comparison table + real-world examples of inheritance & polymorphism",
            ),
            examiner_traps=(
                "Confusing Encapsulation (bundling data/methods) with Abstraction (hiding internal complexity).",
            ),
            tutor_prompt_seed="Review NEB Grade 12 OOP concepts (Encapsulation, Inheritance, Polymorphism) with concise exam examples.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="spm-sdlc-12",
            title="Software Process Model (SDLC)",
            phase=3,
            marks_weight=5.0,
            teaching_hours=10,
            priority_tier="quick_win",
            paper_slots="1 MCQ · 1 Short (5m)",
            chapters=(
                "SDLC Phases (Feasibility, Analysis, Design, Coding, Testing, Maintenance)",
                "Waterfall, Prototyping, Spiral & Agile Process Models",
            ),
            must_know_focus=(
                "SDLC phase diagram + comparing Waterfall vs Spiral vs Agile models",
            ),
            examiner_traps=(
                "Skipping feasibility study types (Technical, Economic, Operational) in 5-mark answers.",
            ),
            tutor_prompt_seed="Summarize NEB Grade 12 Software Process Models (SDLC phases, Waterfall, Spiral, Agile) for a 5-mark question.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="recent-trends-cs-12",
            title="Recent Trends in Technology",
            phase=3,
            marks_weight=4.0,
            teaching_hours=9,
            priority_tier="quick_win",
            paper_slots="1 Short Note (4–5m)",
            chapters=(
                "Artificial Intelligence, Cloud Computing (IaaS/PaaS/SaaS), IoT, Big Data & E-Commerce",
            ),
            must_know_focus=(
                "Cloud service models (IaaS, PaaS, SaaS) & practical Nepal applications of AI/IoT/E-governance",
            ),
            examiner_traps=(
                "Giving vague one-line definitions without concrete examples or pros/cons.",
            ),
            tutor_prompt_seed="Give me structured NEB Grade 12 short notes on Cloud Computing (IaaS/PaaS/SaaS), IoT, AI, and Big Data.",
        ),
    ),
)

# ---------------------------------------------------------------------------
# GRADE 11 SCIENCE (NEB CLASS 11 FINAL EXAM)
# ---------------------------------------------------------------------------

GRADE_11_PHYSICS = SubjectRoadmapBlueprint(
    grade_number=11,
    subject_code="PHY-11",
    subject_name="Physics",
    board_exam_name="NEB Grade 11 Final Examination",
    theory_full_marks=75.0,
    practical_full_marks=25.0,
    theory_pass_marks=27.0,
    exam_duration_minutes=180,
    paper_groups=_STANDARD_75_GROUPS,
    exam_hall_tip=(
        "Mechanics (~26 marks) and Electricity (~16 marks) carry over half of Grade 11 Physics. "
        "Master SI unit conversions and Free-Body Diagrams first—they also unlock Grade 12 Rotational Dynamics."
    ),
    units=(
        RoadmapUnitBlueprint(
            unit_slug="mechanics-11",
            title="Mechanics (Kinematics, Newton's Laws, Work-Energy & Gravitation)",
            phase=1,
            marks_weight=26.0,
            teaching_hours=45,
            priority_tier="high_yield",
            paper_slots="4 MCQs · 3 Short (5m) · 1 Long (8m)",
            chapters=(
                "Physical Quantities, Dimensional Analysis & Vectors",
                "Kinematics, Equations of Motion & Projectile Motion",
                "Newton's Laws of Motion, Friction & Circular Motion",
                "Work, Energy, Power, Gravitation & Elasticity",
            ),
            must_know_focus=(
                "Equations of motion, projectile range/height proofs, and F_net = ma with friction",
                "Work-energy theorem, conservation of mechanical energy & variation of g with altitude/depth",
            ),
            examiner_traps=(
                "Using applied force instead of net resultant force (F - f) in Newton's 2nd Law numericals.",
                "Forgetting to convert grams/cm/km/h to SI units (kg, m, m/s).",
            ),
            matching_topic_slugs=("kinematics", "newtons-laws", "work-energy-power", "gravitation"),
            visual_lab_available=True,
            tutor_prompt_seed="Give me a high-yield NEB Grade 11 Mechanics revision guide covering Kinematics, Newton's Laws, Work-Energy, and Gravitation.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="electricity-11",
            title="Electricity & Electrostatics",
            phase=1,
            marks_weight=16.0,
            teaching_hours=27,
            priority_tier="high_yield",
            paper_slots="2 MCQs · 2 Short (5m) · Optional Long (8m)",
            chapters=(
                "Electric Charges, Coulomb's Law, Electric Field & Gauss's Law",
                "Electric Potential, Capacitors (Series/Parallel, Energy Stored)",
                "DC Circuits, Ohm's Law, Drift Velocity & Resistivity",
            ),
            must_know_focus=(
                "Gauss's law applications & parallel-plate capacitor energy U = 1/2 CV²",
                "Drift velocity relation I = nAv_d e & series/parallel resistor-capacitor combinations",
            ),
            examiner_traps=(
                "Mixing up series/parallel formulas for capacitors vs resistors.",
            ),
            tutor_prompt_seed="Explain NEB Grade 11 Electrostatics and Capacitors with key formulas and numerical tips.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="heat-thermo-11",
            title="Heat & Thermodynamics",
            phase=2,
            marks_weight=15.0,
            teaching_hours=26,
            priority_tier="core",
            paper_slots="2 MCQs · 1–2 Short (5m) · 1 Long (8m)",
            chapters=(
                "Thermal Expansion, Specific & Latent Heat (Calorimetry)",
                "Transfer of Heat (Conduction, Convection, Radiation, Stefan's Law)",
                "Kinetic Theory of Gases & Ideal Gas Equation",
            ),
            must_know_focus=(
                "Relation α : β : γ = 1 : 2 : 3 & calorimetry mixture numericals",
                "Kinetic theory pressure derivation P = 1/3 ρ c² & RMS velocity numericals",
            ),
            examiner_traps=(
                "Using Celsius instead of Kelvin in Stefan's law (E ∝ T^4) and gas law problems.",
            ),
            visual_lab_available=True,
            tutor_prompt_seed="Review NEB Grade 11 Heat & Kinetic Theory of Gases derivations and calorimetry numericals.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="optics-11",
            title="Geometrical Optics",
            phase=2,
            marks_weight=9.0,
            teaching_hours=15,
            priority_tier="core",
            paper_slots="2 MCQs · 1 Short (5m)",
            chapters=(
                "Reflection at Curved Mirrors, Refraction through Prisms & Total Internal Reflection",
                "Lenses (Lens Maker's Formula), Optical Instruments & Dispersion",
            ),
            must_know_focus=(
                "Lens Maker's formula derivation & prism minimum deviation μ = sin((A+δ_m)/2) / sin(A/2)",
            ),
            examiner_traps=(
                "Wrong Cartesian sign convention for concave vs convex focal lengths and virtual images.",
            ),
            tutor_prompt_seed="Walk me through NEB Grade 11 Optics: Prism minimum deviation and Lens Maker's formula.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="modern-physics-11",
            title="Modern Physics (Nucleus & Elementary Particles)",
            phase=3,
            marks_weight=9.0,
            teaching_hours=15,
            priority_tier="quick_win",
            paper_slots="1 MCQ · 1 Short (5m) · Quick Concept",
            chapters=(
                "Nuclear Physics Basics, Mass-Energy Equivalence (E = mc²), Fission & Fusion",
                "Elementary Particles, Quarks & Universe Basics",
            ),
            must_know_focus=(
                "Binding energy per nucleon curve & nuclear fission vs fusion comparison",
            ),
            examiner_traps=(
                "Forgetting 1 amu ≈ 931.5 MeV in mass-defect numericals.",
            ),
            tutor_prompt_seed="Summarize NEB Grade 11 Modern Physics: Mass defect, Binding energy, and Elementary Particles.",
        ),
    ),
)

GRADE_11_CHEMISTRY = SubjectRoadmapBlueprint(
    grade_number=11,
    subject_code="CHE-11",
    subject_name="Chemistry",
    board_exam_name="NEB Grade 11 Final Examination",
    theory_full_marks=75.0,
    practical_full_marks=25.0,
    theory_pass_marks=27.0,
    exam_duration_minutes=180,
    paper_groups=_STANDARD_75_GROUPS,
    exam_hall_tip=(
        "Stoichiometry/Mole Concept, Chemical Bonding, and Organic Hydrocarbons form the foundation for Grade 12 Chemistry."
    ),
    units=(
        RoadmapUnitBlueprint(
            unit_slug="physical-general-chem-11",
            title="General & Physical Chemistry",
            phase=1,
            marks_weight=28.0,
            teaching_hours=48,
            priority_tier="high_yield",
            paper_slots="4 MCQs · 3 Short (5m) · 1 Long (8m)",
            chapters=(
                "Foundation, Stoichiometry, Mole Concept & Limiting Reactants",
                "Atomic Structure (Bohr, Quantum Numbers, Aufbau/Hund/Pauli) & Periodic Trends",
                "Chemical Bonding (VSEPR, Hybridization, Hydrogen Bonding) & Redox Balancing",
                "States of Matter (Gas Laws) & Chemical Equilibrium (Le Chatelier's Principle)",
            ),
            must_know_focus=(
                "Limiting reagent stoichiometry & oxidation-number/ion-electron redox balancing",
                "Quantum numbers, VSEPR geometries (CH4, NH3, H2O), and Le Chatelier's shifts",
            ),
            examiner_traps=(
                "Balancing redox equations without verifying total charge equality on both sides.",
            ),
            matching_topic_slugs=(
                "mole-concept-stoichiometry",
                "atomic-structure-orbitals",
                "chemical-bonding-vsepr",
                "chemical-equilibrium",
            ),
            visual_lab_available=True,
            tutor_prompt_seed="Review NEB Grade 11 General & Physical Chemistry: Stoichiometry, Quantum Numbers, VSEPR Bonding, and Chemical Equilibrium.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="organic-chem-11",
            title="Organic Chemistry (Hydrocarbons & Aromatics)",
            phase=1,
            marks_weight=28.0,
            teaching_hours=48,
            priority_tier="high_yield",
            paper_slots="4 MCQs · 3 Short (5m) · 1 Long (8m)",
            chapters=(
                "IUPAC Nomenclature, Isomerism & Reaction Intermediates",
                "Alkanes, Alkenes (Markovnikov & Anti-Markovnikov, Ozonolysis) & Alkynes",
                "Aromatic Hydrocarbons (Benzene Structure, Hückel's Rule, Electrophilic Substitution)",
            ),
            must_know_focus=(
                "Markovnikov vs peroxide effect, ozonolysis product identification, and benzene nitration/Friedel-Crafts",
            ),
            examiner_traps=(
                "Miscounting the longest carbon chain or mis-numbering functional groups in IUPAC naming.",
            ),
            tutor_prompt_seed="Teach me NEB Grade 11 Organic Chemistry: IUPAC naming, Markovnikov's rule, Ozonolysis, and Benzene reactions.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="inorganic-chem-11",
            title="Inorganic Chemistry (Non-Metals & Metallurgy)",
            phase=2,
            marks_weight=19.0,
            teaching_hours=32,
            priority_tier="core",
            paper_slots="3 MCQs · 2 Short (5m) · 1 Long (8m)",
            chapters=(
                "Hydrogen, Oxygen, Nitrogen (Ammonia Haber Process, Nitric Acid Ostwald Process)",
                "Sulfur (Contact Process for H2SO4), Halogens & Carbon Family",
                "Metallurgical Principles & Alkali/Alkaline Earth Metals (NaOH, Na2CO3)",
            ),
            must_know_focus=(
                "Industrial manufacture flowcharts: Haber (NH3), Ostwald (HNO3), Contact (H2SO4), Solvay (Na2CO3)",
            ),
            examiner_traps=(
                "Forgetting catalyst & temperature/pressure conditions in Haber and Contact processes.",
            ),
            tutor_prompt_seed="Summarize NEB Grade 11 Inorganic industrial processes (Haber, Ostwald, Contact, Solvay) with balanced equations.",
        ),
    ),
)

GRADE_11_MATH = SubjectRoadmapBlueprint(
    grade_number=11,
    subject_code="MATH-11",
    subject_name="Mathematics",
    board_exam_name="NEB Grade 11 Final Examination",
    theory_full_marks=75.0,
    practical_full_marks=25.0,
    theory_pass_marks=27.0,
    exam_duration_minutes=180,
    paper_groups=_STANDARD_75_GROUPS,
    exam_hall_tip=(
        "Algebra (20m) and Calculus (18m) together carry over 50% of Grade 11 Mathematics and directly feed into Grade 12."
    ),
    units=(
        RoadmapUnitBlueprint(
            unit_slug="algebra-11",
            title="Algebra (Logic, Functions, Matrices & Quadratics)",
            phase=1,
            marks_weight=20.0,
            teaching_hours=35,
            priority_tier="high_yield",
            paper_slots="3 MCQs · 2 Short (5m) · 1 Long (8m)",
            chapters=(
                "Logic, Sets, Real Numbers & Functions (Domain/Range/Inverse)",
                "Quadratic Equations, Sequences & Series (AP, GP, HP)",
                "Matrices, Determinants & Complex Numbers Basics",
            ),
            must_know_focus=(
                "Quadratic discriminant/root-nature problems, determinant properties, and AP/GP/HP proofs",
            ),
            examiner_traps=(
                "Dropping extraneous solutions or forgetting domain restrictions in rational/radical functions.",
            ),
            matching_topic_slugs=("algebra",),
            tutor_prompt_seed="Review NEB Grade 11 Algebra: Quadratic equations, Functions, Sequences & Series, and Determinants.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="calculus-11",
            title="Calculus (Limits, Derivatives & Basic Integration)",
            phase=1,
            marks_weight=18.0,
            teaching_hours=32,
            priority_tier="high_yield",
            paper_slots="3 MCQs · 2 Short (5m) · 1 Long (8m)",
            chapters=(
                "Limits & Continuity of Algebraic and Trigonometric Functions",
                "Derivatives from First Principles, Chain/Product/Quotient Rules & Tangents/Normals",
                "Antiderivatives (Basic Integration & Substitution)",
            ),
            must_know_focus=(
                "First-principles derivative proofs, chain rule, and standard indefinite/definite integrals",
            ),
            examiner_traps=(
                "Applying the power rule incorrectly to composite functions without multiplying by the inner derivative.",
            ),
            matching_topic_slugs=("differentiation", "integration"),
            visual_lab_available=True,
            tutor_prompt_seed="Help me master NEB Grade 11 Calculus: Limits, Derivatives from first principles, and Basic Integration.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="trigonometry-11",
            title="Trigonometry",
            phase=2,
            marks_weight=12.0,
            teaching_hours=20,
            priority_tier="core",
            paper_slots="2 MCQs · 2 Short (5m)",
            chapters=(
                "Compound, Multiple & Sub-Multiple Angles, Transformation Formulas",
                "Trigonometric Equations & Properties of Triangles",
            ),
            must_know_focus=(
                "Conditional trigonometric identities (A + B + C = π) & general solutions of trig equations",
            ),
            examiner_traps=(
                "Writing only the principal angle instead of the general solution (nπ + ...).",
            ),
            matching_topic_slugs=("trigonometry",),
            tutor_prompt_seed="Practice NEB Grade 11 Trigonometry: conditional identities (A+B+C=π) and general trigonometric equations.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="coordinate-geometry-11",
            title="Coordinate Geometry (Lines & Circles)",
            phase=2,
            marks_weight=11.0,
            teaching_hours=18,
            priority_tier="core",
            paper_slots="1 MCQ · 2 Short (5m)",
            chapters=(
                "Straight Lines, Pair of Straight Lines (Homogeneous Equations) & Circles",
            ),
            must_know_focus=(
                "Angle between pair of straight lines & tangent/normal conditions for circles",
            ),
            examiner_traps=(
                "Sign errors in center (-g, -f) and radius √(g² + f² - c) of the general circle equation.",
            ),
            tutor_prompt_seed="Explain NEB Grade 11 Pair of Straight Lines and Circle equations with key exam formulas.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="vectors-stats-11",
            title="Vectors, Statistics & Probability",
            phase=3,
            marks_weight=14.0,
            teaching_hours=23,
            priority_tier="quick_win",
            paper_slots="2 MCQs · 1–2 Short (5m) · Optional Long",
            chapters=(
                "Vectors & Linear Dependence, Measures of Dispersion (SD/Variance) & Basic Probability",
            ),
            must_know_focus=(
                "Standard deviation & coefficient of variation tables + vector geometry proofs",
            ),
            examiner_traps=(
                "Confusing variance (σ²) with standard deviation (σ) in the final step.",
            ),
            tutor_prompt_seed="Summarize NEB Grade 11 Vectors, Standard Deviation, and Probability essentials.",
        ),
    ),
)

# ---------------------------------------------------------------------------
# GRADE 10 (SEE — SECONDARY EDUCATION EXAMINATION)
# ---------------------------------------------------------------------------

GRADE_10_SCIENCE = SubjectRoadmapBlueprint(
    grade_number=10,
    subject_code="SCI-10",
    subject_name="Science & Technology",
    board_exam_name="NEB Grade 10 SEE Board Examination",
    theory_full_marks=75.0,
    practical_full_marks=25.0,
    theory_pass_marks=27.0,
    exam_duration_minutes=180,
    paper_groups=_SEE_75_GROUPS,
    exam_hall_tip=(
        "SEE Science mixes Physics, Chemistry, and Biology in one 75-mark paper. "
        "Write clear point-wise reasons for 2-mark questions and show SI units in every numerical."
    ),
    units=(
        RoadmapUnitBlueprint(
            unit_slug="see-physics-mechanics-heat",
            title="Physics: Force, Pressure, Energy & Heat",
            phase=1,
            marks_weight=25.0,
            teaching_hours=42,
            priority_tier="high_yield",
            paper_slots="3 MCQs · 3 Very Short · 4 Short (2m) · 2–3 Long (4m)",
            chapters=(
                "Force & Gravitation (Free Fall, Weightlessness, Newton's Law of Gravitation)",
                "Pressure (Pascal's Law, Upthrust, Archimedes' Principle & Law of Floatation)",
                "Heat Energy & Specific Heat Capacity Numericals (Q = msΔT)",
            ),
            must_know_focus=(
                "Gravitation numericals F = Gm1m2/d² & acceleration due to gravity g = GM/R²",
                "Hydraulic press (F1/A1 = F2/A2), upthrust/floatation reasoning, and Q = msΔT",
            ),
            examiner_traps=(
                "Forgetting to square the distance d² in gravitation or converting km to meters.",
            ),
            matching_topic_slugs=(
                "see-force-gravitation",
                "see-pressure-archimedes",
            ),
            visual_lab_available=True,
            tutor_prompt_seed="Give me a Grade 10 SEE Science high-yield guide on Gravitation, Pascal's Law, Archimedes' Principle, and Heat numericals.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="see-physics-optics-electricity",
            title="Physics: Optics, Electricity & Magnetism",
            phase=1,
            marks_weight=18.0,
            teaching_hours=30,
            priority_tier="high_yield",
            paper_slots="2 MCQs · 2 Very Short · 3 Short (2m) · 2 Long (4m)",
            chapters=(
                "Curved Lenses, Eye Defects (Myopia/Hypermetropia) & Ray Diagrams",
                "Electricity, Domestic Wiring, Transformer & Electromagnetic Induction",
            ),
            must_know_focus=(
                "Ray diagrams for convex/concave lenses + correcting Myopia (concave) & Hypermetropia (convex)",
                "Transformer voltage-turns ratio (V1/V2 = N1/N2) & electricity bill kWh calculations",
            ),
            examiner_traps=(
                "Mixing up step-up vs step-down transformers or forgetting arrowheads on light rays.",
            ),
            matching_topic_slugs=("see-electricity-magnetism",),
            tutor_prompt_seed="Explain SEE Grade 10 Lenses, Eye Defects, and Transformer numericals clearly.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="see-chemistry-core",
            title="Chemistry: Periodic Table, Reactions, Acids-Bases & Gases",
            phase=2,
            marks_weight=18.0,
            teaching_hours=30,
            priority_tier="core",
            paper_slots="3 MCQs · 2 Very Short · 3 Short (2m) · 2 Long (4m)",
            chapters=(
                "Classification of Elements (Modern Periodic Table & Valency Trends)",
                "Chemical Reactions, Acids/Bases/Salts, Hydrocarbons & Laboratory Preparation of CO2/NH3",
            ),
            must_know_focus=(
                "Balancing chemical equations, identifying combination/decomposition/displacement reactions",
                "Lab preparation diagrams & properties of Carbon Dioxide (CO2) and Ammonia (NH3)",
            ),
            examiner_traps=(
                "Writing unbalanced equations or omitting downward/upward displacement of air in gas collection.",
            ),
            matching_topic_slugs=("see-acids-bases-salts",),
            tutor_prompt_seed="Summarize SEE Grade 10 Chemistry: Modern Periodic Table trends, Acids/Bases, and CO2/NH3 lab preparation.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="see-biology-earth",
            title="Biology & Astronomy: Heredity, Life Processes & Universe",
            phase=3,
            marks_weight=14.0,
            teaching_hours=26,
            priority_tier="quick_win",
            paper_slots="2 MCQs · 2 Very Short · 4 Short (2m) · 1 Long (4m)",
            chapters=(
                "Classification of Living Beings, Honey Bee, Nervous/Glandular System & Blood Circulation",
                "Cell Division (Mitosis/Meiosis), Heredity (Mendel) & Universe/Climate Change",
            ),
            must_know_focus=(
                "Mendel's monohybrid cross Punnett squares & Mitosis vs Meiosis comparison table",
                "Human heart blood flow & greenhouse effect/climate adaptation in Nepal",
            ),
            examiner_traps=(
                "Confusing genotype ratio (1:2:1) with phenotype ratio (3:1) in Mendel's F2 generation.",
            ),
            tutor_prompt_seed="Review SEE Grade 10 Biology: Mitosis vs Meiosis, Mendel's Monohybrid Cross, and Blood Circulation.",
        ),
    ),
)

GRADE_10_MATH = SubjectRoadmapBlueprint(
    grade_number=10,
    subject_code="MATH-10",
    subject_name="Compulsory Mathematics",
    board_exam_name="NEB Grade 10 SEE Board Examination",
    theory_full_marks=75.0,
    practical_full_marks=25.0,
    theory_pass_marks=27.0,
    exam_duration_minutes=180,
    paper_groups=_SEE_75_GROUPS,
    exam_hall_tip=(
        "Sets, Compound Interest, Mensuration, and Circle Theorems are highly predictable in SEE Math—practice full worked steps."
    ),
    units=(
        RoadmapUnitBlueprint(
            unit_slug="see-algebra-sets",
            title="Sets, Algebra & Indices/Equations",
            phase=1,
            marks_weight=24.0,
            teaching_hours=40,
            priority_tier="high_yield",
            paper_slots="3 MCQs · 3 Short · 3 Long (4m)",
            chapters=(
                "Cardinality of Sets (3-Set Venn Diagrams)",
                "HCF/LCM, Simplification of Rational Expressions, Indices, Surds & Quadratic Word Problems",
            ),
            must_know_focus=(
                "3-set Venn diagram cardinality problems & quadratic word problems (age/digits/area)",
            ),
            examiner_traps=(
                "Forgetting to verify radical solutions back in the original equation.",
            ),
            tutor_prompt_seed="Practice SEE Grade 10 3-set Venn diagram problems and Quadratic word problems step by step.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="see-arithmetic-mensuration",
            title="Arithmetic (Compound Interest) & Mensuration",
            phase=1,
            marks_weight=23.0,
            teaching_hours=38,
            priority_tier="high_yield",
            paper_slots="3 MCQs · 4 Short · 2 Long (4m)",
            chapters=(
                "Compound Interest, Population Growth & Depreciation, Money Exchange",
                "Area & Volume of Combined Solids (Prism, Pyramid, Cone, Cylinder, Sphere)",
            ),
            must_know_focus=(
                "Half-yearly vs annual compound interest comparison & combined solid surface area/volume",
            ),
            examiner_traps=(
                "Double-counting the shared base area when finding Total Surface Area of combined solids.",
            ),
            tutor_prompt_seed="Show me SEE Grade 10 Compound Interest and Combined Solid Mensuration (Cone + Cylinder) worked examples.",
        ),
        RoadmapUnitBlueprint(
            unit_slug="see-geometry-trig-stats",
            title="Geometry (Triangles & Circles), Trigonometry & Statistics",
            phase=2,
            marks_weight=28.0,
            teaching_hours=50,
            priority_tier="core",
            paper_slots="4 MCQs · 7 Short · 2 Long (4m)",
            chapters=(
                "Area of Triangles/Parallelograms & Cyclic Quadrilateral / Circle Theorems",
                "Height & Distance (Angles of Elevation/Depression), Quartiles/Median & Probability Trees",
            ),
            must_know_focus=(
                "Experimental & theoretical proofs of Circle theorems (central vs inscribed angle)",
                "Height & distance right-triangle diagrams + median/quartile from continuous frequency tables",
            ),
            examiner_traps=(
                "Skipping the 'Given / To Prove / Construction' structure in geometry theorems.",
            ),
            tutor_prompt_seed="Review SEE Grade 10 Circle Theorems, Height & Distance, and Continuous Series Median/Quartiles.",
        ),
    ),
)

ROADMAP_BLUEPRINTS_BY_GRADE: dict[int, tuple[SubjectRoadmapBlueprint, ...]] = {
    12: (
        GRADE_12_PHYSICS,
        GRADE_12_CHEMISTRY,
        GRADE_12_MATH,
        GRADE_12_BIOLOGY,
        GRADE_12_CS,
    ),
    11: (
        GRADE_11_PHYSICS,
        GRADE_11_CHEMISTRY,
        GRADE_11_MATH,
    ),
    10: (
        GRADE_10_SCIENCE,
        GRADE_10_MATH,
    ),
}

SUPPORTED_ROADMAP_GRADES: tuple[int, ...] = (10, 11, 12)


def get_grade_blueprints(grade_number: int) -> tuple[SubjectRoadmapBlueprint, ...]:
    """Return subject blueprints for the requested grade (defaults to Grade 12 for unsupported grades)."""
    if grade_number in ROADMAP_BLUEPRINTS_BY_GRADE:
        return ROADMAP_BLUEPRINTS_BY_GRADE[grade_number]
    if grade_number <= 10:
        return ROADMAP_BLUEPRINTS_BY_GRADE[10]
    return ROADMAP_BLUEPRINTS_BY_GRADE[12]


def find_subject_blueprint(
    grade_number: int, subject_code: str
) -> SubjectRoadmapBlueprint | None:
    code_upper = subject_code.strip().upper()
    for bp in get_grade_blueprints(grade_number):
        if bp.subject_code == code_upper:
            return bp
    return None


def compute_unit_effective_mastery(
    *,
    status: str,
    quiz_accuracy: float | None = None,
) -> float:
    """Fuse self-tracked milestone status with live quiz accuracy (0.0..1.0)."""
    status_score = STATUS_MASTERY_WEIGHT.get(status, 0.0)
    if quiz_accuracy is None:
        return status_score
    quiz_frac = max(0.0, min(1.0, quiz_accuracy / 100.0))
    if status == "not_started":
        return round(quiz_frac * 0.7, 4)
    return round(status_score * 0.55 + quiz_frac * 0.45, 4)


def compute_unit_roi_score(
    *,
    marks_weight: float,
    effective_mastery: float,
    is_weak_in_quizzes: bool = False,
) -> float:
    """Higher score = higher marks gained per hour of study right now."""
    remaining = max(0.0, 1.0 - effective_mastery)
    weakness_boost = 1.35 if is_weak_in_quizzes else 1.0
    return round(marks_weight * remaining * weakness_boost, 2)


def build_adaptive_phase_windows(days_left: int) -> list[PhasePlanWindow]:
    """Deterministically divide days_left (7..180) into 4 structured NEB exam phases."""
    total = max(7, min(180, days_left))
    p4_len = max(2, min(7, round(total * 0.2)))
    remaining = total - p4_len
    p1_len = max(2, round(remaining * 0.42))
    p2_len = max(2, round(remaining * 0.36))
    p3_len = max(1, remaining - p1_len - p2_len)

    d1_end = p1_len
    d2_end = d1_end + p2_len
    d3_end = d2_end + p3_len

    return [
        PhasePlanWindow(
            phase_number=1,
            title="Phase 1: High-Yield Scoring Engine",
            subtitle="Lock down the highest-mark units and fix prerequisite gaps first.",
            day_start=1,
            day_end=d1_end,
            focus_badge="Highest ROI",
        ),
        PhasePlanWindow(
            phase_number=2,
            title="Phase 2: Core Derivations, Numericals & Reactions",
            subtitle="Build Group B (5-mark) and Group C (8-mark) step-marking accuracy.",
            day_start=d1_end + 1,
            day_end=d2_end,
            focus_badge="Group B & C",
        ),
        PhasePlanWindow(
            phase_number=3,
            title="Phase 3: Quick-Win Units & Timed Paper Drills",
            subtitle="Finish remaining chapters and practice strict 3-hour exam pacing.",
            day_start=d2_end + 1,
            day_end=d3_end,
            focus_badge="Exam Pacing",
        ),
        PhasePlanWindow(
            phase_number=4,
            title="Phase 4: Final Formula Recall & Full Mock Sets",
            subtitle="Rapid formula sheets, mistake logs, and timed NEB Old-is-Gold papers.",
            day_start=min(total, d3_end + 1),
            day_end=total,
            focus_badge="Final Sprint",
        ),
    ]

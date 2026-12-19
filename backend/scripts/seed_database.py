"""Idempotent database seed script for NEB curriculum grades, subjects, chapters, topics, and objectives."""

import asyncio
import sys
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings  # noqa: E402
from app.db.models.curriculum import (  # noqa: E402
    Chapter,
    CurriculumGrade,
    LearningObjective,
    Subject,
    Topic,
)
from app.db.session import dispose_db, get_session_factory, init_db  # noqa: E402

GRADES_DATA = [
    {
        "code": "grade-9",
        "name": "Grade 9",
        "grade_number": 9,
        "description": "Secondary Level Grade 9 (NEB/CDC curriculum foundation).",
        "available_streams": ["general"],
    },
    {
        "code": "grade-10",
        "name": "Grade 10 (SEE)",
        "grade_number": 10,
        "description": "Secondary Education Examination (SEE) preparation level.",
        "available_streams": ["general"],
    },
    {
        "code": "grade-11",
        "name": "Grade 11",
        "grade_number": 11,
        "description": "NEB Higher Secondary Grade 11 across major academic streams.",
        "available_streams": ["science", "management", "humanities", "education", "law"],
    },
    {
        "code": "grade-12",
        "name": "Grade 12",
        "grade_number": 12,
        "description": "NEB Grade 12 Board Examination level.",
        "available_streams": ["science", "management", "humanities", "education", "law"],
    },
]

SUBJECTS_DATA = [
    # Grade 10
    (
        10,
        "SCI-10",
        "Science & Technology",
        "general",
        True,
        "Integrated Physics, Chemistry, and Biology.",
    ),
    (10, "MATH-10", "Compulsory Mathematics", "general", True, "SEE core mathematics."),
    # Grade 11 Science
    (
        11,
        "PHY-11",
        "Physics",
        "science",
        False,
        "Mechanics, Heat, Optics, Electrostatics, and Modern Physics.",
    ),
    (
        11,
        "CHE-11",
        "Chemistry",
        "science",
        False,
        "General, Physical, Inorganic, and Organic Chemistry.",
    ),
    (
        11,
        "MATH-11",
        "Mathematics",
        "science",
        False,
        "Algebra, Trigonometry, Analytic Geometry, and Calculus.",
    ),
    (
        11,
        "CS-11",
        "Computer Science",
        "science",
        False,
        "Computer Systems, Programming in C, and Web Technology.",
    ),
    # Grade 11 Management
    (
        11,
        "ACC-11",
        "Accountancy",
        "management",
        False,
        "Financial accounting fundamentals and journal/ledger entries.",
    ),
    (
        11,
        "ECO-11",
        "Economics",
        "management",
        False,
        "Microeconomics, demand-supply, and national income.",
    ),
    # Grade 12 Science
    (
        12,
        "PHY-12",
        "Physics",
        "science",
        False,
        "Electricity & Magnetism, Modern Physics, Wave & Optics, Rotational Dynamics, Thermodynamics.",
    ),
    (
        12,
        "CHE-12",
        "Chemistry",
        "science",
        False,
        "Organic Name Reactions, Physical Chemistry Numericals, Heavy Metals, and Applied Chemistry.",
    ),
    (
        12,
        "MATH-12",
        "Mathematics",
        "science",
        False,
        "Algebra, Calculus, Differential Equations, Conic Sections, Vectors, Probability, and Computational Methods.",
    ),
    (
        12,
        "BIO-12",
        "Biology",
        "science",
        False,
        "Botany (Genetics, Plant Physiology, Biotechnology) and Zoology (Human Physiology, Evolution, Applied Biology).",
    ),
    (
        12,
        "CS-12",
        "Computer Science",
        "science",
        False,
        "DBMS & Normalization, Data Communication & Networking, Web Tech II (JS/PHP), C Programming, and OOP.",
    ),
]

# Structure: (grade_num, subject_code, chapter_num, chapter_title, description, topics)
# Each topic: (slug, title, description, prereq_slugs, objectives)
CHAPTERS_DATA = [
    (
        11,
        "PHY-11",
        1,
        "Mechanics",
        "Kinematics, Newton's Laws of Motion, Work/Energy/Power, and Gravitation.",
        [
            (
                "kinematics",
                "Kinematics and Equations of Motion",
                "Displacement, velocity, uniform acceleration, and equations of linear motion.",
                [],
                [
                    (
                        "PHY11-KIN-1",
                        "Distinguish scalar and vector motion quantities.",
                        "understand",
                    ),
                    (
                        "PHY11-KIN-2",
                        "Apply equations of motion for uniformly accelerated bodies.",
                        "apply",
                    ),
                ],
            ),
            (
                "newtons-laws",
                "Newton's Laws of Motion",
                "Inertia, linear momentum, F_net = ma, and action-reaction pairs.",
                ["kinematics"],
                [
                    (
                        "PHY11-NLM-1",
                        "State and explain Newton's three laws of motion using momentum.",
                        "understand",
                    ),
                    (
                        "PHY11-NLM-2",
                        "Solve numerical problems using F_net = m*a with correct SI units.",
                        "apply",
                    ),
                ],
            ),
            (
                "work-energy-power",
                "Work, Energy, and Power",
                "Work-energy theorem, kinetic and potential energy conservation, and power.",
                ["newtons-laws"],
                [
                    (
                        "PHY11-WEP-1",
                        "Apply the work-energy theorem to linear motion problems.",
                        "apply",
                    ),
                    (
                        "PHY11-WEP-2",
                        "Calculate mechanical energy conservation and power in SI units.",
                        "apply",
                    ),
                ],
            ),
            (
                "gravitation",
                "Gravitation",
                "Universal law of gravitation, variation of g with altitude, and orbital motion basics.",
                ["newtons-laws"],
                [
                    (
                        "PHY11-GRV-1",
                        "Apply Newton's law of universal gravitation to point masses.",
                        "apply",
                    ),
                ],
            ),
        ],
    ),
    (
        11,
        "MATH-11",
        1,
        "Algebra and Trigonometry",
        "Foundational algebra, quadratic equations, and trigonometric identities.",
        [
            (
                "algebra",
                "Algebra",
                "Quadratic equations, discriminant analysis, indices, and factorization.",
                [],
                [
                    (
                        "MATH11-ALG-1",
                        "Solve quadratic equations and classify roots using the discriminant.",
                        "apply",
                    ),
                ],
            ),
            (
                "trigonometry",
                "Trigonometry",
                "Trigonometric ratios, fundamental identities, and standard angle evaluations.",
                ["algebra"],
                [
                    (
                        "MATH11-TRG-1",
                        "Apply fundamental trigonometric identities to simplify expressions.",
                        "apply",
                    ),
                ],
            ),
        ],
    ),
    (
        11,
        "MATH-11",
        2,
        "Calculus",
        "Limits, differentiation rules, and introductory integration.",
        [
            (
                "differentiation",
                "Differentiation",
                "Power, product, quotient, and chain rules with physical rate-of-change applications.",
                ["algebra", "trigonometry"],
                [
                    (
                        "MATH11-DIF-1",
                        "Differentiate polynomial and composite functions accurately.",
                        "apply",
                    ),
                ],
            ),
            (
                "integration",
                "Integration",
                "Antiderivatives, power rule of integration, substitution basics, and definite integrals.",
                ["algebra", "differentiation"],
                [
                    (
                        "MATH11-INT-1",
                        "Evaluate indefinite integrals including the constant of integration + C.",
                        "apply",
                    ),
                ],
            ),
        ],
    ),
    (
        11,
        "CHE-11",
        1,
        "Foundations of Chemistry",
        "Stoichiometry, mole concept, atomic structure, chemical bonding, and equilibrium basics.",
        [
            (
                "stoichiometry-mole-concept",
                "Stoichiometry and Mole Concept",
                "Molar mass, Avogadro's number, limiting reagents, percentage composition, and empirical formulas.",
                [],
                [
                    (
                        "CHE11-STO-1",
                        "Convert between mass, moles, particles, and STP gas volumes using SI units.",
                        "apply",
                    ),
                    (
                        "CHE11-STO-2",
                        "Identify limiting reagents and compute theoretical yield in balanced reactions.",
                        "apply",
                    ),
                ],
            ),
            (
                "atomic-structure",
                "Atomic Structure and Quantum Numbers",
                "Bohr model limits, Heisenberg uncertainty principle, orbitals, and the four quantum numbers.",
                ["stoichiometry-mole-concept"],
                [
                    (
                        "CHE11-ATM-1",
                        "Assign valid quantum numbers and write electronic configurations using Aufbau and Hund's rules.",
                        "understand",
                    ),
                ],
            ),
            (
                "chemical-bonding",
                "Chemical Bonding and Molecular Geometry",
                "Ionic, covalent, and coordinate bonds, VSEPR theory, hybridization, and hydrogen bonding.",
                ["atomic-structure"],
                [
                    (
                        "CHE11-BND-1",
                        "Predict molecular shapes and bond angles using VSEPR theory and hybridization.",
                        "apply",
                    ),
                ],
            ),
            (
                "chemical-equilibrium",
                "States of Matter and Chemical Equilibrium",
                "Ideal gas law, Dalton's partial pressure law, Kp/Kc relations, and Le Chatelier's principle.",
                ["stoichiometry-mole-concept", "chemical-bonding"],
                [
                    (
                        "CHE11-EQM-1",
                        "Apply ideal gas calculations and Le Chatelier's principle to predict equilibrium shifts.",
                        "apply",
                    ),
                ],
            ),
        ],
    ),
    (
        10,
        "SCI-10",
        1,
        "Force, Pressure, and Energy",
        "Core SEE Science concepts covering gravitation, fluid pressure, electricity, and acid-base chemistry.",
        [
            (
                "see-force-gravitation",
                "Force and Gravitation",
                "Universal law of gravitation, free fall, weightlessness, and mass vs weight.",
                [],
                [
                    (
                        "SCI10-FOR-1",
                        "Apply Newton's universal law of gravitation and distinguish mass from weight.",
                        "apply",
                    ),
                ],
            ),
            (
                "see-pressure-archimedes",
                "Pressure and Archimedes' Principle",
                "Liquid pressure, Pascal's law, hydraulic press, upthrust, and law of floatation.",
                ["see-force-gravitation"],
                [
                    (
                        "SCI10-PRS-1",
                        "Solve numerical problems using Pascal's law and Archimedes' principle.",
                        "apply",
                    ),
                ],
            ),
            (
                "see-electricity-magnetism",
                "Electricity and Magnetism",
                "Ohm's law, series and parallel circuits, electrical power, kilowatt-hour billing, and transformers.",
                [],
                [
                    (
                        "SCI10-ELM-1",
                        "Calculate electrical power, household energy consumption in units, and transformer ratios.",
                        "apply",
                    ),
                ],
            ),
            (
                "see-acids-bases-salts",
                "Acids, Bases, and Salts",
                "pH scale, indicators, neutralization reactions, and everyday chemical salts.",
                [],
                [
                    (
                        "SCI10-ABS-1",
                        "Classify substances using the pH scale and write balanced neutralization reactions.",
                        "understand",
                    ),
                ],
            ),
        ],
    ),
    # Grade 12 Science — Physics (PHY-12)
    (
        12,
        "PHY-12",
        1,
        "Electricity, Magnetism & Modern Physics",
        "High-yield NEB Grade 12 Physics core units covering 40/75 theory marks.",
        [
            (
                "electromagnetism-circuits",
                "Electrical Circuits & Electromagnetic Induction",
                "Kirchhoff's laws, Potentiometer, Biot-Savart law, Ampere's law, Faraday/Lenz laws, and Transformers.",
                [],
                [
                    (
                        "PHY12-ELM-1",
                        "Apply Kirchhoff's laws and potentiometer principles to solve DC circuit problems.",
                        "apply",
                    ),
                ],
            ),
            (
                "ac-circuits-resonance",
                "Alternating Currents & LCR Resonance",
                "RMS values, reactance, impedance phasor diagrams, series LCR resonance, and power factor.",
                ["electromagnetism-circuits"],
                [
                    (
                        "PHY12-ACR-1",
                        "Derive impedance and resonant frequency for series LCR circuits with phasor diagrams.",
                        "apply",
                    ),
                ],
            ),
            (
                "photoelectric-modern-physics",
                "Photoelectric Effect, Bohr Model & Semiconductors",
                "Millikan's oil drop, Einstein's photoelectric equation, Bohr hydrogen spectrum, and PN/Zener diodes.",
                [],
                [
                    (
                        "PHY12-MOD-1",
                        "Solve photoelectric numericals in SI units and explain threshold frequency and stopping potential.",
                        "apply",
                    ),
                ],
            ),
            (
                "radioactivity-nuclear",
                "Radioactivity & Nuclear Reactions",
                "Radioactive decay law, half-life, decay constant, mass defect, and binding energy.",
                ["photoelectric-modern-physics"],
                [
                    (
                        "PHY12-NUC-1",
                        "Apply the exponential radioactive decay law and half-life equations to nuclear problems.",
                        "apply",
                    ),
                ],
            ),
        ],
    ),
    (
        12,
        "PHY-12",
        2,
        "Mechanics, Waves, Optics & Thermodynamics",
        "Rotational Dynamics, SHM, Wave Optics, and Laws of Thermodynamics.",
        [
            (
                "rotational-dynamics",
                "Rotational Dynamics",
                "Moment of inertia, torque, rotational kinetic energy, and conservation of angular momentum.",
                [],
                [
                    (
                        "PHY12-ROT-1",
                        "Apply torque and angular momentum conservation to rotating rigid bodies.",
                        "apply",
                    ),
                ],
            ),
            (
                "simple-harmonic-motion",
                "Periodic Motion (SHM) & Fluid Statics",
                "SHM equations, simple pendulum, spring-mass system, surface tension, viscosity, and Bernoulli's theorem.",
                ["rotational-dynamics"],
                [
                    (
                        "PHY12-SHM-1",
                        "Derive the time period of a simple pendulum and analyze SHM energy conservation.",
                        "apply",
                    ),
                ],
            ),
            (
                "wave-optics-interference",
                "Wave Motion, Interference & Diffraction",
                "Organ pipes, Doppler effect, Young's double slit fringe width, diffraction grating, and Brewster's law.",
                ["simple-harmonic-motion"],
                [
                    (
                        "PHY12-OPT-1",
                        "Derive Young's double slit fringe width and solve diffraction grating numericals.",
                        "apply",
                    ),
                ],
            ),
            (
                "thermodynamics-laws",
                "First & Second Laws of Thermodynamics",
                "Isothermal/adiabatic work, Cp - Cv = R, Carnot heat engine efficiency, and entropy.",
                [],
                [
                    (
                        "PHY12-THM-1",
                        "Compute Carnot engine efficiency in Kelvin and derive work done in isothermal/adiabatic processes.",
                        "apply",
                    ),
                ],
            ),
        ],
    ),
    # Grade 12 Science — Chemistry (CHE-12)
    (
        12,
        "CHE-12",
        1,
        "Physical, Organic & Inorganic Board Core",
        "High-yield Grade 12 Chemistry numericals, name reactions, and heavy-metal metallurgy.",
        [
            (
                "volumetric-ionic-equilibrium",
                "Volumetric Analysis & Ionic Equilibrium",
                "Normality/molarity titrations, pH/pOH, buffer solutions, solubility product, and common-ion effect.",
                [],
                [
                    (
                        "CHE12-VOL-1",
                        "Solve volumetric titration numericals and calculate pH of acids, bases, and buffer solutions.",
                        "apply",
                    ),
                ],
            ),
            (
                "chemical-kinetics-electrochem",
                "Chemical Kinetics, Thermodynamics & Electrochemistry",
                "Order of reaction, first-order half-life, Hess's law, Gibbs free energy, and Nernst equation.",
                ["volumetric-ionic-equilibrium"],
                [
                    (
                        "CHE12-KIN-1",
                        "Calculate first-order rate constants, half-lives, and cell potentials using the Nernst equation.",
                        "apply",
                    ),
                ],
            ),
            (
                "organic-name-reactions",
                "Organic Chemistry: Name Reactions & Distinction Tests",
                "SN1/SN2 haloalkanes, Victor Meyer test, Reimer-Tiemann, Aldol, Cannizzaro, and Grignard conversions.",
                [],
                [
                    (
                        "CHE12-ORG-1",
                        "Predict organic conversion pathways and distinguish functional groups using standard lab tests.",
                        "apply",
                    ),
                ],
            ),
            (
                "transition-heavy-metals",
                "Transition Metals & Heavy Metal Metallurgy",
                "Properties of d-block elements and extraction of Copper, Iron, Zinc, Mercury, and Silver.",
                [],
                [
                    (
                        "CHE12-INO-1",
                        "Write balanced extraction reactions for Copper and Iron and explain transition metal characteristics.",
                        "understand",
                    ),
                ],
            ),
        ],
    ),
    # Grade 12 Science — Mathematics (MATH-12)
    (
        12,
        "MATH-12",
        1,
        "Algebra, Calculus & Analytic Geometry",
        "Core NEB Grade 12 Mathematics covering Algebra, Calculus, Conics, and Vectors.",
        [
            (
                "complex-de-moivre",
                "Complex Numbers & De Moivre's Theorem",
                "Polar representation, De Moivre's theorem, nth roots, cube roots of unity, and Binomial theorem.",
                [],
                [
                    (
                        "MATH12-ALG-1",
                        "Apply De Moivre's theorem and cube roots of unity to simplify complex algebraic expressions.",
                        "apply",
                    ),
                ],
            ),
            (
                "matrices-cramers-rule",
                "Matrices, Determinants & Cramer's Rule",
                "Inverse matrix method, row-equivalent transformations, and Cramer's rule for 3-variable systems.",
                ["complex-de-moivre"],
                [
                    (
                        "MATH12-MAT-1",
                        "Solve systems of linear equations in three variables using Cramer's rule and matrix inversion.",
                        "apply",
                    ),
                ],
            ),
            (
                "integration-methods-12",
                "Integration Methods & Definite Integrals",
                "Substitution, integration by parts, partial fractions, and area under curves.",
                [],
                [
                    (
                        "MATH12-INT-1",
                        "Evaluate indefinite and definite integrals using substitution, parts, and partial fractions.",
                        "apply",
                    ),
                ],
            ),
            (
                "differential-equations-12",
                "First-Order Differential Equations",
                "Variable separable, homogeneous, and linear differential equations using integrating factors.",
                ["integration-methods-12"],
                [
                    (
                        "MATH12-DEQ-1",
                        "Solve first-order differential equations by separation of variables and integrating factors.",
                        "apply",
                    ),
                ],
            ),
            (
                "conic-sections-vectors",
                "Conic Sections & 3D Vectors",
                "Standard equations of Parabola, Ellipse, Hyperbola, and scalar/vector triple products.",
                [],
                [
                    (
                        "MATH12-GEO-1",
                        "Analyze conic sections and apply dot and cross products to 3D geometric proofs.",
                        "apply",
                    ),
                ],
            ),
        ],
    ),
    # Grade 12 Science — Biology (BIO-12)
    (
        12,
        "BIO-12",
        1,
        "Botany & Zoology Board Essentials",
        "High-yield Grade 12 Human Physiology, Genetics, and Biotechnology.",
        [
            (
                "human-physiology-systems",
                "Human Physiology & Health",
                "Circulatory, excretory (nephron), nervous, endocrine, respiratory, and reproductive systems.",
                [],
                [
                    (
                        "BIO12-ZOO-1",
                        "Explain human physiological mechanisms with labelled anatomical diagrams.",
                        "understand",
                    ),
                ],
            ),
            (
                "genetics-biotechnology",
                "Genetics, DNA Replication & Biotechnology",
                "DNA/RNA structure, Mendel's laws, crossing over, recombinant DNA technology, and PCR.",
                [],
                [
                    (
                        "BIO12-BOT-1",
                        "Analyze Mendelian inheritance patterns and describe recombinant DNA steps.",
                        "apply",
                    ),
                ],
            ),
        ],
    ),
    # Grade 12 Science — Computer Science (CS-12)
    (
        12,
        "CS-12",
        1,
        "DBMS, Networking & C Programming",
        "High-yield Grade 12 Computer Science (Com. 428) theory core.",
        [
            (
                "networking-osi-dbms",
                "Networking (OSI Model) & DBMS Normalization",
                "OSI 7 layers, network topologies, SQL DDL/DML, and 1NF/2NF/3NF normalization.",
                [],
                [
                    (
                        "CS12-NET-1",
                        "Normalize relational schemas to 3NF and explain OSI layer responsibilities.",
                        "apply",
                    ),
                ],
            ),
            (
                "c-structures-file-handling",
                "C Programming: Structures, Pointers & File Handling",
                "User-defined functions, arrays of structures, pointers, and FILE pointer I/O in C.",
                [],
                [
                    (
                        "CS12-CPG-1",
                        "Write error-free C programs using structures and file handling for record management.",
                        "apply",
                    ),
                ],
            ),
        ],
    ),
]


async def seed_curriculum(session: AsyncSession) -> dict[str, int]:
    """Idempotently seed NEB curriculum tables and return counts of newly created records."""
    created = {"grades": 0, "subjects": 0, "chapters": 0, "topics": 0, "objectives": 0}
    grade_by_num: dict[int, CurriculumGrade] = {}

    for g_data in GRADES_DATA:
        res = await session.execute(
            select(CurriculumGrade).where(CurriculumGrade.grade_number == g_data["grade_number"])
        )
        grade = res.scalar_one_or_none()
        if grade is None:
            grade = CurriculumGrade(**g_data)
            session.add(grade)
            await session.flush()
            created["grades"] += 1
        grade_by_num[g_data["grade_number"]] = grade

    subject_by_key: dict[tuple[int, str], Subject] = {}
    for grade_num, code, name, stream, is_comp, desc in SUBJECTS_DATA:
        grade = grade_by_num[grade_num]
        res = await session.execute(
            select(Subject).where(Subject.grade_id == grade.id, Subject.code == code)
        )
        subject = res.scalar_one_or_none()
        if subject is None:
            subject = Subject(
                grade_id=grade.id,
                code=code,
                name=name,
                stream=stream,
                is_compulsory=is_comp,
                description=desc,
            )
            session.add(subject)
            await session.flush()
            created["subjects"] += 1
        subject_by_key[(grade_num, code)] = subject

    # Pass 1: create chapters, topics, and learning objectives; collect slug -> topic ID map.
    topic_by_slug: dict[str, Topic] = {}
    prereq_links: list[tuple[Topic, list[str]]] = []

    for grade_num, subj_code, ch_num, ch_title, ch_desc, topics in CHAPTERS_DATA:
        subject = subject_by_key[(grade_num, subj_code)]
        res = await session.execute(
            select(Chapter).where(
                Chapter.subject_id == subject.id, Chapter.chapter_number == ch_num
            )
        )
        chapter = res.scalar_one_or_none()
        if chapter is None:
            chapter = Chapter(
                subject_id=subject.id,
                chapter_number=ch_num,
                title=ch_title,
                description=ch_desc,
            )
            session.add(chapter)
            await session.flush()
            created["chapters"] += 1

        for order_idx, (slug, title, desc, prereq_slugs, objectives) in enumerate(topics, start=1):
            t_res = await session.execute(
                select(Topic).where(Topic.chapter_id == chapter.id, Topic.slug == slug)
            )
            topic = t_res.scalar_one_or_none()
            if topic is None:
                topic = Topic(
                    chapter_id=chapter.id,
                    slug=slug,
                    title=title,
                    description=desc,
                    display_order=order_idx,
                    prerequisite_topic_ids=[],
                )
                session.add(topic)
                await session.flush()
                created["topics"] += 1
            topic_by_slug[slug] = topic
            prereq_links.append((topic, prereq_slugs))

            for obj_code, obj_stmt, bloom in objectives:
                o_res = await session.execute(
                    select(LearningObjective).where(
                        LearningObjective.topic_id == topic.id,
                        LearningObjective.code == obj_code,
                    )
                )
                if o_res.scalar_one_or_none() is None:
                    session.add(
                        LearningObjective(
                            topic_id=topic.id,
                            code=obj_code,
                            statement=obj_stmt,
                            bloom_level=bloom,
                        )
                    )
                    created["objectives"] += 1

    # Pass 2: resolve prerequisite topic slugs into UUID strings.
    for topic, prereq_slugs in prereq_links:
        resolved = [str(topic_by_slug[s].id) for s in prereq_slugs if s in topic_by_slug]
        if topic.prerequisite_topic_ids != resolved:
            topic.prerequisite_topic_ids = resolved

    await session.commit()
    return created


async def main() -> None:
    settings = get_settings()
    init_db(settings)
    try:
        session_factory = get_session_factory()
        async with session_factory() as session:
            counts = await seed_curriculum(session)
        print("Database seed complete:", counts)
    finally:
        await dispose_db()


if __name__ == "__main__":
    asyncio.run(main())

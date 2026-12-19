# Grade 11 Chemistry — Foundations of Chemistry Open Study Notes (Demo Dataset)

Source notice: Original open educational study notes authored for Gyaana hackathon demonstration and testing. These are NOT copyrighted NEB textbook extracts and carry no official textbook page citations.

## Stoichiometry and Mole Concept

One mole (`1 mol`) of any substance contains Avogadro's number of elementary entities: `N_A = 6.022e23 mol^-1`.
Core quantitative relations:
- Number of moles: `n = m / M` (where `m` is mass in `g`, `M` is molar mass in `g/mol`).
- Number of particles: `N = n * N_A`.
- Molar volume of an ideal gas at STP (`273.15 K`, `1 atm`): `22.4 L/mol` (or `24.0 L/mol` at RTP).
- Molarity: `Molarity = n_solute / V_solution(L)`.

Limiting Reagent: In a balanced chemical equation, the reactant that is completely consumed first limits the maximum (theoretical) amount of product formed. Always convert given masses to moles and divide each by its stoichiometric coefficient to identify the limiting reagent.

Everyday Nepali example: In cement production in Hetauda or Udayapur, limestone (`CaCO3`) decomposes on heating: `CaCO3(s) -> CaO(s) + CO2(g)`. Calculating `CaO` yield from a given mass of limestone directly uses mole ratios (`1 mol CaCO3 : 1 mol CaO`).

Common exam mistakes:
1. Comparing raw masses instead of moles to pick the limiting reagent.
2. Forgetting to balance the chemical equation before applying mole ratios.
3. Mixing milliliters (`mL`) and liters (`L`) when computing molarity or gas volume.

## Atomic Structure and Quantum Numbers

Bohr's atomic model explains the line spectrum of hydrogen-like species with energy levels `E_n = -13.6 / n^2 eV`, but fails to explain multi-electron spectra, the Zeeman effect, and the dual wave-particle nature of electrons.

Heisenberg's Uncertainty Principle: It is impossible to determine simultaneously both the exact position (`delta_x`) and exact momentum (`delta_p`) of a microscopic particle: `delta_x * delta_p >= h / (4 * pi)`.

The four quantum numbers describe an electron in an orbital:
- Principal quantum number `n` (`1, 2, 3, ...`): main shell and energy level.
- Azimuthal quantum number `l` (`0` to `n - 1`): subshell shape (`s=0, p=1, d=2, f=3`).
- Magnetic quantum number `m_l` (`-l` to `+l`): orbital orientation in space.
- Spin quantum number `m_s` (`+1/2` or `-1/2`): electron spin direction.

Electronic configuration rules:
- Aufbau Principle: fill lowest `(n + l)` subshells first.
- Pauli Exclusion Principle: no two electrons in the same atom share all four identical quantum numbers.
- Hund's Rule of Maximum Multiplicity: pair electrons in degenerate orbitals only after each has one parallel-spin electron.

Note on exceptions: Chromium (`Cr`, Z=24) is `[Ar] 3d^5 4s^1` and Copper (`Cu`, Z=29) is `[Ar] 3d^10 4s^1` due to extra stability of half-filled and fully-filled `d`-subshells.

## Chemical Bonding and Molecular Geometry

Chemical bonds form to lower potential energy and achieve stable valence configurations:
- Ionic (electrovalent) bond: complete transfer of electrons (e.g., `NaCl`).
- Covalent bond: mutual sharing of electron pairs (e.g., `CH4`, `H2O`, `CO2`).
- Coordinate (dative) bond: shared pair donated by one atom only (e.g., `NH4+`, `O3`).

VSEPR Theory: Electron pairs around a central atom repel each other and arrange as far apart as possible. Repulsion order is: `lone pair-lone pair > lone pair-bond pair > bond pair-bond pair`.
- `CH4` (`sp^3`, 4 BP, 0 LP): tetrahedral, `109.5 deg`.
- `NH3` (`sp^3`, 3 BP, 1 LP): trigonal pyramidal, `~107 deg`.
- `H2O` (`sp^3`, 2 BP, 2 LP): bent (V-shaped), `~104.5 deg`.
- `CO2` (`sp`, 2 double bonds, 0 LP): linear, `180 deg`.

Hydrogen bonding explains why water (`H2O`) has a much higher boiling point than hydrogen sulfide (`H2S`) and why ice floats on mountain lakes like Rara and Phewa.

## States of Matter and Chemical Equilibrium

Ideal Gas Equation: `P * V = n * R * T`, where `R = 0.0821 L*atm/(mol*K)` or `8.314 J/(mol*K)`, and temperature `T` must always be in Kelvin (`T(K) = T(C) + 273.15`).

Dalton's Law of Partial Pressures: For non-reacting gases in a closed vessel, `P_total = P_1 + P_2 + P_3 + ...` and `P_i = X_i * P_total`.

Chemical Equilibrium: For a reversible reaction `aA + bB <=> cC + dD`, equilibrium occurs when the forward rate equals the reverse rate (dynamic equilibrium).
- Equilibrium constant: `K_c = ([C]^c * [D]^d) / ([A]^a * [B]^b)`.
- Relation with `K_p`: `K_p = K_c * (R * T)^(delta_n)`, where `delta_n = (moles of gaseous products) - (moles of gaseous reactants)`.

Le Chatelier's Principle: When a system at equilibrium is disturbed by a change in concentration, pressure, or temperature, it shifts in the direction that tends to counteract that disturbance. Increasing pressure favors the side with fewer moles of gas; increasing temperature favors the endothermic direction.

Common exam mistakes:
1. Substituting Celsius instead of Kelvin into `PV = nRT` or `Kp = Kc(RT)^(delta_n)`.
2. Including pure solids or pure liquids in `Kc` or `Kp` expressions.
3. Forgetting that a catalyst speeds up forward and reverse rates equally without shifting equilibrium position.

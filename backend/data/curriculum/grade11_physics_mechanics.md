# Grade 11 Physics — Mechanics Open Study Notes (Demo Dataset)

Source notice: Original open educational study notes authored for Gyaana hackathon demonstration and testing. These are NOT copyrighted NEB textbook extracts and carry no official textbook page citations.

## Kinematics and Equations of Motion

Kinematics describes the motion of objects without considering the forces causing the motion. Displacement, velocity, and acceleration are vector quantities, whereas distance and speed are scalar quantities.

For motion in a straight line with constant acceleration `a`:
- `v = u + a*t`
- `s = u*t + (1/2)*a*t^2`
- `v^2 = u^2 + 2*a*s`

Where `u` is initial velocity (m/s), `v` is final velocity (m/s), `a` is uniform acceleration (m/s^2), `t` is time (s), and `s` is displacement (m).

Key prerequisite check: Always choose a consistent positive direction before substituting signs for velocity and acceleration. When a ball is thrown vertically upward, acceleration due to gravity `g` acts downward (`-9.8 m/s^2` if upward is positive).

## Newton's Laws of Motion

Newton's First Law (Law of Inertia): A body continues in its state of rest or uniform motion in a straight line unless acted upon by a net external force. Inertia is proportional to mass.

Newton's Second Law of Motion: The rate of change of linear momentum (`p = m*v`) of a body is directly proportional to the applied net external force and takes place in the direction in which the force acts.
- General form: `F_net = dp/dt`
- When mass `m` is constant: `F_net = m * a`
- SI unit of force: Newton (`N`), where `1 N = 1 kg*m/s^2`.

Worked conceptual example: Pushing an empty bicycle and a loaded microbus on a flat road in Kathmandu with the same net horizontal force gives the bicycle a much greater acceleration because `a = F_net / m`.

Common exam mistakes:
1. Using a single applied force instead of the net resultant force (forgetting friction, tension, or normal/weight components).
2. Mixing CGS or non-SI units such as grams (`g`) or `cm/s^2` instead of converting to `kg` and `m/s^2`.
3. Treating force as proportional to velocity rather than acceleration.

Newton's Third Law of Motion: To every action there is an equal and opposite reaction acting on two different bodies. Because action and reaction act on different objects, they never cancel each other on a single free-body diagram.

## Work, Energy, and Power

Work done by a constant force `F` displacing an object by `s` at angle `theta` to the force is `W = F * s * cos(theta)`. Its SI unit is the Joule (`J = N*m`).

Kinetic energy is `KE = (1/2)*m*v^2`. Gravitational potential energy near Earth's surface is `PE = m*g*h`.

Work-Energy Theorem: The net work done on a particle equals the change in its kinetic energy (`W_net = delta_KE`).

Conservation of Mechanical Energy: When only conservative forces such as gravity do work, total mechanical energy `KE + PE` remains constant.

Power is the rate of doing work: `P = W / t = F * v` (SI unit: Watt, `1 W = 1 J/s`).

## Gravitation

Newton's Law of Universal Gravitation states that every two point masses attract each other with a force `F = G * (m1 * m2) / r^2`, where `G = 6.674e-11 N*m^2/kg^2`.

Acceleration due to gravity on Earth's surface is `g = G * M / R^2 ≈ 9.8 m/s^2`. Because Nepal includes high-altitude regions like Sagarmatha, `g` decreases slightly with altitude `h` according to `g_h = g * (1 - 2h/R)` for `h << R`.

# Grade 11 Mathematics — Algebra and Calculus Open Study Notes (Demo Dataset)

Source notice: Original open educational study notes authored for Gyaana hackathon demonstration and testing. These are NOT copyrighted NEB textbook extracts and carry no official textbook page citations.

## Algebra Foundations

Algebraic fluency underpins calculus and physics problem solving. Key topics include quadratic equations (`ax^2 + bx + c = 0`), factorization, indices, logarithms, and sequences/series.

Quadratic formula: `x = (-b ± sqrt(b^2 - 4ac)) / (2a)`. The discriminant `D = b^2 - 4ac` determines whether roots are real and distinct (`D > 0`), real and equal (`D = 0`), or complex (`D < 0`).

## Trigonometry

Trigonometric ratios relate angles to side lengths in a right triangle: `sin(theta) = opposite/hypotenuse`, `cos(theta) = adjacent/hypotenuse`, `tan(theta) = opposite/adjacent`.

Fundamental identity: `sin^2(theta) + cos^2(theta) = 1`. Standard angles (`0°, 30°, 45°, 60°, 90°`) and compound angle identities appear frequently in both calculus and vector resolution in mechanics.

## Differentiation

The derivative `f'(x) = df/dx` measures the instantaneous rate of change of `f(x)` with respect to `x`, geometrically representing the slope of the tangent line.

Core rules:
- Power rule: `d/dx(x^n) = n * x^(n-1)`
- Sum/difference rule: `d/dx(u ± v) = du/dx ± dv/dx`
- Product rule: `d/dx(u * v) = u*(dv/dx) + v*(du/dx)`
- Quotient rule: `d/dx(u / v) = (v*(du/dx) - u*(dv/dx)) / v^2`
- Chain rule: `d/dx(f(g(x))) = f'(g(x)) * g'(x)`

Application link to Physics: Velocity is the derivative of displacement (`v = ds/dt`), and acceleration is the derivative of velocity (`a = dv/dt`).

## Integration

Integration is the reverse process of differentiation (antidifferentiation) and also represents signed area under a curve.

Core rules:
- Power rule: `∫ x^n dx = x^(n+1)/(n+1) + C` for `n ≠ -1`
- Constant multiple: `∫ k*f(x) dx = k * ∫ f(x) dx`
- Definite integral: `∫_a^b f(x) dx = F(b) - F(a)` where `F'(x) = f(x)`.

Common exam mistakes:
1. Forgetting the constant of integration `+ C` in indefinite integrals.
2. Applying the power rule directly to `∫ (1/x) dx` instead of `ln|x| + C`.
3. Ignoring the chain rule factor during substitution (`u`-substitution).

Prerequisite dependency: Strong mastery of algebra and differentiation is required before tackling substitution and integration by parts.

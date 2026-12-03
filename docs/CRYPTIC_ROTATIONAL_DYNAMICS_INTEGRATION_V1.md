# CRYPTIC Rotational Dynamics Integration — v1.0.0

Canonical specification and implementation:
- [Model specification](https://github.com/Azazeleous/CRYPTIC/blob/main/docs/CRYPTIC_ROTATIONAL_DYNAMICS_V1.md)
- [Python implementation](https://github.com/Azazeleous/CRYPTIC/blob/main/src/physics/rotational_dynamics.py)
- [Validation tests](https://github.com/Azazeleous/CRYPTIC/blob/main/tests/test_rotational_dynamics.py)

Model: zeta = c / (2 sqrt(kappa I)); c_crit = 2 sqrt(kappa I).
The model applies to a linear single-degree-of-freedom torsional oscillator with finite c >= 0, kappa > 0, and I > 0. zeta is dimensionless. Regimes are underdamped (zeta < 1), critical (zeta = 1), and overdamped (zeta > 1).

## Repository integration contract

- Dashboard and geometry UI: expose a clearly labeled model view only when oscillator parameters are explicitly supplied; separate model values from measured telemetry.
- Mining engine: keep the physics model as an optional analytical capability; do not make damping a mining eligibility or wallet authorization rule.
- Digital-asset discovery: no direct dependency; retain read-only EVM observation and do not infer physical damping from chain data.
- Mathematical kernel: register the rotational oscillator as a bounded classical mechanics model, distinct from quantum or geometric primitives.
- Atlas: index the damping ratio, critical coefficient, assumptions, units, and source-of-truth implementation.
- Factory: expose the model only as an optional validated component; require tests and provenance before promotion.
- ADAM: validate dimensions and finite inputs at Observe/Propose/Validate; no promotion without test evidence.
- Ledger: record versioned model parameters and derived zeta with provenance; never present a derived value as sensor evidence.

## Evidence and promotion

This file declares the integration path; it does not claim a runtime consumer or physical sensor exists. Consumer wiring must cite the canonical implementation and tests. Keep computed model output separate from measured telemetry. Preserve existing files, branches, and history. Promotion follows Observe → Propose → Validate → Promote and requires passing CI.

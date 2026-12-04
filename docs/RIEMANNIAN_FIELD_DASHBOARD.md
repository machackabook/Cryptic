# CRYPTIC Riemannian Field Dashboard

The dashboard is a local, deterministic visualization of the reference scalar field and a two-dimensional conformal Riemannian slice.

## Rendered model

```
φ(x,y,z,t) = a · exp(-(x²+y²)) · sin(zt)
σ(x,y)     = κ · exp(-(x²+y²))
g           = exp(2σ) I
R           = -2 exp(-2σ) Δσ
Δg φ        = exp(-2σ)(∂xx φ + ∂yy φ)
```

The canvas computes the heatmap from the field equation at each pixel, overlays the coordinate hash-grid partition, and numerically integrates four geodesics using the conformal Christoffel symbols and fixed-step RK4. It reports the conformal factor, metric determinant, scalar curvature, Laplace–Beltrami field value, and an exponential-map endpoint.

## Controls

- **t** — time coordinate.
- **z** — field slice.
- **a** — exponential-field amplitude.
- **κ** — conformal deformation; the metric remains positive definite.
- **resolution** — coordinate hash-grid partition density.

All calculations run in the browser; no provider API, network call, or synthetic telemetry is used. The values are computed from the displayed equations.

## Mathematical boundaries

This is a 2D conformal visualization slice. The canonical CRYPTIC Python model supplies the 3D positive-definite metric, Christoffel symbols, RK4 exponential map, and finite-difference Laplace–Beltrami operator. The dashboard does not claim to solve a Lorentzian wave equation, general curved-manifold logarithm map, parallel transport, trained NeRF, or Instant-NGP.

Quaternion and Clifford operations are orientation/rotation layers, not substitutes for a metric tensor.

# CRYPTIC Pathing & Feature Integration — Operator Dashboard

**Feature branch:** `enhancement/universal-mining-dashboard-v1-20261203`

| Feature | Function / symbol | Path | Integration |
|---|---|---|---|
| Mining UI mount | `mount(root)` | `modules/mining.js` | Binds six-domain cards, status, request form and output |
| Capability detection | `capabilities()` | `modules/mining.js` | Reads explicitly registered `window.CrypticMiningAdapter`, local bridge and Guardian gate |
| Mining request | `discover(event)` | `modules/mining.js` | Validates domain/limit, creates read-only request and routes to adapter or localhost bridge |
| Output sanitization | `redact()` | `modules/mining.js` | Redacts secret-like fields and bounds text |
| Geometry UI mount | `mount(root)` | `modules/geometry.js` | Connects canvas, field parameters and metric readouts |
| Field renderer | `renderCanvas()`, `drawHeatmap()`, `drawGeodesics()` | `modules/geometry.js` | Draws local scalar-field heatmap, grid and geodesic overlay |
| Extension registration | `mountController()`, `mountBase()` | `ui/dashboard.js` | Loads only manifest-declared module/controller pairs |

## Source links

- Mining UI: https://github.com/machackabook/Cryptic/blob/enhancement/universal-mining-dashboard-v1-20261203/modules/mining.js
- Geometry UI: https://github.com/machackabook/Cryptic/blob/enhancement/universal-mining-dashboard-v1-20261203/modules/geometry.js
- Mining panel: https://github.com/machackabook/Cryptic/blob/enhancement/universal-mining-dashboard-v1-20261203/modules/mining.html
- Geometry panel: https://github.com/machackabook/Cryptic/blob/enhancement/universal-mining-dashboard-v1-20261203/modules/geometry.html
- Extension manifest: https://github.com/machackabook/Cryptic/blob/enhancement/universal-mining-dashboard-v1-20261203/modules/manifest.extensions.json
- Dashboard loader: https://github.com/machackabook/Cryptic/blob/enhancement/universal-mining-dashboard-v1-20261203/ui/dashboard.js

## Runtime boundaries

A declared bridge route is not proof of source support. UI state distinguishes adapter declaration, local bridge availability and Guardian gate. The browser request is read-only; the bridge receipt still requires independent verification.
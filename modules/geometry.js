const BOUNDS = 2;
const DEFAULTS = { t: 4, z: 1, amplitude: 1, curvature: 0.45, resolution: 16 };
const DIRECTIONS = [[0.85, 0.22], [0.55, -0.72], [-0.62, 0.58], [-0.25, -0.82]];

function finite(value) { return Number.isFinite(value); }
function sigma(x, y, curvature) { return curvature * Math.exp(-(x * x + y * y)); }
function sigmaGradient(x, y, curvature) {
  const envelope = Math.exp(-(x * x + y * y));
  return [-2 * curvature * x * envelope, -2 * curvature * y * envelope];
}
function field(x, y, z, t, amplitude) {
  return amplitude * Math.exp(-(x * x + y * y)) * Math.sin(z * t);
}
function metricDeterminant2D(x, y, curvature) {
  return Math.exp(4 * sigma(x, y, curvature));
}
function scalarCurvature2D(x, y, curvature) {
  const radius2 = x * x + y * y;
  const laplaceSigma = 4 * curvature * (radius2 - 1) * Math.exp(-radius2);
  return -2 * Math.exp(-2 * sigma(x, y, curvature)) * laplaceSigma;
}
function laplaceBeltramiField2D(x, y, z, t, amplitude, curvature) {
  const h = 1e-3;
  const center = field(x, y, z, t, amplitude);
  const dxx = (field(x + h, y, z, t, amplitude) - 2 * center + field(x - h, y, z, t, amplitude)) / (h * h);
  const dyy = (field(x, y + h, z, t, amplitude) - 2 * center + field(x, y - h, z, t, amplitude)) / (h * h);
  return Math.exp(-2 * sigma(x, y, curvature)) * (dxx + dyy);
}
function acceleration(x, y, vx, vy, curvature) {
  const [sx, sy] = sigmaGradient(x, y, curvature);
  return [
    -sx * (vx * vx - vy * vy) - 2 * sy * vx * vy,
    sy * (vx * vx - vy * vy) - 2 * sx * vx * vy
  ];
}
function addState(a, b, scale) { return a.map((value, index) => value + b[index] * scale); }
function geodesicRhs(state, curvature) {
  const [x, y, vx, vy] = state;
  const [ax, ay] = acceleration(x, y, vx, vy, curvature);
  return [vx, vy, ax, ay];
}
function integrateGeodesic(start, velocity, curvature, steps = 100) {
  let state = [start[0], start[1], velocity[0], velocity[1]];
  const dt = 1 / steps;
  const points = [[state[0], state[1]]];
  for (let i = 0; i < steps; i++) {
    const k1 = geodesicRhs(state, curvature);
    const k2 = geodesicRhs(addState(state, k1, dt / 2), curvature);
    const k3 = geodesicRhs(addState(state, k2, dt / 2), curvature);
    const k4 = geodesicRhs(addState(state, k3, dt), curvature);
    state = state.map((value, index) => value + dt / 6 * (k1[index] + 2 * k2[index] + 2 * k3[index] + k4[index]));
    if (!state.every(finite)) break;
    points.push([state[0], state[1]]);
  }
  return points;
}
function worldToCanvas(x, y, width, height) {
  return [(x + BOUNDS) / (2 * BOUNDS) * width, (BOUNDS - y) / (2 * BOUNDS) * height];
}
function colorFor(value) {
  const normalized = Math.max(0, Math.min(1, 0.5 + 0.5 * Math.tanh(value * 1.6)));
  const hue = 275 - normalized * 230;
  return [hue, 88, 24 + normalized * 42];
}
function drawHeatmap(ctx, width, height, params) {
  const image = ctx.createImageData(width, height);
  for (let py = 0; py < height; py++) {
    const y = BOUNDS - (py / (height - 1)) * 2 * BOUNDS;
    for (let px = 0; px < width; px++) {
      const x = -BOUNDS + (px / (width - 1)) * 2 * BOUNDS;
      const value = field(x, y, params.z, params.t, params.amplitude);
      const [h, s, l] = colorFor(value);
      const hue = h / 60;
      const sat = s / 100;
      const light = l / 100;
      const chroma = (1 - Math.abs(2 * light - 1)) * sat;
      const section = hue % 2;
      const second = chroma * (1 - Math.abs(section - 1));
      let rgb = [0, 0, 0];
      if (hue < 1) rgb = [chroma, second, 0];
      else if (hue < 2) rgb = [second, chroma, 0];
      else if (hue < 3) rgb = [0, chroma, second];
      else if (hue < 4) rgb = [0, second, chroma];
      else if (hue < 5) rgb = [second, 0, chroma];
      else rgb = [chroma, 0, second];
      const offset = (py * width + px) * 4;
      const match = light - chroma / 2;
      image.data[offset] = Math.round((rgb[0] + match) * 255);
      image.data[offset + 1] = Math.round((rgb[1] + match) * 255);
      image.data[offset + 2] = Math.round((rgb[2] + match) * 255);
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}
function drawGrid(ctx, width, height, resolution) {
  ctx.save();
  ctx.strokeStyle = 'rgba(230,245,255,0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= resolution; i++) {
    const x = (i / resolution) * width;
    const y = (i / resolution) * height;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  }
  ctx.restore();
}
function drawGeodesics(ctx, width, height, curvature) {
  ctx.save();
  ctx.lineWidth = 2.2;
  const strokes = ['#ffcc00', '#00e5ff', '#34d399', '#f87171'];
  DIRECTIONS.forEach((direction, index) => {
    const points = integrateGeodesic([0, 0], direction, curvature);
    ctx.strokeStyle = strokes[index];
    ctx.beginPath();
    points.forEach(([x, y], pointIndex) => {
      const [px, py] = worldToCanvas(x, y, width, height);
      if (pointIndex === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    const end = points[points.length - 1];
    if (end) {
      const [ex, ey] = worldToCanvas(end[0], end[1], width, height);
      ctx.fillStyle = strokes[index];
      ctx.beginPath(); ctx.arc(ex, ey, 4, 0, Math.PI * 2); ctx.fill();
    }
  });
  const [cx, cy] = worldToCanvas(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function renderCanvas(canvas, params) {
  const ctx = canvas?.getContext('2d');
  if (!ctx) throw new Error('CANVAS_2D_CONTEXT_UNAVAILABLE');
  drawHeatmap(ctx, canvas.width, canvas.height, params);
  drawGrid(ctx, canvas.width, canvas.height, params.resolution);
  drawGeodesics(ctx, canvas.width, canvas.height, params.curvature);
}
function metricCard(label, value) {
  const card = document.createElement('div');
  card.className = 'mini-card';
  const title = document.createElement('b');
  title.textContent = label;
  const reading = document.createElement('span');
  reading.textContent = value;
  card.append(title, reading);
  return card;
}

export function mount(root) {
  const canvas = root.querySelector('#geometryCanvas');
  const metrics = root.querySelector('#geometryMetrics');
  const fieldValue = root.querySelector('#geometryFieldValue');
  const state = root.querySelector('#geometryState');
  const pointer = root.querySelector('#geometryPointer');
  const output = root.querySelector('#geometryEquation');
  const controls = {
    t: root.querySelector('#geometryT'),
    z: root.querySelector('#geometryZ'),
    amplitude: root.querySelector('#geometryAmplitude'),
    curvature: root.querySelector('#geometryCurvature'),
    resolution: root.querySelector('#geometryResolution')
  };
  const read = () => ({
    t: Number(controls.t.value),
    z: Number(controls.z.value),
    amplitude: Number(controls.amplitude.value),
    curvature: Number(controls.curvature.value),
    resolution: Number(controls.resolution.value)
  });
  function render() {
    const params = read();
    if (![params.t, params.z, params.amplitude, params.curvature, params.resolution].every(finite)) {
      state.textContent = 'INVALID PARAMETERS';
      return;
    }
    try {
      renderCanvas(canvas, params);
      const phi = field(0, 0, params.z, params.t, params.amplitude);
      const sigma0 = sigma(0, 0, params.curvature);
      const determinant = metricDeterminant2D(0, 0, params.curvature);
      const curvature = scalarCurvature2D(0, 0, params.curvature);
      const laplace = laplaceBeltramiField2D(0, 0, params.z, params.t, params.amplitude, params.curvature);
      const sample = integrateGeodesic([0, 0], DIRECTIONS[0], params.curvature);
      const endpoint = sample[sample.length - 1] || [0, 0];
      fieldValue.textContent = phi.toFixed(6);
      state.textContent = 'COMPUTED LOCALLY';
      metrics.replaceChildren(
        metricCard('σ(0,0)', sigma0.toFixed(5)),
        metricCard('det g(0,0)', determinant.toFixed(5)),
        metricCard('Scalar curvature R', curvature.toFixed(5)),
        metricCard('Δg φ at origin', laplace.toFixed(5)),
        metricCard('Expₚ(v) x', endpoint[0].toFixed(4)),
        metricCard('Expₚ(v) y', endpoint[1].toFixed(4))
      );
      output.textContent =
        'φ(x,y,z,t) = a·exp(−(x²+y²))·sin(zt)\n' +
        '2D conformal metric: g = exp(2σ)I, σ = κ·exp(−r²)\n' +
        'R = −2·exp(−2σ)·Δσ\n' +
        'Δgφ = exp(−2σ)(∂xxφ + ∂yyφ)\n' +
        'Residual shown with V′(φ)=0 and J=0; this is a 2D slice.';
    } catch (error) {
      state.textContent = 'RENDER ERROR';
      output.textContent = String(error?.message || error).slice(0, 300);
    }
  }
  Object.values(controls).forEach(control => control?.addEventListener('input', render));
  root.querySelector('#geometryRender')?.addEventListener('click', render);
  root.querySelector('#geometryReset')?.addEventListener('click', () => {
    for (const [key, value] of Object.entries(DEFAULTS)) controls[key].value = String(value);
    render();
  });
  canvas?.addEventListener('pointermove', event => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 * BOUNDS - BOUNDS;
    const y = BOUNDS - ((event.clientY - rect.top) / rect.height) * 2 * BOUNDS;
    const params = read();
    const cellX = Math.floor((x + BOUNDS) * params.resolution / (2 * BOUNDS));
    const cellY = Math.floor((y + BOUNDS) * params.resolution / (2 * BOUNDS));
    pointer.textContent = 'x=' + x.toFixed(3) + ' · y=' + y.toFixed(3) +
      ' · φ=' + field(x, y, params.z, params.t, params.amplitude).toFixed(5) +
      ' · grid cell=(' + cellX + ',' + cellY + ')';
  });
  render();
}

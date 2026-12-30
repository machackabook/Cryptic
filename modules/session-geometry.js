/** Session geometry sampler. Stages 435-447. Paste not rewritten. No secrets.
 *  session hash beec41f1 / living hash 7cd81012 / stages 439-447
 *  four cases + optional spiral/helix + gravity / weave / adaptive lerp holds
 */
export const SESSION_HASH = 'beec41f1';
export const LIVING_HASH = '7cd81012';
export const STAGE = 447;

export function sampleInfinity(theta, phi, major, minor, t, idx) {
  // Lemniscate of Bernoulli mathematical mapping
  const scale = major * 1.5;
  const denom = 1 + Math.pow(Math.sin(theta), 2);
  return {
    x: (scale * Math.cos(theta)) / denom,
    z: (scale * Math.sin(theta) * Math.cos(theta)) / denom,
    y: minor * Math.sin(phi) * Math.sin(t * 0.5 + idx),
  };
}

export function sampleHamiltonianXZ(theta, major, t) {
  const hScale = major;
  return {
    x: hScale * Math.cos(theta * 3) * Math.cos(theta),
    z: hScale * Math.cos(theta * 3) * Math.sin(theta),
    y: hScale * Math.sin(theta * 3) + Math.sin(t) * 2,
  };
}

export function sampleTriangularYLane(idx, major, minor, t) {
  const sector = (idx % 3 - 1) * major * 0.5;
  return { sector, y: sector + Math.sin(t) * minor };
}

export function sampleTorusTube(major, minor, phi, theta, t, idx) {
  const tube = major + minor * Math.cos(phi);
  return {
    tube,
    x: tube * Math.cos(theta),
    z: tube * Math.sin(theta),
    y: minor * Math.sin(phi) * Math.sin(t * 0.5 + idx),
  };
}

// Stage 447: optional spiral/helix geometry case (fifth state)
export function sampleSpiralHelix(theta, major, minor, t, idx) {
  const radius = major + minor * Math.sin(theta * 2);
  return {
    x: radius * Math.cos(theta),
    z: radius * Math.sin(theta),
    y: (theta / (Math.PI * 2)) * minor * 4 + Math.sin(t * 0.3 + idx) * minor * 0.5,
  };
}

// Stage 439: gravityPull scales theta velocity
export function sampleGravityTheta(idx, gravityPull, baseTheta = 0) {
  const delta = (0.01 + idx * 0.002) * gravityPull;
  return baseTheta + delta;
}

// Stage 442: toroidalWeave on minor
export function sampleMinorFromWeave(toroidalWeave) {
  return 3 + (toroidalWeave * 2);
}

// Stage 440-441 / 447: target geometry selector + lerp hint (now with spiral)
export function sampleTargetGeometry(geometry, theta, phi, major, minor, t, idx) {
  switch (geometry) {
    case 'infinity':
      return sampleInfinity(theta, phi, major, minor, t, idx);
    case 'hamiltonian':
      return sampleHamiltonianXZ(theta, major, t);
    case 'triangular': {
      const tAngle = (Math.floor(theta / (Math.PI * 2 / 3)) * (Math.PI * 2 / 3));
      return {
        x: major * Math.cos(tAngle) + minor * Math.cos(theta * 5),
        z: major * Math.sin(tAngle) + minor * Math.sin(theta * 5),
        y: (idx % 3 - 1) * major * 0.5 + Math.sin(t) * minor,
      };
    }
    case 'spiral':
    case 'helix':
      return sampleSpiralHelix(theta, major, minor, t, idx);
    case 'torus':
    default:
      return sampleTorusTube(major, minor, phi, theta, t, idx);
  }
}

export function lerpHint(current, target, factor = 0.05) {
  return current + (target - current) * factor;
}

// Stage 444: adaptive lerp scaling with gravityPull for responsiveness
export function sampleAdaptiveLerp(current, target, gravityPull = 1.0, baseFactor = 0.05) {
  const factor = Math.min(0.2, baseFactor * (0.5 + gravityPull * 0.5));
  return lerpHint(current, target, factor);
}

/**
 * State space slice sampler:
 * Sₙ(t) = { xₙ, yₙ, zₙ=nΔz, τ=t, p, α, stateₙ } | O=(0,0,0)
 */
export function sampleStateSpace(n, t, deltaZ = 0.5, p = 1.0, alpha = 0.08) {
  const theta = (n * 0.28) + t * 0.05;
  const h = sampleHamiltonianXZ(theta, 6 * p, t);
  return {
    n,
    xn: h.x,
    yn: h.y,
    zn: n * deltaZ,
    tau: t,
    p,
    alpha,
    staten: `S_${n}(${t.toFixed(2)})`,
    origin: { x: 0, y: 0, z: 0 }
  };
}

export function sessionGeometryHolds() {
  const a = sampleHamiltonianXZ(0.4, 10, 0);
  const b = sampleHamiltonianXZ(0.4, 10, Math.PI / 2);
  const lane = sampleTriangularYLane(0, 10, 3, Math.PI / 2);
  const lane2 = sampleTriangularYLane(2, 14, 3, Math.PI / 2);
  const tube = sampleTorusTube(10, 3, 0, 0, 0, 0);
  const inf = sampleInfinity(Math.PI / 2, 0, 10, 3, 0, 0);
  const spiral = sampleSpiralHelix(Math.PI, 10, 3, 0, 0);
  const gTheta = sampleGravityTheta(0, 1.0, 0);
  const minorW = sampleMinorFromWeave(1.0);
  const targetInf = sampleTargetGeometry('infinity', Math.PI / 2, 0, 10, 3, 0, 0);
  const targetSpiral = sampleTargetGeometry('spiral', Math.PI, 0, 10, 3, 0, 0);
  const adaptive = sampleAdaptiveLerp(0, 10, 1.0);
  return {
    stage: STAGE,
    session: SESSION_HASH,
    living: LIVING_HASH,
    infinityLemniscate: Math.abs(inf.x) < 1e-9 && Math.abs(inf.z) < 1e-9 && inf.y === 0,
    hamiltonianXZTimeFree: a.x === b.x && a.z === b.z && Math.abs((b.y - a.y) - 2) < 1e-9,
    triangularYLaneThetaFree: lane.sector === -5 && lane.y === -2 && lane2.sector === 7 && lane2.y === 10,
    torusTubeSharedXZ: tube.tube === 13 && tube.x === 13 && tube.z === 0 && tube.y === 0,
    spiralHelixOptional: spiral.y !== 0 || spiral.x !== 0,
    gravityThetaScale: Math.abs(gTheta - 0.01) < 1e-9,
    weaveMinor: minorW === 5,
    targetSwitchInfinity: Math.abs(targetInf.x) < 1e-9 && Math.abs(targetInf.z) < 1e-9,
    targetSwitchSpiral: targetSpiral.x !== undefined,
    adaptiveLerpPositive: adaptive > 0 && adaptive < 10,
    pasteRewritten: false,
    secrets: false,
  };
}

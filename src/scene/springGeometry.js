import * as THREE from 'three';

/**
 * Dynamic helical coil spring mesh whose vertices update in-place along local Y
 * (from y = 0 to y = length) with ZERO wire cross-section distortion and ZERO
 * per-frame geometry allocation.
 */
export function createDynamicSpring({
  coilRadius = 0.022,
  wireRadius = 0.0036,
  turns = 5.5,
  lengthSegments = 96,
  radialSegments = 8,
  material,
} = {}) {
  const numRings = lengthSegments + 1;
  const numRad = radialSegments + 1;
  const positions = new Float32Array(numRings * numRad * 3);
  const indices = [];

  for (let i = 0; i < lengthSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * numRad + j;
      const b = (i + 1) * numRad + j;
      const c = (i + 1) * numRad + (j + 1);
      const d = i * numRad + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = false;

  // Precompute constant circular helix trig values
  const cosA = new Float32Array(numRings);
  const sinA = new Float32Array(numRings);
  const frac = new Float32Array(numRings);
  for (let i = 0; i < numRings; i++) {
    const t = i / lengthSegments;
    // Slight end-coil flattening (ground ends look mechanically authentic)
    const f = t < 0.06 ? t * 0.35 : t > 0.94 ? 1 - (1 - t) * 0.35 : 0.021 + ((t - 0.06) / 0.88) * 0.958;
    frac[i] = f;
    const angle = t * turns * Math.PI * 2;
    cosA[i] = Math.cos(angle);
    sinA[i] = Math.sin(angle);
  }

  const cosB = new Float32Array(numRad);
  const sinB = new Float32Array(numRad);
  for (let j = 0; j < numRad; j++) {
    const phi = (j / radialSegments) * Math.PI * 2;
    cosB[j] = Math.cos(phi);
    sinB[j] = Math.sin(phi);
  }

  function updateLength(length) {
    const minLen = turns * wireRadius * 2.05;
    const L = Math.max(minLen * 0.85, Math.abs(length));
    const sign = length >= 0 ? 1 : -1;
    const pos = geometry.attributes.position.array;

    let ptr = 0;
    for (let i = 0; i < numRings; i++) {
      const ca = cosA[i];
      const sa = sinA[i];
      const cx = coilRadius * ca;
      const cz = coilRadius * sa;
      const cy = frac[i] * L * sign;

      // Radial normal points outward from helix centerline in XZ; binormal approx +Y
      for (let j = 0; j < numRad; j++) {
        const cb = cosB[j];
        const sb = sinB[j];
        pos[ptr++] = cx + wireRadius * cb * ca;
        pos[ptr++] = cy + wireRadius * sb;
        pos[ptr++] = cz + wireRadius * cb * sa;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  updateLength(0.10);

  return { mesh, updateLength };
}

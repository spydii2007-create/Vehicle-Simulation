import * as THREE from 'three';
import { COLORS } from '../config/constants.js';

function makeCopperTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#a85322';
  ctx.fillRect(0, 0, 256, 256);

  // Fine horizontal enamelled copper windings
  const rows = 42;
  const rowH = 256 / rows;
  for (let i = 0; i < rows; i++) {
    const y = i * rowH;
    const grad = ctx.createLinearGradient(0, y, 0, y + rowH);
    grad.addColorStop(0.0, '#622b10');
    grad.addColorStop(0.28, '#cf7134');
    grad.addColorStop(0.52, '#f29f5e');
    grad.addColorStop(0.78, '#b85c24');
    grad.addColorStop(1.0, '#5a260d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 256, rowH);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBrushedMetalTexture(baseHex = '#8d97a4', streak = 24) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const y = (i * 19.7) % 256;
    const alpha = 0.04 + ((i * 37) % 10) * 0.008;
    ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(0, y, 256, 1 + (i % 2));
  }
  const bump = new THREE.CanvasTexture(canvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  return bump;
}

function makeAsphaltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#20252d';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle aggregate noise (deterministic pseudo-random)
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 5500; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const v = 28 + Math.floor(rand() * 26);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer lane edge lines
  ctx.fillStyle = 'rgba(205, 214, 224, 0.55)';
  ctx.fillRect(0, 14, 512, 5);
  ctx.fillRect(0, 237, 512, 5);

  // Center dashed engineering line
  ctx.fillStyle = 'rgba(232, 185, 76, 0.72)';
  ctx.fillRect(28, 124, 150, 7);
  ctx.fillRect(284, 124, 150, 7);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeChargeSpriteTexture(symbol, bgColor, fgColor = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 96, 96);

  // Soft outer glow
  const grd = ctx.createRadialGradient(48, 48, 12, 48, 48, 46);
  grd.addColorStop(0, bgColor);
  grd.addColorStop(0.55, bgColor);
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(48, 48, 46, 0, Math.PI * 2);
  ctx.fill();

  // Crisp inner ring
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.arc(48, 48, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.stroke();

  // Symbol (+ or −)
  ctx.fillStyle = fgColor;
  ctx.font = 'bold 46px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 48, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makePoleLabelTexture(letter, bgHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 32, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterials() {
  const copperTex = makeCopperTexture();
  const brushedBump = makeBrushedMetalTexture();
  const asphaltTex = makeAsphaltTexture();

  return {
    textures: { copperTex, brushedBump, asphaltTex },
    chassis: new THREE.MeshStandardMaterial({
      color: COLORS.chassisSteel,
      metalness: 0.72,
      roughness: 0.42,
      bumpMap: brushedBump,
      bumpScale: 0.004,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: COLORS.darkSteel,
      metalness: 0.78,
      roughness: 0.38,
    }),
    castIron: new THREE.MeshStandardMaterial({
      color: COLORS.castIron,
      metalness: 0.65,
      roughness: 0.62,
      bumpMap: brushedBump,
      bumpScale: 0.009,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: COLORS.steel,
      metalness: 0.85,
      roughness: 0.28,
      bumpMap: brushedBump,
      bumpScale: 0.003,
    }),
    aluminum: new THREE.MeshStandardMaterial({
      color: COLORS.aluminum,
      metalness: 0.90,
      roughness: 0.22,
      bumpMap: brushedBump,
      bumpScale: 0.002,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: COLORS.chrome,
      metalness: 0.96,
      roughness: 0.12,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: copperTex,
      metalness: 0.82,
      roughness: 0.24,
      emissive: 0x000000,
      emissiveIntensity: 0,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: COLORS.brass,
      metalness: 0.88,
      roughness: 0.26,
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: COLORS.rubber,
      metalness: 0.08,
      roughness: 0.88,
    }),
    shockYellow: new THREE.MeshStandardMaterial({
      color: 0xbda24a,
      metalness: 0.35,
      roughness: 0.48,
    }),
    cabSolid: new THREE.MeshStandardMaterial({
      color: COLORS.cabPaint,
      metalness: 0.42,
      roughness: 0.34,
    }),
    cabAccent: new THREE.MeshStandardMaterial({
      color: COLORS.cabAccent,
      metalness: 0.55,
      roughness: 0.38,
    }),
    cabCutawayGlass: new THREE.MeshStandardMaterial({
      color: 0x9ec0e0,
      metalness: 0.15,
      roughness: 0.12,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    windshield: new THREE.MeshStandardMaterial({
      color: 0x1e354d,
      metalness: 0.35,
      roughness: 0.10,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    tengAccent: new THREE.MeshStandardMaterial({
      color: COLORS.teng,
      metalness: 0.65,
      roughness: 0.28,
      emissive: COLORS.teng,
      emissiveIntensity: 0.22,
    }),
    suspAccent: new THREE.MeshStandardMaterial({
      color: COLORS.suspension,
      metalness: 0.62,
      roughness: 0.30,
      emissive: COLORS.suspension,
      emissiveIntensity: 0.22,
    }),
    engineAccent: new THREE.MeshStandardMaterial({
      color: COLORS.engine,
      metalness: 0.62,
      roughness: 0.28,
      emissive: COLORS.engine,
      emissiveIntensity: 0.22,
    }),
    pdms: new THREE.MeshStandardMaterial({
      color: COLORS.pdms,
      metalness: 0.05,
      roughness: 0.26,
      transparent: true,
      opacity: 0.82,
      emissive: COLORS.teng,
      emissiveIntensity: 0.1,
    }),
    magnetN: new THREE.MeshStandardMaterial({
      color: COLORS.magnetN,
      metalness: 0.52,
      roughness: 0.28,
    }),
    magnetS: new THREE.MeshStandardMaterial({
      color: COLORS.magnetS,
      metalness: 0.52,
      roughness: 0.28,
    }),
    endStop: new THREE.MeshStandardMaterial({
      color: 0x1a1e24,
      metalness: 0.12,
      roughness: 0.82,
    }),
    road: new THREE.MeshStandardMaterial({
      map: asphaltTex,
      metalness: 0.05,
      roughness: 0.92,
      side: THREE.DoubleSide,
    }),
  };
}

/**
 * Helper to create a toggleable transparent enclosure shell material.
 */
export function makeHousingShellMaterial(tintHex, defaultOpacity = 0.22) {
  return new THREE.MeshStandardMaterial({
    color: tintHex,
    metalness: 0.35,
    roughness: 0.18,
    transparent: true,
    opacity: defaultOpacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

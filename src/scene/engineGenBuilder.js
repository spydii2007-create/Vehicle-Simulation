import * as THREE from 'three';
import { COLORS, ENGINE_GEN_CFG } from '../config/constants.js';
import { makeHousingShellMaterial, makePoleLabelTexture } from './materials.js';
import { createDynamicSpring } from './springGeometry.js';

function createCyanFieldLines() {
  const group = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({
    color: COLORS.engineGlow,
    transparent: true,
    opacity: 0.65,
  });
  for (let i = 0; i < 6; i++) {
    const phi = (i / 6) * Math.PI * 2;
    const pts = [];
    for (let j = 0; j <= 24; j++) {
      const theta = -Math.PI * 0.5 + (j / 24) * Math.PI;
      const r = 0.025 + 0.048 * Math.cos(theta) * Math.cos(theta);
      const y = 0.072 * Math.sin(theta);
      pts.push(new THREE.Vector3(Math.cos(phi) * r, y, Math.sin(phi) * r));
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  }
  return { group, mat };
}

/**
 * System 3 — Engine Spring-Mass Electromagnetic Harvester (Cyan)
 * PROVISIONAL ENGINEERING CONCEPT – REQUIRES EXPERIMENTAL VALIDATION.
 *
 * Mounted rigidly to the engine block +Z structural bracket (added as child of engine!).
 * Follows subtle multi-axis engine vibration while ONE suspended magnetic proof mass
 * oscillates linearly along twin guide rods through a fixed copper bobbin coil.
 */
export function createEngineGenAssembly(materials) {
  const root = new THREE.Group();
  const {
    mountLocalToEngine,
    housingRadius,
    housingHeight,
    innerHalfH,
    coilHeight,
    coilInnerR,
    coilOuterR,
    guideRodX,
    guideRodR,
    magnetHeight,
    magnetRadius,
    massBlockHalfH,
  } = ENGINE_GEN_CFG;

  root.position.set(mountLocalToEngine.x, mountLocalToEngine.y, mountLocalToEngine.z);

  // Protective outer cutaway enclosure (solid back arc + toggleable front acrylic sleeve)
  const backShell = new THREE.Mesh(
    new THREE.CylinderGeometry(housingRadius, housingRadius, housingHeight, 24, 1, true, Math.PI * 0.72, Math.PI * 1.15),
    new THREE.MeshStandardMaterial({ color: 0x26343d, metalness: 0.72, roughness: 0.34, side: THREE.DoubleSide })
  );
  root.add(backShell);

  const clearMat = makeHousingShellMaterial(0x69f2ff, 0.20);
  const clearSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(housingRadius + 0.002, housingRadius + 0.002, housingHeight - 0.02, 28, 1, true),
    clearMat
  );
  root.add(clearSleeve);

  // Machined top & bottom caps + Cyan identity bands
  const capGeo = new THREE.CylinderGeometry(housingRadius + 0.006, housingRadius + 0.006, 0.024, 24);
  const topCap = new THREE.Mesh(capGeo, materials.darkSteel);
  topCap.position.y = housingHeight * 0.5 - 0.012;
  const botCap = new THREE.Mesh(capGeo, materials.darkSteel);
  botCap.position.y = -(housingHeight * 0.5 - 0.012);
  const ringTop = new THREE.Mesh(new THREE.TorusGeometry(housingRadius + 0.007, 0.007, 8, 28).rotateX(Math.PI / 2), materials.engineAccent);
  ringTop.position.y = housingHeight * 0.5 - 0.024;
  const ringBot = new THREE.Mesh(new THREE.TorusGeometry(housingRadius + 0.007, 0.007, 8, 28).rotateX(Math.PI / 2), materials.engineAccent);
  ringBot.position.y = -(housingHeight * 0.5 - 0.024);

  // Small amber band marking "Provisional Concept" directly on hardware
  const provBand = new THREE.Mesh(
    new THREE.TorusGeometry(housingRadius + 0.008, 0.005, 8, 28).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: COLORS.warningAmber, emissive: COLORS.warningAmber, emissiveIntensity: 0.35 })
  );
  provBand.position.y = housingHeight * 0.5 - 0.044;
  root.add(topCap, botCap, ringTop, ringBot, provBand);

  // Twin vertical linear guide rods (outside copper coil outer radius!)
  const rodGeo = new THREE.CylinderGeometry(guideRodR, guideRodR, innerHalfH * 2, 10);
  const rodL = new THREE.Mesh(rodGeo, materials.chrome);
  rodL.position.set(-guideRodX, 0, 0);
  const rodR = new THREE.Mesh(rodGeo, materials.chrome);
  rodR.position.set(guideRodX, 0, 0);
  root.add(rodL, rodR);

  // --- FIXED COPPER BOBBIN COIL (cutaway arc revealing moving magnet inside!) ---
  const coilGroup = new THREE.Group();
  const outerArc = new THREE.Mesh(
    new THREE.CylinderGeometry(coilOuterR, coilOuterR, coilHeight, 24, 1, true, Math.PI * 0.45, Math.PI * 1.45),
    materials.copper
  );
  const innerArc = new THREE.Mesh(
    new THREE.CylinderGeometry(coilInnerR, coilInnerR, coilHeight, 20, 1, true, Math.PI * 0.45, Math.PI * 1.45),
    materials.copper
  );
  const faceMat = new THREE.MeshStandardMaterial({ color: 0xb55e28, metalness: 0.72, roughness: 0.35, side: THREE.DoubleSide });
  const faceGeo = new THREE.PlaneGeometry(coilOuterR - coilInnerR, coilHeight);
  const f1 = new THREE.Mesh(faceGeo, faceMat);
  const a1 = Math.PI * 0.45;
  f1.position.set(Math.sin(a1) * (coilInnerR + coilOuterR) * 0.5, 0, Math.cos(a1) * (coilInnerR + coilOuterR) * 0.5);
  f1.rotation.y = a1 - Math.PI / 2;
  const f2 = new THREE.Mesh(faceGeo, faceMat);
  const a2 = Math.PI * 1.90;
  f2.position.set(Math.sin(a2) * (coilInnerR + coilOuterR) * 0.5, 0, Math.cos(a2) * (coilInnerR + coilOuterR) * 0.5);
  f2.rotation.y = a2 - Math.PI / 2;

  const glowMat = new THREE.MeshBasicMaterial({ color: COLORS.engineGlow, transparent: true, opacity: 0.14 });
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(coilOuterR + 0.004, 0.005, 8, 28).rotateX(Math.PI / 2), glowMat);
  coilGroup.add(outerArc, innerArc, f1, f2, glowRing);
  root.add(coilGroup);

  // --- ONE SUSPENDED MAGNETIC PROOF MASS ---
  const massGroup = new THREE.Group();
  const magN = new THREE.Mesh(new THREE.CylinderGeometry(magnetRadius, magnetRadius, magnetHeight * 0.5, 22), materials.magnetN);
  magN.position.y = magnetHeight * 0.25;
  const magS = new THREE.Mesh(new THREE.CylinderGeometry(magnetRadius, magnetRadius, magnetHeight * 0.5, 22), materials.magnetS);
  magS.position.y = -magnetHeight * 0.25;

  const nBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.025, 0.025),
    new THREE.MeshBasicMaterial({ map: makePoleLabelTexture('N', '#d93c3c'), transparent: true })
  );
  nBadge.position.set(0, magnetHeight * 0.25, magnetRadius + 0.003);
  const sBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.025, 0.025),
    new THREE.MeshBasicMaterial({ map: makePoleLabelTexture('S', '#2c66db'), transparent: true })
  );
  sBadge.position.set(0, -magnetHeight * 0.25, magnetRadius + 0.003);

  // Non-magnetic central stainless stem connecting outer yokes to central N/S magnet
  // so the yokes NEVER clip the stationary copper coil (±0.032) even at max stroke (±0.048)!
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, massBlockHalfH * 2, 14), materials.aluminum);
  massGroup.add(stem);

  // Brass inertial mass carrier crossbar yokes linking to twin guide rods
  const yokeGeo = new THREE.BoxGeometry(guideRodX * 2 + 0.02, 0.014, 0.036);
  const yokeTop = new THREE.Mesh(yokeGeo, materials.brass);
  yokeTop.position.y = massBlockHalfH;
  const yokeBot = new THREE.Mesh(yokeGeo, materials.brass);
  yokeBot.position.y = -massBlockHalfH;

  // Linear bronze bushings riding twin chrome rods
  const bushGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.026, 12);
  [-guideRodX, guideRodX].forEach((rx) => {
    const bt = new THREE.Mesh(bushGeo, materials.brass);
    bt.position.set(rx, massBlockHalfH, 0);
    const bb = new THREE.Mesh(bushGeo, materials.brass);
    bb.position.set(rx, -massBlockHalfH, 0);
    massGroup.add(bt, bb);
  });

  const fieldLines = createCyanFieldLines();
  massGroup.add(magN, magS, nBadge, sBadge, yokeTop, yokeBot, fieldLines.group);
  root.add(massGroup);

  // --- SUPPORTING SPRINGS (2 Upper + 2 Lower around twin guide rods) ---
  const springMat = new THREE.MeshStandardMaterial({ color: 0xaef6ff, metalness: 0.85, roughness: 0.24 });
  const upperSprings = [];
  const lowerSprings = [];
  [-guideRodX, guideRodX].forEach((rx) => {
    const uSpr = createDynamicSpring({ coilRadius: 0.014, wireRadius: 0.0026, turns: 5.5, material: springMat });
    uSpr.mesh.position.set(rx, innerHalfH, 0);
    const lSpr = createDynamicSpring({ coilRadius: 0.014, wireRadius: 0.0026, turns: 5.5, material: springMat });
    lSpr.mesh.position.set(rx, -innerHalfH, 0);
    root.add(uSpr.mesh, lSpr.mesh);
    upperSprings.push(uSpr);
    lowerSprings.push(lSpr);
  });

  // Electrical output terminal block + LED
  const termBox = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), materials.darkSteel);
  termBox.position.set(-housingRadius - 0.025, 0.08, -0.02);
  const ledMat = new THREE.MeshStandardMaterial({ color: COLORS.engine, emissive: COLORS.engineGlow, emissiveIntensity: 0.15 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), ledMat);
  led.position.set(-housingRadius - 0.052, 0.08, -0.02);
  root.add(termBox, led);

  let explodeLerp = 0;

  function update(engineModel, dt, opts) {
    const targetExp = opts.explodedView && (opts.explodedTarget === 'all' || opts.explodedTarget === 'engine') ? 1 : 0;
    explodeLerp += (targetExp - explodeLerp) * Math.min(1, dt * 6);
    const e = explodeLerp;

    clearSleeve.position.z = e * 0.28;
    backShell.position.z = -e * 0.14;
    coilGroup.position.z = e * 0.12;
    topCap.position.y = housingHeight * 0.5 - 0.012 + e * 0.16;
    botCap.position.y = -(housingHeight * 0.5 - 0.012) - e * 0.16;
    ringTop.position.y = housingHeight * 0.5 - 0.024 + e * 0.16;
    ringBot.position.y = -(housingHeight * 0.5 - 0.024) - e * 0.16;
    provBand.position.y = housingHeight * 0.5 - 0.044 + e * 0.16;

    const visY = engineModel.getVisualDisp();
    massGroup.position.y = visY;
    massGroup.position.z = e * 0.24;

    const uLen = (innerHalfH + e * 0.16) - (visY + massBlockHalfH + 0.008);
    const lLen = (visY - massBlockHalfH - 0.008) - (-(innerHalfH + e * 0.16));
    for (let i = 0; i < 2; i++) {
      upperSprings[i].mesh.position.y = innerHalfH + e * 0.16;
      upperSprings[i].updateLength(-Math.max(0.036, uLen));

      lowerSprings[i].mesh.position.y = -(innerHalfH + e * 0.16);
      lowerSprings[i].updateLength(Math.max(0.036, lLen));
    }

    const vAbs = Math.abs(engineModel.voc);
    glowMat.opacity = 0.08 + Math.min(0.85, vAbs / 4.5);
    ledMat.emissiveIntensity = 0.12 + Math.min(2.2, vAbs / 2.2);
    fieldLines.group.visible = opts.showFieldLines;
    fieldLines.mat.opacity = 0.28 + Math.min(0.60, vAbs / 5.0);
  }

  function setTransparent(isTransparent) {
    clearMat.opacity = isTransparent ? 0.20 : 0.86;
    clearMat.depthWrite = !isTransparent;
  }

  return { root, update, setTransparent };
}

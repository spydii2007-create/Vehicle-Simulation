import * as THREE from 'three';
import { COLORS, SUSP_GEN_CFG } from '../config/constants.js';
import { makeHousingShellMaterial, makePoleLabelTexture } from './materials.js';

function createFieldLines(radiusOuter, height, colorHex, numLoops = 6) {
  const group = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.72,
  });

  for (let i = 0; i < numLoops; i++) {
    const phi = (i / numLoops) * Math.PI * 2;
    const pts = [];
    const steps = 28;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      const theta = -Math.PI * 0.5 + t * Math.PI;
      const r = 0.028 + radiusOuter * Math.cos(theta) * Math.cos(theta);
      const y = height * 0.72 * Math.sin(theta);
      pts.push(new THREE.Vector3(Math.cos(phi) * r, y, Math.sin(phi) * r));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    group.add(new THREE.Line(geo, mat));
  }
  return { group, mat };
}

/**
 * System 2 — Direct Linear Electromagnetic Suspension Generator (Orange)
 * Strictly implements:
 *  - Upper clevis pin coupled directly to truck chassis rail bracket
 *  - Lower clevis pin coupled directly to moving rear axle forged arm
 *  - NO independent proof mass, NO rotary generator, NO gears
 *  - Cylindrical cutaway outer housing + 3 stationary wound copper coils
 *  - Central linear chrome guide shaft + moving alternating N/S permanent magnet stack
 *  - Elastomeric mechanical end stops + magnetic field lines + polarity LED
 */
export function createSuspensionGenAssembly(materials) {
  const root = new THREE.Group();

  const {
    housingTopOffset,
    housingBottomOffset,
    housingRadius,
    coilCenters,
    coilHeight,
    coilInnerR,
    coilOuterR,
    magnetHeight,
    magnetRadius,
    shaftRadius,
    shaftLength,
    neutralMagnetCenter,
    nominalLength,
  } = SUSP_GEN_CFG;

  // --- UPPER ASSEMBLY (Follows Chassis Pin, points toward Lower Axle Pin) ---
  const upperGroup = new THREE.Group();
  root.add(upperGroup);

  // Upper clevis eye pin
  const eyeGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.062, 16);
  eyeGeo.rotateX(Math.PI / 2);
  const topEye = new THREE.Mesh(eyeGeo, materials.darkSteel);
  const topPinCore = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.075, 12).rotateX(Math.PI / 2), materials.chrome);
  const topNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.045, 14), materials.steel);
  topNeck.position.y = -0.022;
  upperGroup.add(topEye, topPinCore, topNeck);

  // Cylindrical outer housing (top cap at -0.04, bottom cap at -0.42 -> length 0.38)
  const housingLen = Math.abs(housingBottomOffset - housingTopOffset);
  const housingMidY = (housingTopOffset + housingBottomOffset) * 0.5;

  const backShellGroup = new THREE.Group();
  const backShellGeo = new THREE.CylinderGeometry(
    housingRadius,
    housingRadius,
    housingLen,
    24,
    1,
    true,
    Math.PI * 0.72,
    Math.PI * 1.15
  );
  const backShellMat = new THREE.MeshStandardMaterial({
    color: 0x2f3846,
    metalness: 0.72,
    roughness: 0.34,
    side: THREE.DoubleSide,
  });
  const backShell = new THREE.Mesh(backShellGeo, backShellMat);
  backShell.position.y = housingMidY;
  backShellGroup.add(backShell);
  upperGroup.add(backShellGroup);

  // Toggleable transparent front cutaway cylinder sleeve
  const clearMat = makeHousingShellMaterial(0xffb470, 0.22);
  const clearSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(housingRadius + 0.002, housingRadius + 0.002, housingLen - 0.02, 28, 1, true),
    clearMat
  );
  clearSleeve.position.y = housingMidY;
  upperGroup.add(clearSleeve);

  // Machined housing end caps + orange accent rings + linear bearing bushing
  const capGeo = new THREE.CylinderGeometry(housingRadius + 0.006, housingRadius + 0.006, 0.026, 24);
  const topCap = new THREE.Mesh(capGeo, materials.darkSteel);
  topCap.position.y = housingTopOffset;
  const botCap = new THREE.Mesh(capGeo, materials.darkSteel);
  botCap.position.y = housingBottomOffset;
  const ringTop = new THREE.Mesh(new THREE.TorusGeometry(housingRadius + 0.007, 0.008, 8, 28).rotateX(Math.PI / 2), materials.suspAccent);
  ringTop.position.y = housingTopOffset - 0.015;
  const ringBot = new THREE.Mesh(new THREE.TorusGeometry(housingRadius + 0.007, 0.008, 8, 28).rotateX(Math.PI / 2), materials.suspAccent);
  ringBot.position.y = housingBottomOffset + 0.015;

  // Lower linear guide bearing collar
  const botBush = new THREE.Mesh(new THREE.CylinderGeometry(shaftRadius + 0.014, shaftRadius + 0.014, 0.048, 16), materials.brass);
  botBush.position.y = housingBottomOffset - 0.016;
  upperGroup.add(topCap, botCap, ringTop, ringBot, botBush);

  // Mechanical elastomeric end stops inside housing caps
  const stopGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.018, 18);
  const upperStop = new THREE.Mesh(stopGeo, materials.endStop);
  upperStop.position.y = housingTopOffset - 0.022;
  const lowerStop = new THREE.Mesh(stopGeo, materials.endStop);
  lowerStop.position.y = housingBottomOffset + 0.022;
  upperGroup.add(upperStop, lowerStop);

  // --- 3 STATIONARY WOUND COPPER BOBBIN COILS (cutaway arc so magnet reads crystal clear inside!) ---
  const coilGroups = [];
  const coilGlowMats = [];
  coilCenters.forEach((cy) => {
    const cg = new THREE.Group();
    cg.position.y = cy;

    // 235° cutaway cylindrical shell so you literally SEE the moving magnet sliding inside the copper windings!
    const outerArc = new THREE.Mesh(
      new THREE.CylinderGeometry(coilOuterR, coilOuterR, coilHeight, 24, 1, true, Math.PI * 0.45, Math.PI * 1.45),
      materials.copper
    );
    const innerArc = new THREE.Mesh(
      new THREE.CylinderGeometry(coilInnerR, coilInnerR, coilHeight, 20, 1, true, Math.PI * 0.45, Math.PI * 1.45),
      materials.copper
    );
    // Cutaway radial face caps showing dense copper winding cross-section
    const faceMat = new THREE.MeshStandardMaterial({ color: 0xb55e28, metalness: 0.72, roughness: 0.35, side: THREE.DoubleSide });
    const faceGeo = new THREE.PlaneGeometry(coilOuterR - coilInnerR, coilHeight);
    const face1 = new THREE.Mesh(faceGeo, faceMat);
    const a1 = Math.PI * 0.45;
    face1.position.set(Math.sin(a1) * (coilInnerR + coilOuterR) * 0.5, 0, Math.cos(a1) * (coilInnerR + coilOuterR) * 0.5);
    face1.rotation.y = a1 - Math.PI / 2;

    const face2 = new THREE.Mesh(faceGeo, faceMat);
    const a2 = Math.PI * 1.90;
    face2.position.set(Math.sin(a2) * (coilInnerR + coilOuterR) * 0.5, 0, Math.cos(a2) * (coilInnerR + coilOuterR) * 0.5);
    face2.rotation.y = a2 - Math.PI / 2;

    // Top & bottom thin orange bobbin flanges (both rotated -PI/2 so cutaway gap faces +Z!)
    const flangeMat = materials.suspAccent.clone();
    flangeMat.side = THREE.DoubleSide;
    const flangeGeo = new THREE.RingGeometry(coilInnerR - 0.002, coilOuterR + 0.003, 24, 1, Math.PI * 0.45 - Math.PI / 2, Math.PI * 1.45);
    const flTop = new THREE.Mesh(flangeGeo, flangeMat);
    flTop.rotation.x = -Math.PI / 2;
    flTop.position.y = coilHeight * 0.5;
    const flBot = new THREE.Mesh(flangeGeo, flangeMat);
    flBot.rotation.x = -Math.PI / 2;
    flBot.position.y = -coilHeight * 0.5;

    // Induction glow indicator ring surrounding each coil
    const glowMat = new THREE.MeshBasicMaterial({
      color: COLORS.suspensionGlow,
      transparent: true,
      opacity: 0.12,
    });
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(coilOuterR + 0.004, 0.0045, 8, 28).rotateX(Math.PI / 2),
      glowMat
    );

    cg.add(outerArc, innerArc, face1, face2, flTop, flBot, glowRing);
    upperGroup.add(cg);
    coilGroups.push(cg);
    coilGlowMats.push(glowMat);
  });

  // Electrical output terminal block + bidirectional polarity LED indicator
  const termBox = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.055), materials.darkSteel);
  termBox.position.set(-housingRadius - 0.025, housingMidY + 0.10, -0.02);
  const polLedMat = new THREE.MeshStandardMaterial({
    color: COLORS.suspension,
    emissive: COLORS.suspension,
    emissiveIntensity: 0.15,
  });
  const polLed = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 12), polLedMat);
  polLed.position.set(-housingRadius - 0.054, housingMidY + 0.10, -0.02);
  upperGroup.add(termBox, polLed);

  // Displacement scale indicator ruler bar beside exposed chrome shaft
  const scaleBar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.19, 0.014), materials.aluminum);
  scaleBar.position.set(housingRadius + 0.028, housingBottomOffset - 0.11, 0);
  const scaleMarkMat = new THREE.MeshBasicMaterial({ color: COLORS.suspensionGlow });
  const scalePointer = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.010, 0.020), scaleMarkMat);
  scalePointer.position.set(housingRadius + 0.014, housingBottomOffset - 0.11, 0);
  upperGroup.add(scaleBar, scalePointer);

  // --- LOWER MOVING ASSEMBLY (Central Guide Shaft + N/S Permanent Magnet Stack) ---
  // Directly coupled to lower axle clevis pin — moves linearly inside upperGroup!
  const magnetAssembly = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLength, 16), materials.chrome);
  shaft.position.y = -nominalLength + shaftLength * 0.5;
  magnetAssembly.add(shaft);

  // Lower clevis eye pin
  const botEye = new THREE.Mesh(eyeGeo, materials.darkSteel);
  botEye.position.y = -nominalLength;
  const botPinCore = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.075, 12).rotateX(Math.PI / 2), materials.chrome);
  botPinCore.position.y = -nominalLength;
  magnetAssembly.add(botEye, botPinCore);

  // Alternating N/S Permanent Magnet stack with soft iron flux concentrator spacers
  const magStack = new THREE.Group();
  magStack.position.y = neutralMagnetCenter;

  const poleH = magnetHeight * 0.40;
  const shoeH = magnetHeight * 0.066;

  const magN = new THREE.Mesh(new THREE.CylinderGeometry(magnetRadius, magnetRadius, poleH, 22), materials.magnetN);
  magN.position.y = poleH * 0.5 + shoeH * 0.5;
  const magS = new THREE.Mesh(new THREE.CylinderGeometry(magnetRadius, magnetRadius, poleH, 22), materials.magnetS);
  magS.position.y = -(poleH * 0.5 + shoeH * 0.5);
  const ironMid = new THREE.Mesh(new THREE.CylinderGeometry(magnetRadius + 0.002, magnetRadius + 0.002, shoeH, 22), materials.steel);
  const ironTop = new THREE.Mesh(new THREE.CylinderGeometry(magnetRadius + 0.002, magnetRadius + 0.002, shoeH, 22), materials.steel);
  ironTop.position.y = poleH + shoeH;
  const ironBot = new THREE.Mesh(new THREE.CylinderGeometry(magnetRadius + 0.002, magnetRadius + 0.002, shoeH, 22), materials.steel);
  ironBot.position.y = -(poleH + shoeH);

  // Crisp N / S label badges on front (+Z) side of magnets
  const nBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.026, 0.026),
    new THREE.MeshBasicMaterial({ map: makePoleLabelTexture('N', '#d93c3c'), transparent: true })
  );
  nBadge.position.set(0, poleH * 0.5 + shoeH * 0.5, magnetRadius + 0.003);
  const sBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.026, 0.026),
    new THREE.MeshBasicMaterial({ map: makePoleLabelTexture('S', '#2c66db'), transparent: true })
  );
  sBadge.position.set(0, -(poleH * 0.5 + shoeH * 0.5), magnetRadius + 0.003);

  magStack.add(magN, magS, ironMid, ironTop, ironBot, nBadge, sBadge);

  // Dynamic magnetic field lines surrounding moving magnet assembly
  const fieldLines = createFieldLines(0.056, magnetHeight * 0.85, COLORS.suspensionGlow, 6);
  magStack.add(fieldLines.group);

  magnetAssembly.add(magStack);
  upperGroup.add(magnetAssembly);

  const pTop = new THREE.Vector3();
  const pBot = new THREE.Vector3();
  const axisDir = new THREE.Vector3();
  const downVec = new THREE.Vector3(0, -1, 0);
  let explodeLerp = 0;

  function update(suspModel, dt, opts) {
    // Align pin-to-pin strictly along actual world coordinates of chassis bracket & rear axle arm!
    pTop.set(suspModel.upperPinWorld.x, suspModel.upperPinWorld.y, suspModel.upperPinWorld.z);
    pBot.set(suspModel.lowerPinWorld.x, suspModel.lowerPinWorld.y, suspModel.lowerPinWorld.z);

    upperGroup.position.copy(pTop);
    axisDir.subVectors(pBot, pTop).normalize();
    upperGroup.quaternion.setFromUnitVectors(downVec, axisDir);

    // Exploded view fans internal coils, acrylic sleeve, and magnet shaft cleanly along Z
    const targetExp = opts.explodedView && (opts.explodedTarget === 'all' || opts.explodedTarget === 'suspension') ? 1 : 0;
    explodeLerp += (targetExp - explodeLerp) * Math.min(1, dt * 6);
    const e = explodeLerp;

    clearSleeve.position.z = e * 0.30;
    backShellGroup.position.z = -e * 0.16;
    coilGroups.forEach((cg, idx) => {
      cg.position.z = e * 0.14;
      cg.position.y = coilCenters[idx] + (1 - idx) * e * 0.055;
    });
    magnetAssembly.position.z = e * 0.28;

    // Move permanent magnet + guide shaft STRICTLY by actual suspension stroke!
    magnetAssembly.position.y = suspModel.strokeM;
    scalePointer.position.y = housingBottomOffset - 0.11 + suspModel.strokeM;

    // Coil induction glow & polarity color reversal (compression vs rebound!)
    const vAbs = Math.abs(suspModel.voc);
    coilGlowMats.forEach((mat, i) => {
      const f = Math.abs(suspModel.coilFlux[i] || 0);
      mat.opacity = 0.08 + Math.min(0.85, (vAbs / 12) * f);
      mat.color.setHex(suspModel.voc >= 0 ? 0xffb347 : 0xff5a26);
    });

    polLedMat.color.setHex(suspModel.voc >= 0 ? 0xffbe55 : 0xff4d2e);
    polLedMat.emissive.setHex(suspModel.voc >= 0 ? 0xffaa33 : 0xff3c1a);
    polLedMat.emissiveIntensity = 0.12 + Math.min(2.2, vAbs / 6);

    fieldLines.group.visible = opts.showFieldLines;
    fieldLines.mat.opacity = 0.35 + Math.min(0.55, vAbs / 16);
  }

  function setTransparent(isTransparent) {
    clearMat.opacity = isTransparent ? 0.22 : 0.86;
    clearMat.depthWrite = !isTransparent;
  }

  return { root, update, setTransparent };
}

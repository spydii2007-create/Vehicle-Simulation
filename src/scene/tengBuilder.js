import * as THREE from 'three';
import { COLORS, TENG_CFG, TRUCK } from '../config/constants.js';
import { makeChargeSpriteTexture, makeHousingShellMaterial } from './materials.js';
import { createDynamicSpring } from './springGeometry.js';

/**
 * System 1 — Chassis Double-Impact Triboelectric Nanogenerator (DIV-TENG, Blue)
 * Strictly implements:
 *  - Rectangular metallic enclosure bolted rigidly to +Z chassis rail
 *  - Fixed upper plate (backing + Al electrode + PDMS dielectric layer)
 *  - Fixed lower plate (backing + Al electrode + PDMS dielectric layer)
 *  - ONE central suspended movable proof mass
 *  - FOUR upper supporting springs + FOUR lower supporting springs (8 total)
 *  - Separate upper/lower neutral clearances, zero rotation
 *  - Surface charge (+/-) sprites, contact flash, movement direction arrow
 */
export function createTengAssembly(materials) {
  const root = new THREE.Group();
  const { enclosure, mass, pdmsInnerY, electrodeY, plateBackY, springAnchorY, massFlangeY, springOffsets } = TENG_CFG;

  // Base position attached rigidly to chassis rail (relative to chassisGroup!)
  const basePos = new THREE.Vector3(
    TENG_CFG.mountPos.x,
    TENG_CFG.mountPos.y - TRUCK.railMidY,
    TENG_CFG.mountPos.z
  );
  root.position.copy(basePos);

  // Rigid bolted mounting bracket connecting chassis rail web (z = 0.508) to enclosure back (z = 0.56)
  const mountBracket = new THREE.Group();
  const railFaceLocalZ = -(TENG_CFG.mountPos.z - (TRUCK.railHalfZ + TRUCK.railFlangeWidth * 0.5));
  const brkDepth = Math.abs(railFaceLocalZ) - enclosure.d * 0.5 + 0.04;
  const brkBlock = new THREE.Mesh(
    new THREE.BoxGeometry(enclosure.w * 0.88, enclosure.h * 0.62, brkDepth),
    materials.steel
  );
  brkBlock.position.set(0, 0, railFaceLocalZ + brkDepth * 0.5 - 0.01);
  mountBracket.add(brkBlock);

  // Decorative blue collar trim on bracket
  const brkTrim = new THREE.Mesh(new THREE.BoxGeometry(enclosure.w * 0.92, 0.03, 0.03), materials.tengAccent);
  brkTrim.position.set(0, 0, -enclosure.d * 0.5 - 0.015);
  mountBracket.add(brkTrim);
  root.add(mountBracket);

  // --- FIXED OUTER ENCLOSURE FRAME ---
  const frameGroup = new THREE.Group();
  root.add(frameGroup);

  const postGeo = new THREE.BoxGeometry(0.028, enclosure.h, 0.028);
  const px = enclosure.w * 0.5 - 0.014;
  const pz = enclosure.d * 0.5 - 0.014;
  [
    [-px, -pz],
    [px, -pz],
    [-px, pz],
    [px, pz],
  ].forEach(([cx, cz]) => {
    const post = new THREE.Mesh(postGeo, materials.darkSteel);
    post.position.set(cx, 0, cz);
    frameGroup.add(post);
  });

  // Top & bottom machined outer end plates
  const capGeo = new THREE.BoxGeometry(enclosure.w, 0.032, enclosure.d);
  const topCap = new THREE.Mesh(capGeo, materials.steel);
  topCap.position.y = enclosure.h * 0.5 - 0.016;
  const botCap = new THREE.Mesh(capGeo, materials.steel);
  botCap.position.y = -enclosure.h * 0.5 + 0.016;
  frameGroup.add(topCap, botCap);

  // Blue identity accent bands
  const bandGeo = new THREE.BoxGeometry(enclosure.w + 0.012, 0.016, enclosure.d + 0.012);
  const bandTop = new THREE.Mesh(bandGeo, materials.tengAccent);
  bandTop.position.y = enclosure.h * 0.5 - 0.008;
  const bandBot = new THREE.Mesh(bandGeo, materials.tengAccent);
  bandBot.position.y = -enclosure.h * 0.5 + 0.008;
  frameGroup.add(bandTop, bandBot);

  // Solid metallic back wall (facing truck chassis) so internal blue parts pop crisply
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(enclosure.w - 0.02, enclosure.h - 0.04, 0.018), materials.darkSteel);
  backWall.position.z = -enclosure.d * 0.5 + 0.01;
  frameGroup.add(backWall);

  // Toggleable transparent polycarbonate front & side enclosure walls
  const shellMat = makeHousingShellMaterial(0x7cc0ff, 0.16);
  const shellGroup = new THREE.Group();
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(enclosure.w - 0.03, enclosure.h - 0.06, 0.010), shellMat);
  frontGlass.position.z = enclosure.d * 0.5 - 0.005;
  const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.010, enclosure.h - 0.06, enclosure.d - 0.04), shellMat);
  sideGlassL.position.x = -enclosure.w * 0.5 + 0.005;
  const sideGlassR = new THREE.Mesh(new THREE.BoxGeometry(0.010, enclosure.h - 0.06, enclosure.d - 0.04), shellMat);
  sideGlassR.position.x = enclosure.w * 0.5 - 0.005;
  shellGroup.add(frontGlass, sideGlassL, sideGlassR);
  root.add(shellGroup);

  // 4 slender PTFE-bushed vertical corner guide pins (static inside frame)
  const guideGeo = new THREE.CylinderGeometry(0.0045, 0.0045, springAnchorY * 2, 10);
  springOffsets.forEach(([sx, sz]) => {
    const pin = new THREE.Mesh(guideGeo, materials.chrome);
    pin.position.set(sx, 0, sz);
    frameGroup.add(pin);
  });

  // --- FIXED UPPER PLATE (Backing + Aluminium Electrode + PDMS Surface) ---
  const upperPlateGroup = new THREE.Group();
  const uBack = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.022, 0.21), materials.darkSteel);
  uBack.position.y = plateBackY + 0.006;
  const uElec = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.016, 0.195), materials.aluminum);
  uElec.position.y = electrodeY;
  const uPdmsMat = materials.pdms.clone();
  const uPdms = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.014, 0.19), uPdmsMat);
  uPdms.position.y = pdmsInnerY + 0.007;
  upperPlateGroup.add(uBack, uElec, uPdms);
  root.add(upperPlateGroup);

  // --- FIXED LOWER PLATE (Backing + Aluminium Electrode + PDMS Surface) ---
  const lowerPlateGroup = new THREE.Group();
  const lBack = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.022, 0.21), materials.darkSteel);
  lBack.position.y = -(plateBackY + 0.006);
  const lElec = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.016, 0.195), materials.aluminum);
  lElec.position.y = -electrodeY;
  const lPdmsMat = materials.pdms.clone();
  const lPdms = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.014, 0.19), lPdmsMat);
  lPdms.position.y = -(pdmsInnerY + 0.007);
  lowerPlateGroup.add(lBack, lElec, lPdms);
  root.add(lowerPlateGroup);

  // --- ONE CENTRAL SUSPENDED MOVABLE PROOF MASS ---
  const massGroup = new THREE.Group();
  const coreBlock = new THREE.Mesh(new THREE.BoxGeometry(mass.w, mass.h - 0.024, mass.d), materials.steel);
  coreBlock.castShadow = true;
  // Upper & lower Aluminium contact electrode pads
  const mTopElec = new THREE.Mesh(new THREE.BoxGeometry(mass.w - 0.01, 0.012, mass.d - 0.01), materials.aluminum);
  mTopElec.position.y = mass.h * 0.5 - 0.006;
  const mBotElec = new THREE.Mesh(new THREE.BoxGeometry(mass.w - 0.01, 0.012, mass.d - 0.01), materials.aluminum);
  mBotElec.position.y = -(mass.h * 0.5 - 0.006);

  // Side blue accent ring band around proof mass
  const mBand = new THREE.Mesh(new THREE.BoxGeometry(mass.w + 0.008, 0.020, mass.d + 0.008), materials.tengAccent);

  // Corner spring flange ears (springs mount here — NEVER intersecting PDMS!)
  const earPlate = new THREE.Mesh(new THREE.BoxGeometry(0.365, 0.018, 0.235), materials.darkSteel);
  massGroup.add(coreBlock, mTopElec, mBotElec, mBand, earPlate);

  // Small bronze linear bushings on the 4 guide pin locations
  const bushGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.036, 12);
  springOffsets.forEach(([sx, sz]) => {
    const b = new THREE.Mesh(bushGeo, materials.brass);
    b.position.set(sx, 0, sz);
    massGroup.add(b);
  });
  root.add(massGroup);

  // --- EIGHT DYNAMIC HELICAL COIL SPRINGS (4 Upper + 4 Lower) ---
  const upperSprings = [];
  const lowerSprings = [];
  const springMat = new THREE.MeshStandardMaterial({
    color: 0xb9d6ff,
    metalness: 0.86,
    roughness: 0.22,
  });

  springOffsets.forEach(([sx, sz]) => {
    const uSpr = createDynamicSpring({
      coilRadius: 0.018,
      wireRadius: 0.0031,
      turns: 5.5,
      material: springMat,
    });
    uSpr.mesh.position.set(sx, springAnchorY, sz);
    root.add(uSpr.mesh);
    upperSprings.push(uSpr);

    const lSpr = createDynamicSpring({
      coilRadius: 0.018,
      wireRadius: 0.0031,
      turns: 5.5,
      material: springMat,
    });
    lSpr.mesh.position.set(sx, -springAnchorY, sz);
    root.add(lSpr.mesh);
    lowerSprings.push(lSpr);
  });

  // --- VISUAL EFFECTS: Contact flashes, +/- charge sprites, direction arrow, terminal LED ---
  const texPlus = makeChargeSpriteTexture('+', 'rgba(46, 139, 255, 0.92)');
  const texMinus = makeChargeSpriteTexture('−', 'rgba(235, 87, 118, 0.92)');

  const makeChargeRow = (y, tex) => {
    const sprites = [];
    for (let i = -1; i <= 1; i++) {
      const spMat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.0, depthWrite: false });
      const sp = new THREE.Sprite(spMat);
      sp.scale.set(0.052, 0.052, 1);
      sp.position.set(i * 0.072, y, 0.11);
      sprites.push(sp);
    }
    return sprites;
  };

  // Upper interface charges (PDMS negative, mass electrode positive)
  const uPdmsCharges = makeChargeRow(pdmsInnerY - 0.008, texMinus);
  const uMassCharges = makeChargeRow(mass.h * 0.5 + 0.016, texPlus);
  // Lower interface charges (PDMS negative, mass electrode positive)
  const lPdmsCharges = makeChargeRow(-(pdmsInnerY - 0.008), texMinus);
  const lMassCharges = makeChargeRow(-(mass.h * 0.5 + 0.016), texPlus);

  uPdmsCharges.forEach((s) => upperPlateGroup.add(s));
  lPdmsCharges.forEach((s) => lowerPlateGroup.add(s));
  uMassCharges.forEach((s) => massGroup.add(s));
  lMassCharges.forEach((s) => massGroup.add(s));

  // Direction indicator arrow mounted on front right corner of enclosure
  const dirArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(enclosure.w * 0.5 + 0.055, 0, enclosure.d * 0.25),
    0.10,
    COLORS.tengGlow,
    0.032,
    0.022
  );
  root.add(dirArrow);

  // Electrical output terminal block + glowing pulse indicator
  const termBlock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.08), materials.darkSteel);
  termBlock.position.set(-enclosure.w * 0.5 - 0.035, 0.10, -0.05);
  const pulseLedMat = new THREE.MeshStandardMaterial({
    color: COLORS.teng,
    emissive: COLORS.tengGlow,
    emissiveIntensity: 0.1,
  });
  const pulseLed = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), pulseLedMat);
  pulseLed.position.set(-enclosure.w * 0.5 - 0.072, 0.10, -0.05);
  root.add(termBlock, pulseLed);

  let explodeLerp = 0;

  function update(tengModel, dt, opts) {
    // Structural chassis vibration shifts the entire enclosure relative to chassis rail
    // (when suspension is active, parent chassisGroup already carries road heave/pitch!)
    root.position.y = basePos.y + tengModel.enclosureDisp;

    // Smooth exploded-view transition
    const targetExplode = opts.explodedView && (opts.explodedTarget === 'all' || opts.explodedTarget === 'teng') ? 1 : 0;
    explodeLerp += (targetExplode - explodeLerp) * Math.min(1, dt * 6);
    const e = explodeLerp;

    // Explode plates & enclosure walls cleanly so every internal component can be inspected
    upperPlateGroup.position.y = e * 0.20;
    lowerPlateGroup.position.y = -e * 0.20;
    frontGlass.position.z = enclosure.d * 0.5 - 0.005 + e * 0.34;
    sideGlassL.position.x = -enclosure.w * 0.5 + 0.005 - e * 0.22;
    sideGlassR.position.x = enclosure.w * 0.5 - 0.005 + e * 0.22;
    topCap.position.y = enclosure.h * 0.5 - 0.016 + e * 0.28;
    botCap.position.y = -enclosure.h * 0.5 + 0.016 - e * 0.28;
    bandTop.position.y = enclosure.h * 0.5 - 0.008 + e * 0.28;
    bandBot.position.y = -enclosure.h * 0.5 + 0.008 - e * 0.28;

    // Single proof mass displacement inside enclosure
    const visualY = tengModel.getVisualDisp();
    massGroup.position.y = visualY;
    massGroup.position.z = e * 0.14;

    // Update all 8 springs dynamically to connect EXACT anchor points (earPlate top/bot at ±0.009)
    const uLen = (springAnchorY + e * 0.20) - (visualY + massFlangeY);
    const lLen = (visualY - massFlangeY) - (-(springAnchorY + e * 0.20));
    for (let i = 0; i < 4; i++) {
      upperSprings[i].mesh.position.y = springAnchorY + e * 0.20;
      upperSprings[i].mesh.position.z = springOffsets[i][1] + e * 0.06;
      upperSprings[i].updateLength(-Math.max(0.042, uLen));

      lowerSprings[i].mesh.position.y = -(springAnchorY + e * 0.20);
      lowerSprings[i].mesh.position.z = springOffsets[i][1] + e * 0.06;
      lowerSprings[i].updateLength(Math.max(0.042, lLen));
    }

    // Contact plane glow flash strictly during upper/lower impact events
    uPdmsMat.emissiveIntensity = 0.08 + tengModel.upperImpactFlash * 2.1;
    lPdmsMat.emissiveIntensity = 0.08 + tengModel.lowerImpactFlash * 2.1;

    // Charge sprite opacity tracks actual contact/separation charge states
    const uOp = Math.min(1, tengModel.upperChargeIntensity);
    const lOp = Math.min(1, tengModel.lowerChargeIntensity);
    uPdmsCharges.forEach((s) => (s.material.opacity = uOp));
    uMassCharges.forEach((s) => (s.material.opacity = uOp));
    lPdmsCharges.forEach((s) => (s.material.opacity = lOp));
    lMassCharges.forEach((s) => (s.material.opacity = lOp));

    // Electrical pulse LED
    const pulseNorm = Math.min(1, Math.abs(tengModel.vLoad) / 140);
    pulseLedMat.emissiveIntensity = 0.08 + pulseNorm * 2.4;

    // Direction arrow
    if (Math.abs(tengModel.vz) > 0.01) {
      dirArrow.visible = true;
      const up = tengModel.vz > 0;
      dirArrow.setDirection(new THREE.Vector3(0, up ? 1 : -1, 0));
      dirArrow.position.y = visualY;
      dirArrow.setLength(Math.min(0.14, 0.045 + Math.abs(tengModel.vz) * 0.22), 0.032, 0.022);
    } else {
      dirArrow.visible = false;
    }
  }

  function setTransparent(isTransparent) {
    shellMat.opacity = isTransparent ? 0.16 : 0.88;
    shellMat.depthWrite = !isTransparent;
  }

  return { root, update, setTransparent };
}

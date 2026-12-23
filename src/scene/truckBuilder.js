import * as THREE from 'three';
import { COLORS, ENGINE_GEN_CFG, SUSP_GEN_CFG, TRUCK } from '../config/constants.js';

function makeWheel(radius, width, materials) {
  const wheel = new THREE.Group();

  // Tire outer body (recessed hollow look using cylindrical tread + dark sidewalls)
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 32);
  tireGeo.rotateX(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, materials.rubber);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  // Subtle tread blocks around perimeter so tire rotation is unmistakably legible
  const numLugs = 20;
  const lugGeo = new THREE.BoxGeometry(0.055, 0.016, width * 0.88);
  for (let i = 0; i < numLugs; i++) {
    const a = (i / numLugs) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, materials.rubber);
    lug.position.set(Math.cos(a) * (radius - 0.002), Math.sin(a) * (radius - 0.002), 0);
    lug.rotation.z = a + Math.PI / 2;
    wheel.add(lug);
  }

  // Steel rim disc
  const rimR = radius * 0.56;
  const rimGeo = new THREE.CylinderGeometry(rimR, rimR, width + 0.015, 24);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, materials.steel);
  wheel.add(rim);

  // Hub flange & 10 lug bolts (clearly show rotation)
  const hubGeo = new THREE.CylinderGeometry(rimR * 0.42, rimR * 0.46, width + 0.05, 16);
  hubGeo.rotateX(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, materials.darkSteel);
  wheel.add(hub);

  const boltGeo = new THREE.CylinderGeometry(0.015, 0.015, width + 0.06, 6);
  boltGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const bolt = new THREE.Mesh(boltGeo, materials.chrome);
    bolt.position.set(Math.cos(a) * rimR * 0.65, Math.sin(a) * rimR * 0.65, 0);
    wheel.add(bolt);
  }

  // Painted steel rim marker band so slow-motion speed reads clearly
  const markGeo = new THREE.BoxGeometry(0.075, 0.032, width + 0.025);
  const mark = new THREE.Mesh(markGeo, materials.aluminum);
  mark.position.set(rimR * 0.78, 0, 0);
  wheel.add(mark);

  return wheel;
}

function makeLeafSpringPack(length, zPos, materials) {
  const group = new THREE.Group();
  group.position.set(0, 0, zPos);

  const leaves = [
    { len: length, thick: 0.018, yOff: 0.048 },
    { len: length * 0.84, thick: 0.017, yOff: 0.028 },
    { len: length * 0.66, thick: 0.017, yOff: 0.010 },
    { len: length * 0.46, thick: 0.016, yOff: -0.008 },
    { len: length * 0.28, thick: 0.015, yOff: -0.024 },
  ];

  // Curved semi-elliptic leaf bars built as extruded side arcs
  leaves.forEach(({ len, thick, yOff }) => {
    const shape = new THREE.Shape();
    const half = len * 0.5;
    const arch = 0.08 * (len / length);
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 2 - 1;
      const x = t * half;
      const y = yOff + arch * t * t;
      if (i === 0) shape.moveTo(x, y + thick * 0.5);
      else shape.lineTo(x, y + thick * 0.5);
    }
    for (let i = steps; i >= 0; i--) {
      const t = (i / steps) * 2 - 1;
      const x = t * half;
      const y = yOff + arch * t * t;
      shape.lineTo(x, y - thick * 0.5);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.084, bevelEnabled: false });
    geo.translate(0, 0, -0.042);
    const mesh = new THREE.Mesh(geo, materials.darkSteel);
    mesh.castShadow = true;
    group.add(mesh);
  });

  // Eye bushings at ends of main leaf
  const eyeGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.092, 16);
  eyeGeo.rotateX(Math.PI / 2);
  const eyeF = new THREE.Mesh(eyeGeo, materials.steel);
  eyeF.position.set(length * 0.5, 0.128, 0);
  const eyeR = new THREE.Mesh(eyeGeo, materials.steel);
  eyeR.position.set(-length * 0.5, 0.128, 0);
  group.add(eyeF, eyeR);

  // Center U-bolt clamp saddle
  const clampGeo = new THREE.BoxGeometry(0.14, 0.11, 0.105);
  const clamp = new THREE.Mesh(clampGeo, materials.steel);
  clamp.position.set(0, 0.012, 0);
  group.add(clamp);

  return group;
}

function makeConventionalShock(materials) {
  const outer = new THREE.Group();
  const bodyGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.28, 16);
  const body = new THREE.Mesh(bodyGeo, materials.shockYellow);
  body.position.y = -0.16;
  outer.add(body);

  const eyeGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.044, 12);
  eyeGeo.rotateX(Math.PI / 2);
  const topEye = new THREE.Mesh(eyeGeo, materials.darkSteel);
  outer.add(topEye);

  const piston = new THREE.Group();
  const rodGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.30, 12);
  const rod = new THREE.Mesh(rodGeo, materials.chrome);
  rod.position.y = 0.15;
  const botEye = new THREE.Mesh(eyeGeo, materials.darkSteel);
  piston.add(rod, botEye);

  return { outer, piston };
}

function makeCChannelRail(xMin, xMax, zCenter, sideSign, materials) {
  const group = new THREE.Group();
  const len = xMax - xMin;
  const cx = (xMin + xMax) * 0.5;
  const { railHeight: h, railWebThick: wt, railFlangeWidth: fw, railFlangeThick: ft } = TRUCK;

  // Web sits slightly outboard or center; flanges turn inward toward truck centerline
  const web = new THREE.Mesh(new THREE.BoxGeometry(len, h, wt), materials.chassis);
  web.position.set(cx, 0, zCenter + sideSign * (fw * 0.5 - wt * 0.5));
  web.castShadow = true;
  web.receiveShadow = true;

  const topFlange = new THREE.Mesh(new THREE.BoxGeometry(len, ft, fw), materials.chassis);
  topFlange.position.set(cx, h * 0.5 - ft * 0.5, zCenter);
  topFlange.castShadow = true;

  const botFlange = new THREE.Mesh(new THREE.BoxGeometry(len, ft, fw), materials.chassis);
  botFlange.position.set(cx, -h * 0.5 + ft * 0.5, zCenter);
  botFlange.castShadow = true;

  group.add(web, topFlange, botFlange);

  // Subtle bolt rows along web for heavy industrial realism
  const boltGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6);
  boltGeo.rotateX(Math.PI / 2);
  for (let x = xMin + 0.25; x <= xMax - 0.25; x += 0.45) {
    const b1 = new THREE.Mesh(boltGeo, materials.steel);
    b1.position.set(x, 0.055, zCenter + sideSign * (fw * 0.5 + 0.004));
    const b2 = new THREE.Mesh(boltGeo, materials.steel);
    b2.position.set(x, -0.055, zCenter + sideSign * (fw * 0.5 + 0.004));
    group.add(b1, b2);
  }

  return group;
}

function makeDieselEngine(materials) {
  const engine = new THREE.Group();
  // Positioned so origin is at center of engine block above front axle
  engine.position.set(1.70, 1.22, 0.0);

  // Oil pan (hangs cleanly between chassis rails above front axle)
  const oilPan = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 0.44), materials.darkSteel);
  oilPan.position.set(0, -0.34, 0);
  oilPan.castShadow = true;
  engine.add(oilPan);

  // Main inline-6 engine block
  const block = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.48, 0.52), materials.castIron);
  block.position.set(0, -0.02, 0);
  block.castShadow = true;
  block.receiveShadow = true;
  engine.add(block);

  // Side cooling ribs on block
  const ribGeo = new THREE.BoxGeometry(0.04, 0.36, 0.545);
  for (let i = -2; i <= 2; i++) {
    const rib = new THREE.Mesh(ribGeo, materials.steel);
    rib.position.set(i * 0.20, -0.04, 0);
    engine.add(rib);
  }

  // Cylinder head & valve cover
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.16, 0.50), materials.steel);
  head.position.set(0, 0.30, 0);
  const valveCover = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.14, 0.34), materials.darkSteel);
  valveCover.position.set(0, 0.44, 0);
  engine.add(head, valveCover);

  // 6 injector caps along valve cover
  const capGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.04, 12);
  for (let i = 0; i < 6; i++) {
    const cap = new THREE.Mesh(capGeo, materials.aluminum);
    cap.position.set(-0.38 + i * 0.152, 0.52, 0);
    engine.add(cap);
  }

  // Exhaust manifold + turbocharger on driver (-Z) side
  const exhManifold = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.92, 12), materials.castIron);
  exhManifold.rotation.z = Math.PI / 2;
  exhManifold.position.set(0, 0.24, -0.31);
  const turbo = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.04, 10, 20), materials.steel);
  turbo.position.set(-0.22, 0.32, -0.37);
  turbo.rotation.y = Math.PI / 2;
  engine.add(exhManifold, turbo);

  // Intake manifold on +Z side (tucked high above harvester bracket)
  const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.90, 12), materials.aluminum);
  intake.rotation.z = Math.PI / 2;
  intake.position.set(0.02, 0.34, 0.30);
  engine.add(intake);

  // Transmission bellhousing & gearbox on rear (-X) face
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.28, 16), materials.castIron);
  bell.rotation.z = Math.PI / 2;
  bell.position.set(-0.70, -0.10, 0);
  const gearbox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.30, 0.32), materials.darkSteel);
  gearbox.position.set(-1.08, -0.12, 0);
  engine.add(bell, gearbox);

  // Front serpentine pulleys & rotating cooling fan
  const crankPulley = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 18), materials.darkSteel);
  crankPulley.rotation.z = Math.PI / 2;
  crankPulley.position.set(0.60, -0.14, 0);
  engine.add(crankPulley);

  const fanHub = new THREE.Group();
  fanHub.position.set(0.67, 0.12, 0);
  const hubCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 16), materials.steel);
  hubCyl.rotation.z = Math.PI / 2;
  fanHub.add(hubCyl);
  const bladeGeo = new THREE.BoxGeometry(0.015, 0.24, 0.065);
  for (let i = 0; i < 7; i++) {
    const bladeWrap = new THREE.Group();
    bladeWrap.rotation.x = (i / 7) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, materials.darkSteel);
    blade.position.y = 0.16;
    blade.rotation.y = 0.42;
    bladeWrap.add(blade);
    fanHub.add(bladeWrap);
  }
  engine.add(fanHub);

  // Engine side mounting ears (bolting to chassis rail isolators)
  const mountXs = [-0.36, 0.36];
  const mountBracketGeo = new THREE.BoxGeometry(0.12, 0.10, 0.22);
  mountXs.forEach((mx) => {
    [-1, 1].forEach((sz) => {
      const ear = new THREE.Mesh(mountBracketGeo, materials.steel);
      ear.position.set(mx, -0.22, sz * 0.34);
      engine.add(ear);
    });
  });

  // Rigid Cyan harvester mounting bracket welded/bolted to +Z side of block
  const harv = ENGINE_GEN_CFG.mountLocalToEngine;
  const brkPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.03), materials.steel);
  brkPlate.position.set(harv.x, harv.y - 0.04, 0.27);
  const brkArm1 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, harv.z - 0.26), materials.steel);
  brkArm1.position.set(harv.x - 0.06, harv.y, 0.26 + (harv.z - 0.26) * 0.5);
  const brkArm2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, harv.z - 0.26), materials.steel);
  brkArm2.position.set(harv.x + 0.06, harv.y, 0.26 + (harv.z - 0.26) * 0.5);
  const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.28), materials.darkSteel);
  gusset.position.set(harv.x, harv.y - 0.10, 0.39);
  gusset.rotation.x = -0.35;
  engine.add(brkPlate, brkArm1, brkArm2, gusset);

  return { engine, fanHub, engineBasePos: engine.position.clone() };
}

function makeCutawayCab(materials) {
  const cab = new THREE.Group();
  // Relative to sprung chassis group (railTopY = 1.08 -> local y = 0.12 above railMidY = 0.96)
  const baseY = TRUCK.railTopY - TRUCK.railMidY; // +0.12
  cab.position.set(1.82, baseY, 0);

  const solidParts = new THREE.Group();
  const shellParts = new THREE.Group();

  // Floor deck + lower sill skirt (open in center-right for engine bay clarity)
  const floorL = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.08, 0.55), materials.darkSteel);
  floorL.position.set(0.02, 0.04, -0.76);
  const floorBack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 2.12), materials.darkSteel);
  floorBack.position.set(-0.62, 0.04, 0);
  solidParts.add(floorL, floorBack);

  // Heavy commercial steel front bumper & radiator grille frame
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 2.22), materials.darkSteel);
  bumper.position.set(0.95, 0.04, 0);
  bumper.castShadow = true;
  solidParts.add(bumper);

  // Headlight lenses
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7ff,
    emissive: 0xdbeeff,
    emissiveIntensity: 0.75,
    roughness: 0.15,
  });
  [-0.86, 0.86].forEach((lz) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.24), lightMat);
    hl.position.set(1.06, 0.06, lz);
    solidParts.add(hl);
  });

  // Grille surround rails
  const grilleTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.98), materials.cabAccent);
  grilleTop.position.set(0.92, 0.78, 0);
  const grilleFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.70, 0.24), materials.cabSolid);
  grilleFrameL.position.set(0.92, 0.44, -0.92);
  const grilleFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.70, 0.24), materials.cabSolid);
  grilleFrameR.position.set(0.92, 0.44, 0.92);
  solidParts.add(grilleTop, grilleFrameL, grilleFrameR);

  // Horizontal radiator slats
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 1.56), materials.darkSteel);
    slat.position.set(0.93, 0.25 + i * 0.14, 0);
    solidParts.add(slat);
  }

  // Structural rear cab wall (solid) & driver (-Z) side wall
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.66, 2.08), materials.cabSolid);
  rearWall.position.set(-0.84, 0.88, 0);
  rearWall.castShadow = true;
  solidParts.add(rearWall);

  const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.82, 0.07), materials.cabSolid);
  sideWallL.position.set(0.02, 0.48, -1.04);
  sideWallL.castShadow = true;
  solidParts.add(sideWallL);

  // Roof frame & rear header
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 2.12), materials.cabSolid);
  roof.position.set(-0.04, 1.69, 0);
  roof.castShadow = true;
  solidParts.add(roof);

  // A-pillars & B-pillars (slender so internal engine bay reads clearly)
  const aPillarGeo = new THREE.BoxGeometry(0.09, 0.94, 0.09);
  [-1.01, 1.01].forEach((pz) => {
    const ap = new THREE.Mesh(aPillarGeo, materials.cabAccent);
    ap.position.set(0.82, 1.24, pz);
    ap.rotation.z = 0.20;
    solidParts.add(ap);
  });

  // Side mirror arm on -Z side
  const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.24), materials.darkSteel);
  mirrorStem.position.set(0.72, 1.22, -1.18);
  const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.14), materials.darkSteel);
  mirrorHousing.position.set(0.72, 1.18, -1.28);
  solidParts.add(mirrorStem, mirrorHousing);

  // Driver seat + dashboard + steering wheel on -Z side (so +Z remains wide open over engine!)
  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.46), materials.darkSteel);
  seatBase.position.set(-0.22, 0.52, -0.58);
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.44), materials.darkSteel);
  seatBack.position.set(-0.42, 0.84, -0.58);
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 1.88), materials.darkSteel);
  dash.position.set(0.68, 0.82, 0);
  const steering = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 8, 20), materials.rubber);
  steering.position.set(0.46, 0.98, -0.58);
  steering.rotation.y = Math.PI / 2;
  steering.rotation.x = 0.45;
  solidParts.add(seatBase, seatBack, dash, steering);

  // Wheel arch eyebrow on +Z (kept compact so suspension & engine stay unobstructed)
  const archGeo = new THREE.TorusGeometry(0.60, 0.045, 8, 20, Math.PI * 0.85);
  const archR = new THREE.Mesh(archGeo, materials.cabAccent);
  archR.position.set(0.03, -0.44, 0.96);
  archR.rotation.z = Math.PI * 0.075;
  solidParts.add(archR);

  // Transparent cutaway shell panels (+Z side & windshield, toggleable!)
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 0.88), materials.windshield);
  windshield.position.set(0.82, 1.24, 0);
  windshield.rotation.y = Math.PI / 2;
  windshield.rotation.order = 'YXZ';
  windshield.rotation.x = -0.20;
  shellParts.add(windshield);

  const rightShell = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.72, 0.025), materials.cabCutawayGlass);
  rightShell.position.set(0.02, 0.48, 1.04);
  shellParts.add(rightShell);

  const rightWindow = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.76), materials.windshield);
  rightWindow.position.set(-0.04, 1.25, 1.04);
  shellParts.add(rightWindow);

  // Vertical exhaust stack behind cab on -Z side
  const exhaustStack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.95, 14), materials.steel);
  exhaustStack.position.set(-1.02, 0.98, -0.82);
  exhaustStack.castShadow = true;
  solidParts.add(exhaustStack);

  cab.add(solidParts, shellParts);
  return { cab, shellParts };
}

function makePowerConditioningRack(materials) {
  const rack = new THREE.Group();
  // Mounted neatly behind cab on chassis cross-members, offset toward -Z so Blue TENG stays prominent
  rack.position.set(-0.34, TRUCK.railTopY - TRUCK.railMidY + 0.02, -0.24);

  // Steel mounting tray
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.78), materials.darkSteel);
  rack.add(tray);

  // Common Energy Storage Unit (Battery / Supercapacitor Pack)
  const storageBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.44), materials.steel);
  storageBox.position.set(-0.14, 0.19, -0.14);
  storageBox.castShadow = true;
  rack.add(storageBox);

  const storageTrim = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.46), materials.darkSteel);
  storageTrim.position.set(-0.14, 0.36, -0.14);
  rack.add(storageTrim);

  // Live SOC light bar on +Z face of common storage unit
  const socBg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.02), materials.darkSteel);
  socBg.position.set(-0.14, 0.22, 0.09);
  const socBarMat = new THREE.MeshStandardMaterial({
    color: 0x3ef08a,
    emissive: 0x26d470,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const socBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.036, 0.024), socBarMat);
  socBar.position.set(-0.14, 0.22, 0.092);
  rack.add(socBg, socBar);

  // 3 color-coded independent conditioning modules (Rectifier -> Cap -> PM -> Protection)
  const defs = [
    { key: 'teng', x: 0.20, z: 0.22, color: COLORS.teng },
    { key: 'suspension', x: 0.20, z: 0.0, color: COLORS.suspension },
    { key: 'engine', x: 0.20, z: -0.22, color: COLORS.engine },
  ];

  const leds = {};
  defs.forEach(({ key, x, z, color }) => {
    const mod = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.16), materials.darkSteel);
    mod.position.set(x, 0.14, z);
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.23, 0.035, 0.17),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.3 })
    );
    band.position.set(x, 0.26, z);

    const ledMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.15,
      roughness: 0.2,
    });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.06), ledMat);
    led.position.set(x + 0.108, 0.14, z);

    rack.add(mod, band, led);
    leds[key] = ledMat;
  });

  return { rack, socBar, leds };
}

function makePowerCable(points, colorHex) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.011, 8, false);
  const tubeMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.3,
    roughness: 0.45,
    emissive: colorHex,
    emissiveIntensity: 0.15,
  });
  const tube = new THREE.Mesh(tubeGeo, tubeMat);

  // 4 animated glowing current pulse beads traveling toward storage rack
  const beads = [];
  const beadGeo = new THREE.SphereGeometry(0.021, 10, 10);
  const beadMat = new THREE.MeshBasicMaterial({ color: colorHex });
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(beadGeo, beadMat.clone());
    m.visible = false;
    beads.push({ mesh: m, t: i / 4 });
  }

  function update(dt, activityNorm) {
    const active = activityNorm > 0.03;
    const speed = 0.25 + activityNorm * 1.15;
    beads.forEach((b) => {
      b.mesh.visible = active;
      if (active) {
        b.t = (b.t + dt * speed) % 1;
        const p = curve.getPointAt(b.t);
        b.mesh.position.copy(p);
        const s = 0.7 + activityNorm * 0.55;
        b.mesh.scale.setScalar(s);
      }
    });
    tubeMat.emissiveIntensity = 0.12 + activityNorm * 0.55;
  }

  return { tube, beads, update };
}

export function createTruck(materials) {
  const root = new THREE.Group();

  // --- SPRUNG CHASSIS ASSEMBLY (moves with yc & pitch) ---
  const chassisGroup = new THREE.Group();
  chassisGroup.position.set(0, TRUCK.railMidY, 0);
  root.add(chassisGroup);

  // Parallel C-channel rails
  const railL = makeCChannelRail(TRUCK.railMinX, TRUCK.railMaxX, -TRUCK.railHalfZ, -1, materials);
  const railR = makeCChannelRail(TRUCK.railMinX, TRUCK.railMaxX, TRUCK.railHalfZ, 1, materials);
  chassisGroup.add(railL, railR);

  // Cross-members connecting parallel rails
  const crossXs = [-2.75, -2.15, -1.35, -0.55, 0.05, 0.85, 1.50, 2.65];
  const cmGeo = new THREE.BoxGeometry(0.11, 0.16, TRUCK.railHalfZ * 2 - 0.06);
  crossXs.forEach((cx) => {
    const cm = new THREE.Mesh(cmGeo, materials.darkSteel);
    cm.position.set(cx, 0, 0);
    cm.castShadow = true;
    chassisGroup.add(cm);
  });

  // Rear flatbed structural edge deck (skeletonized so rear suspension stays crystal clear!)
  const rearDeckPlate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 1.56), materials.darkSteel);
  rearDeckPlate.position.set(-2.52, TRUCK.railTopY - TRUCK.railMidY + 0.02, 0);
  chassisGroup.add(rearDeckPlate);
  // Subtle fifth-wheel coupling disc
  const fifthWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.08, 24), materials.castIron);
  fifthWheel.position.set(-1.75, TRUCK.railTopY - TRUCK.railMidY + 0.05, 0);
  fifthWheel.scale.set(1.0, 1.0, 0.85);
  chassisGroup.add(fifthWheel);

  // Chassis fuel tank on driver (-Z) side for balanced commercial silhouette
  const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.96, 20), materials.aluminum);
  fuelTank.rotation.z = Math.PI / 2;
  fuelTank.position.set(0.10, -0.10, -0.78);
  fuelTank.castShadow = true;
  chassisGroup.add(fuelTank);

  // Upper chassis mounting outrigger bracket for System 2 (Suspension Linear EM Generator)
  const upPin = SUSP_GEN_CFG.upperPinLocal;
  const suspUpperBracket = new THREE.Group();
  suspUpperBracket.position.set(upPin.x, upPin.y - TRUCK.railMidY, 0);
  const outArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, upPin.z - TRUCK.railHalfZ + 0.08), materials.steel);
  outArm.position.set(0, 0, TRUCK.railHalfZ + (upPin.z - TRUCK.railHalfZ) * 0.5);
  const outGusset = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.04), materials.darkSteel);
  outGusset.position.set(0, -0.06, TRUCK.railHalfZ + 0.04);
  const clevisTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.08), materials.suspAccent);
  clevisTop.position.set(0, -0.02, upPin.z);
  suspUpperBracket.add(outArm, outGusset, clevisTop);
  chassisGroup.add(suspUpperBracket);

  // Leaf spring chassis hangers (front & rear corners)
  const hangerGeo = new THREE.BoxGeometry(0.09, 0.14, 0.10);
  [
    [TRUCK.frontAxleX - 0.52, -0.52],
    [TRUCK.frontAxleX + 0.52, -0.52],
    [TRUCK.frontAxleX - 0.52, 0.52],
    [TRUCK.frontAxleX + 0.52, 0.52],
    [TRUCK.rearAxleX - 0.58, -0.55],
    [TRUCK.rearAxleX + 0.58, -0.55],
    [TRUCK.rearAxleX - 0.58, 0.55],
    [TRUCK.rearAxleX + 0.58, 0.55],
  ].forEach(([hx, hz]) => {
    const h = new THREE.Mesh(hangerGeo, materials.darkSteel);
    h.position.set(hx, -0.17, hz);
    chassisGroup.add(h);
  });

  // Rubber-isolated engine mounting brackets on chassis rails
  [1.34, 2.06].forEach((mx) => {
    [-0.41, 0.41].forEach((mz) => {
      const iso = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.07, 12), materials.rubber);
      iso.position.set(mx, 0.06, mz);
      chassisGroup.add(iso);
    });
  });

  // Cutaway cab
  const { cab, shellParts: cabShellParts } = makeCutawayCab(materials);
  chassisGroup.add(cab);

  // Power Conditioning & Common Energy Storage Rack
  const { rack, socBar, leds } = makePowerConditioningRack(materials);
  chassisGroup.add(rack);

  // Engine assembly (mounted in world/chassis frame so it follows chassis pitch + subtle engine vibration!)
  const { engine, fanHub, engineBasePos } = makeDieselEngine(materials);
  // Adjust engine basePos relative to chassisGroup origin (y = railMidY)
  engine.position.y -= TRUCK.railMidY;
  engineBasePos.y -= TRUCK.railMidY;
  chassisGroup.add(engine);

  // --- UNSPRUNG FRONT AXLE & WHEELS ---
  const frontAxleGroup = new THREE.Group();
  frontAxleGroup.position.set(TRUCK.frontAxleX, TRUCK.axleY0, 0);
  root.add(frontAxleGroup);

  const fBeam = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, TRUCK.frontTrackHalfZ * 2), materials.castIron);
  fBeam.castShadow = true;
  frontAxleGroup.add(fBeam);

  const fWheelL = makeWheel(TRUCK.wheelRadius, TRUCK.frontTireWidth, materials);
  fWheelL.position.z = -TRUCK.frontTrackHalfZ;
  const fWheelR = makeWheel(TRUCK.wheelRadius, TRUCK.frontTireWidth, materials);
  fWheelR.position.z = TRUCK.frontTrackHalfZ;
  frontAxleGroup.add(fWheelL, fWheelR);

  // Front leaf springs
  const fSpringL = makeLeafSpringPack(1.06, -0.52, materials);
  fSpringL.position.y = 0.08;
  const fSpringR = makeLeafSpringPack(1.06, 0.52, materials);
  fSpringR.position.y = 0.08;
  frontAxleGroup.add(fSpringL, fSpringR);

  // --- UNSPRUNG REAR AXLE, DIFFERENTIAL, WHEELS & FORGED GEN BRACKET ---
  const rearAxleGroup = new THREE.Group();
  rearAxleGroup.position.set(TRUCK.rearAxleX, TRUCK.axleY0, 0);
  root.add(rearAxleGroup);

  const rTube = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, TRUCK.rearTrackHalfZ * 2, 18), materials.castIron);
  rTube.rotation.x = Math.PI / 2;
  rTube.castShadow = true;
  rearAxleGroup.add(rTube);

  const diff = new THREE.Mesh(new THREE.SphereGeometry(0.20, 20, 16), materials.castIron);
  diff.scale.set(1.15, 1.0, 0.95);
  rearAxleGroup.add(diff);

  const rWheelL = makeWheel(TRUCK.wheelRadius, TRUCK.rearTireWidth, materials);
  rWheelL.position.z = -TRUCK.rearTrackHalfZ;
  const rWheelR = makeWheel(TRUCK.wheelRadius, TRUCK.rearTireWidth, materials);
  rWheelR.position.z = TRUCK.rearTrackHalfZ;
  rearAxleGroup.add(rWheelL, rWheelR);

  // Rear multi-leaf spring packs
  const rSpringL = makeLeafSpringPack(1.18, -0.55, materials);
  rSpringL.position.y = 0.095;
  const rSpringR = makeLeafSpringPack(1.18, 0.55, materials);
  rSpringR.position.y = 0.095;
  rearAxleGroup.add(rSpringL, rSpringR);

  // Rigid forged steel LOWER AXLE EXTENSION BRACKET coupling rear axle directly to Orange EM generator!
  const loPin = SUSP_GEN_CFG.lowerPinLocal;
  const reachX = loPin.x - TRUCK.rearAxleX; // +0.69 m forward of rear axle centerline
  const lowerArmGroup = new THREE.Group();
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.14), materials.steel);
  collar.position.set(0, -0.02, loPin.z);
  const armBeam = new THREE.Mesh(new THREE.BoxGeometry(reachX + 0.06, 0.065, 0.09), materials.steel);
  armBeam.position.set(reachX * 0.5, loPin.y - TRUCK.axleY0, loPin.z);
  armBeam.castShadow = true;
  const armRib = new THREE.Mesh(new THREE.BoxGeometry(reachX * 0.85, 0.045, 0.04), materials.darkSteel);
  armRib.position.set(reachX * 0.44, loPin.y - TRUCK.axleY0 - 0.045, loPin.z);
  const clevisBot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, 0.08), materials.suspAccent);
  clevisBot.position.set(reachX, loPin.y - TRUCK.axleY0 + 0.015, loPin.z);
  // Side tie flange back into axle housing
  const axleTie = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, loPin.z - 0.52), materials.darkSteel);
  axleTie.position.set(0, -0.02, 0.52 + (loPin.z - 0.52) * 0.5);
  lowerArmGroup.add(collar, armBeam, armRib, clevisBot, axleTie);
  rearAxleGroup.add(lowerArmGroup);

  // Rotating Driveshaft connecting engine gearbox to rear differential
  const driveshaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 2.35, 14), materials.steel);
  driveshaft.rotation.z = Math.PI / 2;
  root.add(driveshaft);
  const shaftMark = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.095, 0.095), materials.aluminum);
  driveshaft.add(shaftMark);

  // Conventional hydraulic shock absorbers (front & rear, CLEARLY SEPARATE from Orange EM generator)
  const shocks = [
    { ...makeConventionalShock(materials), upper: new THREE.Vector3(TRUCK.frontAxleX - 0.24, TRUCK.railMidY - 0.02, 0.62), lower: new THREE.Vector3(TRUCK.frontAxleX - 0.06, TRUCK.axleY0 + 0.04, 0.62), axle: 'front' },
    { ...makeConventionalShock(materials), upper: new THREE.Vector3(TRUCK.frontAxleX - 0.24, TRUCK.railMidY - 0.02, -0.62), lower: new THREE.Vector3(TRUCK.frontAxleX - 0.06, TRUCK.axleY0 + 0.04, -0.62), axle: 'front' },
    { ...makeConventionalShock(materials), upper: new THREE.Vector3(TRUCK.rearAxleX - 0.34, TRUCK.railMidY - 0.02, 0.65), lower: new THREE.Vector3(TRUCK.rearAxleX - 0.14, TRUCK.axleY0 + 0.02, 0.65), axle: 'rear' },
    { ...makeConventionalShock(materials), upper: new THREE.Vector3(TRUCK.rearAxleX - 0.34, TRUCK.railMidY - 0.02, -0.65), lower: new THREE.Vector3(TRUCK.rearAxleX - 0.14, TRUCK.axleY0 + 0.02, -0.65), axle: 'rear' },
  ];
  shocks.forEach((s) => root.add(s.outer, s.piston));

  // Color-coded power cables linking the 3 harvesters into the Common Conditioning Rack (in chassisGroup local coords!)
  const tengCable = makePowerCable([
    [-0.21, 0.14, 0.69],
    [-0.22, 0.22, 0.36],
    [-0.14, 0.26, -0.02],
  ], COLORS.teng);
  const suspCable = makePowerCable([
    [-1.14, 0.03, 0.67],
    [-0.86, 0.18, 0.42],
    [-0.50, 0.22, -0.10],
    [-0.14, 0.24, -0.24],
  ], COLORS.suspension);
  const engineCable = makePowerCable([
    [1.60, 0.52, 0.52],
    [1.08, 0.44, 0.44],
    [0.42, 0.28, 0.24],
    [-0.14, 0.22, -0.46],
  ], COLORS.engine);

  [tengCable, suspCable, engineCable].forEach((c) => {
    chassisGroup.add(c.tube);
    c.beads.forEach((b) => chassisGroup.add(b.mesh));
  });

  const tmpUp = new THREE.Vector3();
  const tmpLo = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);

  function update(sim, dt) {
    const susp = sim.suspension;
    const eng = sim.engine;
    const elec = sim.electrical;

    // 1. Update sprung chassis pitch & heave
    chassisGroup.position.y = TRUCK.railMidY + susp.yc;
    chassisGroup.rotation.z = susp.pitch;

    // 2. Update unsprung axles & wheel spin
    frontAxleGroup.position.y = TRUCK.axleY0 + susp.yuf;
    rearAxleGroup.position.y = TRUCK.axleY0 + susp.yur;

    fWheelL.rotation.z = susp.wheelAngle;
    fWheelR.rotation.z = susp.wheelAngle;
    rWheelL.rotation.z = susp.wheelAngle;
    rWheelR.rotation.z = susp.wheelAngle;

    // Slight leaf spring visual arch flattening under compression
    const fComp = susp.yuf - susp.getChassisHeightAt(TRUCK.frontAxleX);
    const rComp = susp.yur - susp.getChassisHeightAt(TRUCK.rearAxleX);
    fSpringL.scale.y = 1 - fComp * 1.4;
    fSpringR.scale.y = 1 - fComp * 1.4;
    rSpringL.scale.y = 1 - rComp * 1.4;
    rSpringR.scale.y = 1 - rComp * 1.4;

    // 3. Engine subtle multi-axis vibration + rotating cooling fan
    engine.position.set(
      engineBasePos.x + eng.engineOffset.x,
      engineBasePos.y + eng.engineOffset.y,
      engineBasePos.z + eng.engineOffset.z
    );
    engine.rotation.set(eng.engineRot.x, 0, eng.engineRot.z);
    fanHub.rotation.x = eng.fanAngle;

    // 4. Driveshaft links gearbox to rear differential smoothly
    const dsFrontY = TRUCK.railMidY + susp.yc + susp.pitch * 0.62 - 0.14;
    const dsRearY = TRUCK.axleY0 + susp.yur;
    driveshaft.position.set(-0.56, (dsFrontY + dsRearY) * 0.5, 0);
    driveshaft.rotation.z = Math.PI / 2 - Math.atan2(dsFrontY - dsRearY, 2.35);
    driveshaft.rotation.x = -susp.wheelAngle * 2.8;

    // 5. Dynamic alignment of conventional shock absorbers
    shocks.forEach((s) => {
      const localUp = s.upper;
      const yUp = localUp.y + susp.yc + susp.pitch * localUp.x;
      const yLo = s.lower.y + (s.axle === 'front' ? susp.yuf : susp.yur);
      tmpUp.set(localUp.x, yUp, localUp.z);
      tmpLo.set(s.lower.x, yLo, s.lower.z);
      tmpDir.subVectors(tmpUp, tmpLo).normalize();

      s.outer.position.copy(tmpUp);
      s.outer.quaternion.setFromUnitVectors(upAxis, tmpDir);
      s.piston.position.copy(tmpLo);
      s.piston.quaternion.setFromUnitVectors(upAxis, tmpDir);
    });

    // 6. Common Energy Storage SOC bar & channel pulse LEDs + animated cable beads
    const socFrac = Math.min(1, Math.max(0.03, elec.commonStorage.socPct / 100));
    socBar.scale.x = socFrac;
    socBar.position.x = -0.14 - 0.12 * (1 - socFrac);

    const tengAct = Math.min(1, Math.abs(elec.channels.teng.vRaw) / 140);
    const suspAct = Math.min(1, Math.abs(elec.channels.suspension.vRaw) / 14);
    const engAct = Math.min(1, Math.abs(elec.channels.engine.vRaw) / 4.5);

    leds.teng.emissiveIntensity = 0.12 + tengAct * 1.4;
    leds.suspension.emissiveIntensity = 0.12 + suspAct * 1.4;
    leds.engine.emissiveIntensity = 0.12 + engAct * 1.4;

    tengCable.update(dt, tengAct);
    suspCable.update(dt, suspAct);
    engineCable.update(dt, engAct);
  }

  function setTransparent(isTransparent) {
    cabShellParts.visible = isTransparent;
  }

  return {
    root,
    chassisGroup,
    rearAxleGroup,
    engine,
    update,
    setTransparent,
  };
}

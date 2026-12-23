export const COLORS = {
  teng: 0x2e8bff,
  tengHex: '#2e8bff',
  tengGlow: 0x6cb8ff,
  suspension: 0xff7b1c,
  suspensionHex: '#ff7b1c',
  suspensionGlow: 0xffa652,
  engine: 0x00d4e6,
  engineHex: '#00d4e6',
  engineGlow: 0x5ff2ff,

  steel: 0x7a8594,
  chassisSteel: 0x3b4452,
  darkSteel: 0x262d37,
  castIron: 0x454c56,
  aluminum: 0xd5dde6,
  chrome: 0xebf1f7,
  copper: 0xc96e34,
  brass: 0xc8a454,
  rubber: 0x1d2026,
  cabPaint: 0xcfd6de,
  cabAccent: 0x3b4d63,
  pdms: 0x6fb2ff,
  magnetN: 0xd93c3c,
  magnetS: 0x2c66db,
  endStop: 0x25282e,
  warningAmber: 0xf5b041,
  warningAmberHex: '#f5b041',
  road: 0x22272f,
  roadLine: 0xc8ced6,
};

export const TRUCK = {
  wheelRadius: 0.52,
  frontTireWidth: 0.27,
  rearTireWidth: 0.32,
  frontAxleX: 1.85,
  rearAxleX: -1.75,
  wheelBase: 3.60,
  frontTrackHalfZ: 0.95,
  rearTrackHalfZ: 0.99,
  axleY0: 0.52,

  railHalfZ: 0.46,
  railHeight: 0.24,
  railMidY: 0.96,
  railBottomY: 0.84,
  railTopY: 1.08,
  railMinX: -2.90,
  railMaxX: 2.75,
  railWebThick: 0.024,
  railFlangeWidth: 0.095,
  railFlangeThick: 0.022,
};

export const TENG_CFG = {
  // World position of enclosure center at chassis neutral
  mountPos: { x: 0.05, y: 1.00, z: 0.74 },
  enclosure: { w: 0.46, h: 0.42, d: 0.36 },
  pdmsInnerY: 0.130,
  electrodeY: 0.146,
  plateBackY: 0.168,
  mass: { w: 0.25, h: 0.090, d: 0.19 },
  massHalfH: 0.045,
  springAnchorY: 0.174,
  massFlangeY: 0.009,
  springOffsets: [
    [-0.155, -0.092],
    [0.155, -0.092],
    [-0.155, 0.092],
    [0.155, 0.092],
  ],
  visualGap: 0.085, // 0.130 - 0.045

  // Illustrative physics parameters
  proofMassKg: 0.65,
  gapUpperM: 0.022,
  gapLowerM: 0.022,
  totalSpringK: 220, // N/m across all 8 springs (4 upper + 4 lower)
  dampingC: 1.45, // N*s/m mechanical/air damping
  contactK: 28000, // N/m PDMS + elastomer contact stiffness
  contactC: 48, // N*s/m contact damping
  maxIndentM: 0.004,

  // Illustrative triboelectric parameters (pulsed HV, low current)
  surfaceChargeDensity: 3.4e-5, // C/m^2
  contactAreaM2: 0.032, // m^2
  pdmsThicknessM: 0.0012, // m
  pdmsEpsR: 2.8,
  eps0: 8.8541878e-12,
  loadResistanceOhm: 10e6, // 10 MOhm
  voltageClampV: 240, // Zener/MOV protection clamp
  rectifierDropV: 1.4,
  capCapacitanceF: 47e-6, // 47 uF buffer
};

export const SUSP_GEN_CFG = {
  // Exact world coordinates of clevis pin joints at static equilibrium
  upperPinLocal: { x: -1.06, y: 1.12, z: 0.69 },
  lowerPinLocal: { x: -1.06, y: 0.44, z: 0.69 },
  nominalLength: 0.68, // 1.12 - 0.44
  maxStrokeM: 0.085, // ±85 mm travel limits (mechanical end stops)

  // Housing geometry relative to upper pin along housing axis (downward = negative Y)
  housingTopOffset: -0.04,
  housingBottomOffset: -0.42,
  housingRadius: 0.068,
  coilCenters: [-0.155, -0.230, -0.305],
  coilHeight: 0.052,
  coilInnerR: 0.040,
  coilOuterR: 0.059,
  magnetHeight: 0.120,
  magnetRadius: 0.033,
  shaftRadius: 0.014,
  shaftLength: 0.53,
  neutralMagnetCenter: -0.230,

  // Illustrative electromagnetic parameters (3 series copper coils)
  turnsTotal: 900, // 3 x 300 turns
  peakFluxGradient: 0.048, // Wb/m (so N * dPhi/ds peak ~ 43.2 V/(m/s))
  fluxSpreadM: 0.072,
  coilResistanceOhm: 6.5,
  loadResistanceOhm: 14.0,
  rectifierDropV: 0.9, // Schottky bridge
  capCapacitanceF: 0.047, // 47 mF supercap stage
};

export const ENGINE_GEN_CFG = {
  // Mounted rigidly to engine block +Z side
  mountLocalToEngine: { x: 0.02, y: 0.18, z: 0.54 },
  housingRadius: 0.098,
  housingHeight: 0.41,
  innerHalfH: 0.186,
  coilHeight: 0.064,
  coilInnerR: 0.044,
  coilOuterR: 0.068,
  guideRodX: 0.079,
  guideRodR: 0.006,
  magnetHeight: 0.074,
  magnetRadius: 0.035,
  massBlockHalfH: 0.088, // yokes clear coil (±0.032) even at max stroke (±0.048)
  visualMaxDisp: 0.048,

  // Illustrative spring-mass electromagnetic parameters
  proofMassKg: 0.48,
  springK: 4200, // N/m -> f_n ≈ 14.9 Hz
  dampingC: 3.6, // N*s/m
  maxDispM: 0.018, // ±18 mm mechanical end stops
  turns: 620,
  peakFluxGradient: 0.011, // Wb/m -> ~6.8 V/(m/s)
  fluxSpreadM: 0.020,
  coilResistanceOhm: 8.2,
  loadResistanceOhm: 18.0,
  rectifierDropV: 0.9,
  capCapacitanceF: 0.022, // 22 mF
};

export const DEFAULT_PARAMS = {
  running: true,
  speedMultiplier: 1.0, // 0.25 slow, 1.0 normal, 2.2 fast
  chassisEnabled: true,
  suspensionEnabled: true,
  engineEnabled: true,

  // Adjustable controls
  chassisAmpMm: 14, // 0..32 mm structural vibration amplitude
  chassisFreqHz: 2.8, // 0.5..8 Hz
  suspensionDispScale: 1.0, // 0..1.8 scaling on suspension travel/excitation
  roadBumpIntensity: 0.85, // 0..1.8
  engineAmpMm: 1.8, // 0..4.5 mm subtle realistic housing vibration
  engineFreqHz: 15.0, // 6..32 Hz

  // Visual toggles
  transparentEnclosures: true,
  explodedView: false,
  explodedTarget: 'all', // 'all' | 'teng' | 'suspension' | 'engine'
  showCallouts: true,
  showFieldLines: true,
};

export const VEHICLE_PHYS = {
  sprungMassKg: 4200,
  pitchInertia: 7200,
  unsprungFrontKg: 340,
  unsprungRearKg: 520,
  springFrontK: 135000, // N/m
  springRearK: 185000, // N/m
  shockFrontC: 11500, // N*s/m
  shockRearC: 14500, // N*s/m
  tireK: 920000, // N/m
  tireC: 2400, // N*s/m
  forwardSpeedMs: 5.5, // ~20 km/h engineering test track speed
  bumpSpacingM: 10.5,
  bumpWidthM: 2.1,
  bumpBaseHeightM: 0.068,
};

export const CAMERA_PRESETS = {
  truck: {
    label: 'Complete Truck',
    pos: [5.9, 3.1, 6.2],
    target: [0.0, 1.02, 0.15],
  },
  teng: {
    label: 'Chassis DIV-TENG',
    pos: [0.95, 1.38, 1.85],
    target: [0.05, 1.00, 0.72],
  },
  suspension: {
    label: 'Suspension EM',
    pos: [-0.25, 1.08, 1.92],
    target: [-1.18, 0.77, 0.65],
  },
  engine: {
    label: 'Engine Harvester',
    pos: [2.42, 1.66, 1.56],
    target: [1.72, 1.35, 0.45],
  },
  internal: {
    label: 'Internal Cutaway',
    pos: [0.35, 1.12, 1.46],
    target: [0.05, 1.00, 0.74],
  },
  front: {
    label: 'Front',
    pos: [6.8, 1.35, 0.0],
    target: [0.1, 1.02, 0.1],
  },
  side: {
    label: 'Side',
    pos: [0.0, 1.25, 7.6],
    target: [-0.05, 1.02, 0.0],
  },
  top: {
    label: 'Top',
    pos: [0.0, 8.6, 0.01],
    target: [0.0, 0.9, 0.0],
  },
  iso: {
    label: 'Isometric',
    pos: [5.5, 4.3, 5.5],
    target: [0.0, 0.98, 0.05],
  },
};

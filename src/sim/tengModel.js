import { TENG_CFG } from '../config/constants.js';

/**
 * System 1 — Chassis Double-Impact Triboelectric Nanogenerator (DIV-TENG)
 *
 * Strictly models:
 *  - Fixed outer enclosure rigidly attached to the chassis rail (follows chassis vibration)
 *  - Fixed upper plate (Al electrode + PDMS triboelectric layer)
 *  - Fixed lower plate (Al electrode + PDMS triboelectric layer)
 *  - ONE central suspended movable proof mass
 *  - FOUR upper supporting springs + FOUR lower supporting springs (symmetric preload)
 *  - Separate upper and lower clearances at neutral (never simultaneous contact)
 *  - Contact-separation surface charge transfer producing high-voltage, low-current pulses
 */
export class TengModel {
  constructor() {
    this.reset();
  }

  reset() {
    this.z = 0; // proof mass displacement relative to enclosure [m] (+ up, - down)
    this.vz = 0; // proof mass velocity relative to enclosure [m/s]
    this.enclosureDisp = 0; // structural chassis vibration input [m]
    this.enclosureWorldYOffset = 0; // combined chassis heave + structural vibration [m]
    this.enclosureVel = 0;
    this.enclosureAccel = 0;

    this.contactState = 'neutral'; // 'neutral' | 'upper' | 'lower'
    this.phaseLabel = 'NEUTRAL POSITION';
    this.prevContactState = 'neutral';
    this.upperImpactFlash = 0; // 0..1 visual glow decay
    this.lowerImpactFlash = 0;
    this.upperImpactCount = 0;
    this.lowerImpactCount = 0;

    // Triboelectric surface charge tracking (contact electrification memory)
    this.upperSurfaceCharge = 0.0; // fraction 0..1 of saturation sigma0
    this.lowerSurfaceCharge = 0.0;
    this.transferredQ = 0; // capacitor/load charge [C]

    // Electrical instantaneous outputs
    this.voc = 0; // open-circuit voltage [V]
    this.vLoad = 0; // voltage across load resistor [V]
    this.currentA = 0; // current [A] (microamp range)
    this.rawPowerW = 0; // instantaneous power [W]
    this.clampActive = false;

    // Visual charge indicator levels (-1..+1)
    this.upperChargeIntensity = 0;
    this.lowerChargeIntensity = 0;
    this.motionDir = 0; // -1, 0, +1
  }

  step(dt, simTime, params, chassisRoadOffset = 0, chassisRoadAccel = 0) {
    const {
      proofMassKg: m,
      gapUpperM,
      gapLowerM,
      totalSpringK: k,
      dampingC: c,
      contactK,
      contactC,
      maxIndentM,
      surfaceChargeDensity: sigma0,
      contactAreaM2: area,
      pdmsThicknessM: tPdms,
      pdmsEpsR: epsR,
      eps0,
      loadResistanceOhm: rLoad,
      voltageClampV,
    } = TENG_CFG;

    const enabled = params.chassisEnabled;
    const ampM = enabled ? params.chassisAmpMm * 0.001 : 0;
    const omega = 2 * Math.PI * params.chassisFreqHz;

    // Structural chassis vibration excitation (primary + subtle second harmonic)
    const structDisp = ampM * (Math.sin(omega * simTime) + 0.18 * Math.sin(2 * omega * simTime + 0.4));
    const structVel = ampM * omega * (Math.cos(omega * simTime) + 0.36 * Math.cos(2 * omega * simTime + 0.4));
    const structAccel = -ampM * omega * omega * (Math.sin(omega * simTime) + 0.72 * Math.sin(2 * omega * simTime + 0.4));

    const totalAccel = (enabled ? structAccel : 0) + chassisRoadAccel;
    this.enclosureDisp = structDisp;
    this.enclosureWorldYOffset = (enabled ? structDisp : 0) + chassisRoadOffset;
    this.enclosureVel = enabled ? structVel : 0;
    this.enclosureAccel = totalAccel;

    // Sub-stepped integration to resolve stiff PDMS contact & RC pulse dynamics cleanly
    const substeps = 20;
    const h = dt / substeps;
    const d0 = tPdms / epsR; // effective dielectric thickness [m]

    let peakAbsV = 0;
    let peakVSigned = 0;
    let peakISigned = 0;
    let sawUpper = false;
    let sawLower = false;
    let clampHit = false;

    for (let i = 0; i < substeps; i++) {
      // Supporting spring + damping force (all 8 springs symmetric around neutral z = 0)
      let fSpring = -k * this.z - c * this.vz;

      // Penalty contact forces strictly when clearance is reached (impossible to hit both simultaneously)
      let fContact = 0;
      if (this.z > gapUpperM) {
        const pen = this.z - gapUpperM;
        fContact = -(contactK * pen + contactC * Math.max(0, this.vz));
        sawUpper = true;
      } else if (this.z < -gapLowerM) {
        const pen = -gapLowerM - this.z;
        fContact = contactK * pen + contactC * Math.max(0, -this.vz);
        sawLower = true;
      }

      // Inertial forcing in enclosure frame: m z'' = F_spring + F_contact - m * a_enc
      const az = (fSpring + fContact) / m - totalAccel;
      this.vz += az * h;
      this.z += this.vz * h;

      // Hard physical clamp preventing visual/mechanical penetration past PDMS surface
      const hardLimit = gapUpperM + maxIndentM;
      if (this.z > hardLimit) {
        this.z = hardLimit;
        if (this.vz > 0) this.vz *= -0.35;
      } else if (this.z < -(gapLowerM + maxIndentM)) {
        this.z = -(gapLowerM + maxIndentM);
        if (this.vz < 0) this.vz *= -0.35;
      }

      // Contact electrification charge build-up (builds toward 1.0 on real contact)
      if (this.z >= gapUpperM - 0.0005) {
        this.upperSurfaceCharge = Math.min(1.0, this.upperSurfaceCharge + h * 18.0);
      } else {
        this.upperSurfaceCharge = Math.max(0.25 * (this.upperImpactCount > 0 ? 1 : 0), this.upperSurfaceCharge - h * 0.08);
      }

      if (this.z <= -gapLowerM + 0.0005) {
        this.lowerSurfaceCharge = Math.min(1.0, this.lowerSurfaceCharge + h * 18.0);
      } else {
        this.lowerSurfaceCharge = Math.max(0.25 * (this.lowerImpactCount > 0 ? 1 : 0), this.lowerSurfaceCharge - h * 0.08);
      }

      // Double-impact contact-separation triboelectric RC model
      const dUpper = Math.max(0, gapUpperM - this.z);
      const dLower = Math.max(0, gapLowerM + this.z);

      const sigU = sigma0 * this.upperSurfaceCharge;
      const sigL = sigma0 * this.lowerSurfaceCharge;

      // Differential potential from upper & lower contact-separation pairs
      // As mass approaches upper plate (dUpper -> 0), upper Voc swings down; on separation swings up.
      const vocUpper = (sigU * dUpper) / eps0;
      const vocLower = (sigL * dLower) / eps0;
      // Scale factor accounts for finite edge/fringing field & series-parallel plate geometry
      const rawVoc = (vocUpper - vocLower) * 0.0018;

      const cUpper = (eps0 * area) / (d0 + dUpper);
      const cLower = (eps0 * area) / (d0 + dLower);
      const cEq = cUpper + cLower;

      // dQ/dt = (Voc - Q / C_eq) / R_load  -> I_load = dQ/dt
      let iLoad = (rawVoc - this.transferredQ / cEq) / rLoad;
      let vLoad = iLoad * rLoad;

      // Protection clamp (Zener/MOV transient suppressor)
      if (Math.abs(vLoad) > voltageClampV) {
        clampHit = true;
        vLoad = Math.sign(vLoad) * voltageClampV;
        iLoad = vLoad / rLoad;
      }

      this.transferredQ += iLoad * h;

      if (Math.abs(vLoad) > peakAbsV) {
        peakAbsV = Math.abs(vLoad);
        peakVSigned = vLoad;
        peakISigned = iLoad;
      }
    }

    // Track discrete contact events & 9-step operating phase label
    const atUpper = sawUpper || this.z >= gapUpperM - 0.0005;
    const atLower = sawLower || this.z <= -gapLowerM + 0.0005;

    // Guarantee mutual exclusion (never simultaneous)
    if (atUpper && !atLower) {
      this.contactState = 'upper';
      if (this.prevContactState !== 'upper') {
        this.upperImpactCount += 1;
        this.upperImpactFlash = 1.0;
      }
    } else if (atLower && !atUpper) {
      this.contactState = 'lower';
      if (this.prevContactState !== 'lower') {
        this.lowerImpactCount += 1;
        this.lowerImpactFlash = 1.0;
      }
    } else {
      this.contactState = 'neutral';
    }

    this.upperImpactFlash = Math.max(0, this.upperImpactFlash - dt * 3.8);
    this.lowerImpactFlash = Math.max(0, this.lowerImpactFlash - dt * 3.8);

    // Derive descriptive mechanical phase matching Section 3 sequence
    if (!enabled && Math.abs(this.z) < 0.001 && Math.abs(this.vz) < 0.005) {
      this.phaseLabel = 'NEUTRAL POSITION';
      this.motionDir = 0;
    } else if (this.contactState === 'upper') {
      this.phaseLabel = 'UPPER CONTACT (IMPACT)';
      this.motionDir = 0;
    } else if (this.contactState === 'lower') {
      this.phaseLabel = 'LOWER CONTACT (IMPACT)';
      this.motionDir = 0;
    } else if (this.prevContactState === 'upper' || (this.z > gapUpperM * 0.45 && this.vz < -0.01)) {
      this.phaseLabel = 'SEPARATING FROM UPPER';
      this.motionDir = -1;
    } else if (this.prevContactState === 'lower' || (this.z < -gapLowerM * 0.45 && this.vz > 0.01)) {
      this.phaseLabel = 'SEPARATING FROM LOWER';
      this.motionDir = 1;
    } else if (this.vz > 0.015) {
      this.phaseLabel = this.z < -0.002 ? 'RETURNING TO NEUTRAL (UP)' : 'MOVING UPWARD';
      this.motionDir = 1;
    } else if (this.vz < -0.015) {
      this.phaseLabel = this.z > 0.002 ? 'RETURNING TO NEUTRAL (DOWN)' : 'MOVING DOWNWARD';
      this.motionDir = -1;
    } else {
      this.phaseLabel = 'NEUTRAL POSITION';
      this.motionDir = 0;
    }

    this.prevContactState = this.contactState;

    // Charge symbol visibility intensity peaks during contact & immediately after separation
    this.upperChargeIntensity = Math.max(this.upperImpactFlash, this.upperSurfaceCharge * (Math.abs(peakVSigned) > 6 ? 0.85 : 0.35));
    this.lowerChargeIntensity = Math.max(this.lowerImpactFlash, this.lowerSurfaceCharge * (Math.abs(peakVSigned) > 6 ? 0.85 : 0.35));

    // Electrical readout (zero noise floor when stationary)
    const isMoving = Math.abs(this.vz) > 0.001 || this.contactState !== 'neutral';
    this.voc = isMoving ? peakVSigned * 1.15 : 0;
    this.vLoad = isMoving ? peakVSigned : 0;
    this.currentA = isMoving ? peakISigned : 0;
    this.rawPowerW = Math.abs(this.vLoad * this.currentA);
    this.clampActive = clampHit;
  }

  /** Visual displacement inside cutaway housing (-visualGap .. +visualGap) */
  getVisualDisp() {
    const ratio = this.z / TENG_CFG.gapUpperM;
    const clamped = ratio < -1 ? -1 : ratio > 1 ? 1 : ratio;
    return clamped * TENG_CFG.visualGap;
  }
}

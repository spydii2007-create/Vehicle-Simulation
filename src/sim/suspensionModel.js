import { SUSP_GEN_CFG, TRUCK, VEHICLE_PHYS } from '../config/constants.js';
import { sampleRoadElevation } from './roadModel.js';

/**
 * Spatial flux-linkage derivative K_e(stroke) = N * dPhi/ds [V / (m/s)]
 * for 3 axially stacked series-wound stationary copper coils traversed by
 * an alternating N/S permanent magnet stack coupled directly to the axle.
 * Positive across the working stroke so polarity reverses strictly with velocity sign.
 */
export function computeSuspensionKe(strokeM) {
  const { turnsTotal, peakFluxGradient, fluxSpreadM, maxStrokeM } = SUSP_GEN_CFG;
  const normalized = strokeM / maxStrokeM;
  // Mild spatial modulation reflecting the 3 discrete bobbin coils
  const coilRipple = 0.88 + 0.12 * Math.cos(normalized * Math.PI * 2.5);
  const envelope = Math.exp(-(strokeM * strokeM) / (2 * fluxSpreadM * fluxSpreadM));
  return turnsTotal * peakFluxGradient * envelope * coilRipple;
}

export class SuspensionModel {
  constructor() {
    this.reset();
  }

  reset() {
    // Sprung chassis pitch/heave states
    this.yc = 0; // chassis CG heave [m]
    this.vyc = 0;
    this.pitch = 0; // nose-up positive [rad] (front +X moves +pitch*x)
    this.vpitch = 0;

    // Unsprung axle vertical states
    this.yuf = 0; // front axle displacement [m]
    this.vyuf = 0;
    this.yur = 0; // rear axle displacement [m]
    this.vyur = 0;

    // Road samples
    this.roadFront = 0;
    this.roadRear = 0;
    this.wheelAngle = 0;

    // Instantaneous chassis accelerations for coupling into TENG
    this.ayc = 0;
    this.apitch = 0;

    // Rear linear EM generator exact kinematic outputs
    this.upperPinWorld = { ...SUSP_GEN_CFG.upperPinLocal };
    this.lowerPinWorld = { ...SUSP_GEN_CFG.lowerPinLocal };
    this.pinDistance = SUSP_GEN_CFG.nominalLength;
    this.strokeM = 0; // + = compression (shorter), - = rebound (longer)
    this.strokeVelMs = 0;
    this.hitUpperStop = false;
    this.hitLowerStop = false;

    // Electromagnetic outputs (pre-rectifier)
    this.ke = computeSuspensionKe(0);
    this.voc = 0; // V = -N dPhi/dt
    this.currentA = 0;
    this.emDampingForceN = 0;
    this.rawPowerW = 0;
    this.direction = 'neutral'; // 'compression' | 'rebound' | 'neutral'
    this.coilFlux = [0, 0, 0];
  }

  step(dt, xTruck, params) {
    const enabled = params.suspensionEnabled;
    const bumpIntensity = enabled ? params.roadBumpIntensity * params.suspensionDispScale : 0;
    const roadSpeed = enabled ? VEHICLE_PHYS.forwardSpeedMs : 0;

    // Wheel spin matches truck travel over road
    this.wheelAngle -= (roadSpeed * dt) / TRUCK.wheelRadius;

    // Sample road at front and rear tire contact patches
    const rf = sampleRoadElevation(xTruck + TRUCK.frontAxleX, bumpIntensity);
    const rr = sampleRoadElevation(xTruck + TRUCK.rearAxleX, bumpIntensity);
    this.roadFront = rf;
    this.roadRear = rr;

    if (!enabled) {
      // Smoothly settle suspension to static equilibrium when disabled
      const settle = Math.exp(-dt * 8.0);
      this.yc *= settle;
      this.vyc *= settle;
      this.pitch *= settle;
      this.vpitch *= settle;
      this.yuf *= settle;
      this.vyuf *= settle;
      this.yur *= settle;
      this.vyur *= settle;
      this.ayc = 0;
      this.apitch = 0;
      this._updateKinematicsAndEM(0, false);
      return;
    }

    const {
      sprungMassKg: ms,
      pitchInertia: Ip,
      unsprungFrontKg: muf,
      unsprungRearKg: mur,
      springFrontK: kf,
      springRearK: kr,
      shockFrontC: cf,
      shockRearC: cr,
      tireK: kt,
      tireC: ct,
      frontAxleX = TRUCK.frontAxleX,
      rearAxleX = TRUCK.rearAxleX,
    } = VEHICLE_PHYS;

    const { maxStrokeM, coilResistanceOhm, loadResistanceOhm } = SUSP_GEN_CFG;
    const rTotal = coilResistanceOhm + loadResistanceOhm;

    // Sub-step semi-implicit Euler for stiff tire springs
    const substeps = 12;
    const h = dt / substeps;

    let lastAyc = 0;
    let lastApitch = 0;

    for (let i = 0; i < substeps; i++) {
      const ycf = this.yc + this.pitch * frontAxleX;
      const vycf = this.vyc + this.vpitch * frontAxleX;
      const ycr = this.yc + this.pitch * rearAxleX;
      const vycr = this.vyc + this.vpitch * rearAxleX;

      // Suspension deflection (positive = compression)
      const compF = this.yuf - ycf;
      const vcompF = this.vyuf - vycf;
      const compR = this.yur - ycr;
      const vcompR = this.vyur - vycr;

      // Additional electromagnetic damping from System 2 (rear axle)
      const keNow = computeSuspensionKe(compR);
      const cEm = (keNow * keNow) / rTotal;

      // Progressive elastomeric bump stops near ±maxStrokeM
      const stopK = 480000;
      const stopC = 8500;
      let fStopF = 0;
      if (compF > maxStrokeM * 0.85) {
        fStopF = stopK * (compF - maxStrokeM * 0.85) + stopC * Math.max(0, vcompF);
      } else if (compF < -maxStrokeM * 0.85) {
        fStopF = stopK * (compF + maxStrokeM * 0.85) + stopC * Math.min(0, vcompF);
      }

      let fStopR = 0;
      if (compR > maxStrokeM * 0.85) {
        fStopR = stopK * (compR - maxStrokeM * 0.85) + stopC * Math.max(0, vcompR);
      } else if (compR < -maxStrokeM * 0.85) {
        fStopR = stopK * (compR + maxStrokeM * 0.85) + stopC * Math.min(0, vcompR);
      }

      // Forces exerted by suspension UP on sprung chassis
      const fSuspF = kf * compF + cf * vcompF + fStopF;
      const fSuspR = kr * compR + (cr + cEm) * vcompR + fStopR;

      // Tire forces exerted UP on unsprung axles (approx road vel = 0 per substep with heavy tire damping)
      const fTireF = kt * (rf - this.yuf) - ct * this.vyuf;
      const fTireR = kt * (rr - this.yur) - ct * this.vyur;

      const ayc = (fSuspF + fSuspR) / ms;
      const apitch = (fSuspF * frontAxleX + fSuspR * rearAxleX) / Ip;
      const ayuf = (fTireF - fSuspF) / muf;
      const ayur = (fTireR - fSuspR) / mur;

      this.vyc += ayc * h;
      this.yc += this.vyc * h;
      this.vpitch += apitch * h;
      this.pitch += this.vpitch * h;

      this.vyuf += ayuf * h;
      this.yuf += this.vyuf * h;
      this.vyur += ayur * h;
      this.yur += this.vyur * h;

      // Safety clamps against extreme numerical/slider excursion
      this.yc = clamp(this.yc, -0.14, 0.14);
      this.pitch = clamp(this.pitch, -0.055, 0.055);
      this.yuf = clamp(this.yuf, -0.14, 0.14);
      this.yur = clamp(this.yur, -0.14, 0.14);

      lastAyc = ayc;
      lastApitch = apitch;
    }

    this.ayc = lastAyc;
    this.apitch = lastApitch;
    this._updateKinematicsAndEM(params.suspensionDispScale, true);
  }

  /**
   * Computes exact world-space mounting pin coordinates for the rear suspension
   * linear generator and derives true pin-to-pin stroke + Faraday voltage V = -N dPhi/dt.
   */
  _updateKinematicsAndEM(dispScale, active) {
    const {
      upperPinLocal,
      lowerPinLocal,
      nominalLength,
      maxStrokeM,
      coilCenters,
      coilResistanceOhm,
      loadResistanceOhm,
    } = SUSP_GEN_CFG;

    // Upper pin rigidly bolted to chassis rail at x = upperPinLocal.x
    const yUpper = upperPinLocal.y + this.yc + this.pitch * upperPinLocal.x;
    // Lower pin rigidly coupled via forged axle extension bracket to rear axle
    const yLower = lowerPinLocal.y + this.yur;

    this.upperPinWorld = { x: upperPinLocal.x, y: yUpper, z: upperPinLocal.z };
    this.lowerPinWorld = { x: lowerPinLocal.x, y: yLower, z: lowerPinLocal.z };

    const rawPinDist = Math.abs(yUpper - yLower);
    const rawStroke = nominalLength - rawPinDist; // + = compression

    // Enforce physical mechanical end stops
    this.hitUpperStop = rawStroke >= maxStrokeM - 0.002;
    this.hitLowerStop = rawStroke <= -maxStrokeM + 0.002;
    const clampedStroke = clamp(rawStroke, -maxStrokeM, maxStrokeM);

    // Relative velocity along generator axis (compression positive)
    const vUpper = this.vyc + this.vpitch * upperPinLocal.x;
    const vLower = this.vyur;
    const strokeVel = active ? vLower - vUpper : 0;

    // Zero velocity pushing further into an active end stop
    let effectiveVel = strokeVel;
    if ((this.hitUpperStop && strokeVel > 0) || (this.hitLowerStop && strokeVel < 0)) {
      effectiveVel = 0;
    }

    this.strokeM = clampedStroke;
    this.pinDistance = nominalLength - clampedStroke;
    this.strokeVelMs = effectiveVel;

    if (effectiveVel > 0.008) {
      this.direction = 'compression';
    } else if (effectiveVel < -0.008) {
      this.direction = 'rebound';
    } else {
      this.direction = 'neutral';
    }

    // Faraday's Law: V = -N * dPhi/dt = -N * (dPhi/ds) * (ds/dt)
    const ke = computeSuspensionKe(clampedStroke);
    this.ke = ke;
    const voc = -ke * effectiveVel; // compression (+) => negative V, rebound (-) => positive V
    const rTotal = coilResistanceOhm + loadResistanceOhm;
    const currentA = voc / rTotal;

    this.voc = voc;
    this.currentA = currentA;
    this.emDampingForceN = ke * currentA; // F_em = K_e * I
    this.rawPowerW = currentA * currentA * loadResistanceOhm;

    // Relative local flux strength inside each of the 3 stationary coils for visualization
    const magCenter = SUSP_GEN_CFG.neutralMagnetCenter + clampedStroke;
    this.coilFlux = coilCenters.map((cY) => {
      const dist = magCenter - cY;
      return Math.exp(-(dist * dist) / (2 * 0.048 * 0.048)) * (Math.abs(voc) > 0.25 ? Math.sign(voc) : 0);
    });

    // Keep unused warning quiet if dispScale === 0
    if (dispScale <= 0 && active) {
      this.voc *= 0;
    }
  }

  getChassisHeightAt(x) {
    return this.yc + this.pitch * x;
  }

  getChassisAccelAt(x) {
    return this.ayc + this.apitch * x;
  }
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

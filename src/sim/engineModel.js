import { ENGINE_GEN_CFG } from '../config/constants.js';

/**
 * Spatial flux gradient K_e(z) = N * dPhi/dz [V / (m/s)] for the fixed copper coil
 * surrounding the suspended permanent magnet inside the engine vibration harvester.
 */
export function computeEngineKe(dispM) {
  const { turns, peakFluxGradient, fluxSpreadM } = ENGINE_GEN_CFG;
  const envelope = Math.exp(-(dispM * dispM) / (2 * fluxSpreadM * fluxSpreadM));
  return turns * peakFluxGradient * envelope;
}

/**
 * System 3 — Engine Spring-Mass Electromagnetic Harvester
 * Provisional engineering concept requiring experimental validation.
 *
 * Housing is rigidly bolted to the engine block structural bracket and follows
 * subtle multi-axis engine vibration. One suspended magnetic proof mass moves
 * linearly relative to the fixed copper coil due to inertia.
 */
export class EngineHarvesterModel {
  constructor() {
    this.reset();
  }

  reset() {
    // Engine housing micro-vibration offsets [m] & roll/pitch [rad]
    this.engineOffset = { x: 0, y: 0, z: 0 };
    this.engineRot = { x: 0, z: 0 };
    this.housingAccelY = 0;

    // Internal proof-mass relative state [m, m/s]
    this.z = 0;
    this.vz = 0;
    this.hitStop = false;

    // Electromagnetic induction (V = -N dPhi/dt)
    this.ke = computeEngineKe(0);
    this.voc = 0;
    this.currentA = 0;
    this.rawPowerW = 0;
    this.rpm = 0;
    this.fanAngle = 0;
    this.fluxIndicator = 0;
  }

  step(dt, simTime, params) {
    const {
      proofMassKg: m,
      springK: k,
      dampingC: c,
      maxDispM,
      coilResistanceOhm,
      loadResistanceOhm,
    } = ENGINE_GEN_CFG;

    const enabled = params.engineEnabled;
    const freqHz = params.engineFreqHz;
    const omega = 2 * Math.PI * freqHz;
    const ampM = enabled ? params.engineAmpMm * 0.001 : 0;

    // Equivalent illustrative diesel RPM mapped cleanly from primary vibration frequency
    this.rpm = enabled ? Math.round(650 + freqHz * 58) : 0;
    this.fanAngle += dt * (enabled ? 6.5 + freqHz * 0.65 : 0);

    // Subtle multi-axis engine vibration (avoiding cartoonish excessive shaking)
    const yDisp = ampM * (Math.sin(omega * simTime) + 0.28 * Math.sin(2 * omega * simTime + 0.5));
    const yAccel = -ampM * omega * omega * (Math.sin(omega * simTime) + 1.12 * Math.sin(2 * omega * simTime + 0.5));
    const xDisp = ampM * 0.24 * Math.sin(omega * simTime * 0.5 + 1.1);
    const zDisp = ampM * 0.30 * Math.cos(omega * simTime + 0.35);

    this.engineOffset = { x: xDisp, y: yDisp, z: zDisp };
    this.engineRot = {
      x: ampM * 0.9 * Math.sin(omega * simTime + 0.4), // subtle roll
      z: ampM * 0.45 * Math.cos(omega * simTime * 0.5), // subtle pitch
    };
    this.housingAccelY = enabled ? yAccel : 0;

    const rTotal = coilResistanceOhm + loadResistanceOhm;
    const substeps = 20;
    const h = dt / substeps;
    let stopTouched = false;

    for (let i = 0; i < substeps; i++) {
      const keNow = computeEngineKe(this.z);
      const cEm = (keNow * keNow) / rTotal;

      let fStop = 0;
      const stopK = 35000;
      if (this.z > maxDispM * 0.88) {
        fStop = -stopK * (this.z - maxDispM * 0.88);
        stopTouched = true;
      } else if (this.z < -maxDispM * 0.88) {
        fStop = -stopK * (this.z + maxDispM * 0.88);
        stopTouched = true;
      }

      const az = (-k * this.z - (c + cEm) * this.vz + fStop) / m - this.housingAccelY;
      this.vz += az * h;
      this.z += this.vz * h;

      if (this.z > maxDispM) {
        this.z = maxDispM;
        if (this.vz > 0) this.vz *= -0.25;
        stopTouched = true;
      } else if (this.z < -maxDispM) {
        this.z = -maxDispM;
        if (this.vz < 0) this.vz *= -0.25;
        stopTouched = true;
      }
    }

    this.hitStop = stopTouched;

    // Faraday induction V = -N * dPhi/dt
    const ke = computeEngineKe(this.z);
    this.ke = ke;
    const voc = -ke * this.vz;
    const currentA = voc / rTotal;

    this.voc = voc;
    this.currentA = currentA;
    this.rawPowerW = currentA * currentA * loadResistanceOhm;
    this.fluxIndicator = Math.max(-1, Math.min(1, voc / 6.0));
  }

  getVisualDisp() {
    const ratio = this.z / ENGINE_GEN_CFG.maxDispM;
    const clamped = ratio < -1 ? -1 : ratio > 1 ? 1 : ratio;
    return clamped * ENGINE_GEN_CFG.visualMaxDisp;
  }
}

import { ENGINE_GEN_CFG, SUSP_GEN_CFG, TENG_CFG } from '../config/constants.js';

const WAVE_SAMPLES = 96;

/**
 * Independent 3-channel electrical conditioning and common energy storage model.
 *
 * Each channel explicitly models:
 *   Source -> Full-Wave Rectifier -> Storage Capacitor -> Power Management -> Protection
 * All three conditioned outputs feed a single common energy storage unit without
 * assuming equal generation magnitude.
 *
 * Note: All values are illustrative simulation estimates, not experimentally validated measurements.
 */
export class ElectricalModel {
  constructor() {
    this.reset();
  }

  reset() {
    this.channels = {
      teng: this._makeChannel(TENG_CFG.capCapacitanceF, 'HV Pulsed'),
      suspension: this._makeChannel(SUSP_GEN_CFG.capCapacitanceF, 'EM Linear'),
      engine: this._makeChannel(ENGINE_GEN_CFG.capCapacitanceF, 'EM Concept'),
    };
    this.commonStorage = {
      capacityJ: 120.0, // illustrative 120 J supercapacitor/battery buffer
      energyJ: 0,
      socPct: 0,
      totalPowerW: 0,
    };
  }

  _makeChannel(capacitanceF, mode) {
    return {
      mode,
      capacitanceF,
      vRaw: 0, // AC / pulsed source voltage [V]
      vRect: 0, // rectified DC voltage [V]
      currentA: 0, // source/rectified current [A]
      vCap: 0, // conditioned storage capacitor voltage [V]
      powerW: 0, // instantaneous conditioned power [W]
      energyJ: 0, // accumulated energy [J]
      peakPowerW: 0,
      peakVoltageV: 0,
      rectifierActive: false,
      pmActive: false,
      protectionActive: false,
      waveform: new Float32Array(WAVE_SAMPLES),
      waveHead: 0,
    };
  }

  step(dt, teng, susp, eng) {
    this._updateChannel(this.channels.teng, dt, {
      vRaw: teng.vLoad,
      iRaw: teng.currentA,
      dropV: TENG_CFG.rectifierDropV,
      clampV: TENG_CFG.voltageClampV,
      protectionHit: teng.clampActive,
      pmEfficiency: 0.72, // HV-to-LV buck conditioning losses
      capBleedOhm: 6.5e6,
      busFeedRate: 0.25,
    });

    this._updateChannel(this.channels.suspension, dt, {
      vRaw: susp.voc,
      iRaw: susp.currentA,
      dropV: SUSP_GEN_CFG.rectifierDropV,
      clampV: 65,
      protectionHit: Math.abs(susp.voc) > 65,
      pmEfficiency: 0.84,
      capBleedOhm: 450,
      busFeedRate: 0.35,
    });

    this._updateChannel(this.channels.engine, dt, {
      vRaw: eng.voc,
      iRaw: eng.currentA,
      dropV: ENGINE_GEN_CFG.rectifierDropV,
      clampV: 35,
      protectionHit: Math.abs(eng.voc) > 35,
      pmEfficiency: 0.78,
      capBleedOhm: 600,
      busFeedRate: 0.30,
    });

    const totalP =
      this.channels.teng.powerW +
      this.channels.suspension.powerW +
      this.channels.engine.powerW;

    this.commonStorage.totalPowerW = totalP;
    this.commonStorage.energyJ = Math.min(
      this.commonStorage.capacityJ,
      this.channels.teng.energyJ +
        this.channels.suspension.energyJ +
        this.channels.engine.energyJ
    );
    this.commonStorage.socPct = (this.commonStorage.energyJ / this.commonStorage.capacityJ) * 100;
  }

  _updateChannel(ch, dt, spec) {
    const absV = Math.abs(spec.vRaw);
    const vRect = absV > spec.dropV ? Math.min(absV - spec.dropV, spec.clampV) : 0;
    const iAbs = absV > spec.dropV ? Math.abs(spec.iRaw) : 0;

    // Instantaneous conditioned power entering power management
    const pCond = vRect * iAbs * spec.pmEfficiency;

    // Storage capacitor charging dynamics (C dV/dt = I_charge - I_bleed - I_bus)
    const iBleed = ch.vCap / spec.capBleedOhm;
    const dv = ((iAbs * 0.85 - iBleed) * dt) / ch.capacitanceF;
    const targetCap = Math.min(spec.clampV * 0.85, Math.max(0, ch.vCap + dv - ch.vCap * spec.busFeedRate * dt));
    // Smooth capacitor rise/decay toward rectified envelope
    ch.vCap = targetCap < 1e-4 ? 0 : targetCap;

    ch.vRaw = spec.vRaw;
    ch.vRect = vRect;
    ch.currentA = iAbs;
    ch.powerW = pCond;
    ch.energyJ += pCond * dt;
    if (pCond > ch.peakPowerW) ch.peakPowerW = pCond;
    if (absV > ch.peakVoltageV) ch.peakVoltageV = absV;

    ch.rectifierActive = vRect > 0.05;
    ch.pmActive = pCond > 1e-6;
    ch.protectionActive = Boolean(spec.protectionHit);

    // Push sample into circular waveform buffer for oscilloscope rendering
    ch.waveform[ch.waveHead] = spec.vRaw;
    ch.waveHead = (ch.waveHead + 1) % WAVE_SAMPLES;
  }
}

import { DEFAULT_PARAMS, TENG_CFG, VEHICLE_PHYS } from '../config/constants.js';
import { SuspensionModel } from './suspensionModel.js';
import { TengModel } from './tengModel.js';
import { EngineHarvesterModel } from './engineModel.js';
import { ElectricalModel } from './electricalModel.js';

/**
 * Orchestrates all three mechanically independent energy harvesters and
 * the vehicle chassis/road simulation within a deterministic time step.
 */
export class SimulationEngine {
  constructor() {
    this.suspension = new SuspensionModel();
    this.teng = new TengModel();
    this.engine = new EngineHarvesterModel();
    this.electrical = new ElectricalModel();
    this.reset();
  }

  reset() {
    this.simTime = 0;
    this.xTruck = 0;
    this.suspension.reset();
    this.teng.reset();
    this.engine.reset();
    this.electrical.reset();
  }

  step(realDt, params = DEFAULT_PARAMS) {
    if (!params.running) return;

    // Clamp realDt to keep physics stable after tab switches
    const dtClamped = Math.min(Math.max(realDt, 0.001), 0.04);
    const dt = dtClamped * params.speedMultiplier;

    this.simTime += dt;

    // Truck travels forward along road when suspension / drive is enabled
    if (params.suspensionEnabled) {
      this.xTruck += VEHICLE_PHYS.forwardSpeedMs * dt;
    }

    // 1. Suspension & vehicle pitch/heave + System 2 linear EM generator
    this.suspension.step(dt, this.xTruck, params);

    // 2. Chassis vibration + System 1 DIV-TENG (coupled to chassis mount location)
    const tengX = TENG_CFG.mountPos.x;
    const roadChassisOffset = this.suspension.getChassisHeightAt(tengX);
    const roadChassisAccel = this.suspension.getChassisAccelAt(tengX);
    this.teng.step(dt, this.simTime, params, roadChassisOffset, roadChassisAccel);

    // 3. Engine vibration + System 3 spring-mass EM harvester (independent of road suspension)
    this.engine.step(dt, this.simTime, params);

    // 4. Independent 3-channel electrical conditioning & common energy storage
    this.electrical.step(dt, this.teng, this.suspension, this.engine);
  }

  getSnapshot() {
    const ch = this.electrical.channels;
    return {
      simTime: this.simTime,
      xTruck: this.xTruck,
      speedKmh: VEHICLE_PHYS.forwardSpeedMs * 3.6,
      teng: {
        dispMm: this.teng.z * 1000,
        velMs: this.teng.vz,
        enclosureMm: this.teng.enclosureWorldYOffset * 1000,
        contactState: this.teng.contactState,
        phaseLabel: this.teng.phaseLabel,
        upperImpacts: this.teng.upperImpactCount,
        lowerImpacts: this.teng.lowerImpactCount,
        vRaw: ch.teng.vRaw,
        vRect: ch.teng.vRect,
        vCap: ch.teng.vCap,
        currentUa: ch.teng.currentA * 1e6,
        powerMw: ch.teng.powerW * 1e3,
        energyMj: ch.teng.energyJ * 1e3,
        peakV: ch.teng.peakVoltageV,
        rectifierActive: ch.teng.rectifierActive,
        pmActive: ch.teng.pmActive,
        protectionActive: ch.teng.protectionActive,
      },
      suspension: {
        strokeMm: this.suspension.strokeM * 1000,
        velMs: this.suspension.strokeVelMs,
        direction: this.suspension.direction,
        hitUpperStop: this.suspension.hitUpperStop,
        hitLowerStop: this.suspension.hitLowerStop,
        emDampingN: this.suspension.emDampingForceN,
        vRaw: ch.suspension.vRaw,
        vRect: ch.suspension.vRect,
        vCap: ch.suspension.vCap,
        currentMa: ch.suspension.currentA * 1e3,
        powerW: ch.suspension.powerW,
        energyJ: ch.suspension.energyJ,
        peakV: ch.suspension.peakVoltageV,
        rectifierActive: ch.suspension.rectifierActive,
        pmActive: ch.suspension.pmActive,
        protectionActive: ch.suspension.protectionActive,
      },
      engine: {
        dispMm: this.engine.z * 1000,
        velMs: this.engine.vz,
        rpm: this.engine.rpm,
        vRaw: ch.engine.vRaw,
        vRect: ch.engine.vRect,
        vCap: ch.engine.vCap,
        currentMa: ch.engine.currentA * 1e3,
        powerMw: ch.engine.powerW * 1e3,
        energyMj: ch.engine.energyJ * 1e3,
        peakV: ch.engine.peakVoltageV,
        rectifierActive: ch.engine.rectifierActive,
        pmActive: ch.engine.pmActive,
        protectionActive: ch.engine.protectionActive,
      },
      storage: { ...this.electrical.commonStorage },
    };
  }
}

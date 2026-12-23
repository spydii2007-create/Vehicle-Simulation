import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PARAMS, ENGINE_GEN_CFG, SUSP_GEN_CFG, TENG_CFG, TRUCK } from '../src/config/constants.js';
import { SimulationEngine } from '../src/sim/simulationEngine.js';
import { TengModel } from '../src/sim/tengModel.js';
import { SuspensionModel } from '../src/sim/suspensionModel.js';
import { EngineHarvesterModel } from '../src/sim/engineModel.js';

test('TENG maintains separate clearances at neutral and never contacts both plates simultaneously', () => {
  const teng = new TengModel();
  assert.equal(teng.contactState, 'neutral');
  assert.equal(teng.z, 0);
  assert.ok(TENG_CFG.gapUpperM > 0 && TENG_CFG.gapLowerM > 0);

  // Run at vigorous chassis excitation near resonance to force both upper & lower impacts
  const params = {
    ...DEFAULT_PARAMS,
    chassisEnabled: true,
    chassisAmpMm: 22,
    chassisFreqHz: 2.9,
  };

  let maxZ = -Infinity;
  let minZ = Infinity;
  let t = 0;
  for (let i = 0; i < 600; i++) {
    t += 1 / 60;
    teng.step(1 / 60, t, params, 0, 0);
    maxZ = Math.max(maxZ, teng.z);
    minZ = Math.min(minZ, teng.z);

    // Hard anti-penetration invariant
    assert.ok(teng.z <= TENG_CFG.gapUpperM + TENG_CFG.maxIndentM + 1e-6);
    assert.ok(teng.z >= -(TENG_CFG.gapLowerM + TENG_CFG.maxIndentM) - 1e-6);
    // Mutual exclusion invariant
    assert.ok(!(teng.z >= TENG_CFG.gapUpperM && teng.z <= -TENG_CFG.gapLowerM));
  }

  assert.ok(teng.upperImpactCount > 0, `Expected upper impacts > 0, got ${teng.upperImpactCount}`);
  assert.ok(teng.lowerImpactCount > 0, `Expected lower impacts > 0, got ${teng.lowerImpactCount}`);
  assert.ok(maxZ >= TENG_CFG.gapUpperM - 0.001, `Max z ${maxZ} did not reach upper gap`);
  assert.ok(minZ <= -TENG_CFG.gapLowerM + 0.001, `Min z ${minZ} did not reach lower gap`);
});

test('TENG produces zero voltage when completely stationary', () => {
  const teng = new TengModel();
  const params = { ...DEFAULT_PARAMS, chassisEnabled: false, chassisAmpMm: 0 };
  for (let i = 0; i < 120; i++) {
    teng.step(1 / 60, i / 60, params, 0, 0);
  }
  assert.equal(teng.vLoad, 0);
  assert.equal(teng.currentA, 0);
  assert.equal(teng.rawPowerW, 0);
});

test('Suspension generator stroke equals relative pin displacement and reverses polarity', () => {
  const susp = new SuspensionModel();
  const params = {
    ...DEFAULT_PARAMS,
    suspensionEnabled: true,
    roadBumpIntensity: 1.2,
    suspensionDispScale: 1.2,
  };

  let sawPositiveV = false;
  let sawNegativeV = false;
  let x = 0;
  for (let i = 0; i < 500; i++) {
    x += 5.5 / 60;
    susp.step(1 / 60, x, params);

    const expectedPinDist = Math.abs(susp.upperPinWorld.y - susp.lowerPinWorld.y);
    const expectedClamped = Math.max(
      -SUSP_GEN_CFG.maxStrokeM,
      Math.min(SUSP_GEN_CFG.maxStrokeM, SUSP_GEN_CFG.nominalLength - expectedPinDist)
    );
    assert.ok(Math.abs(susp.strokeM - expectedClamped) < 1e-6);

    if (susp.voc > 0.5 && susp.strokeVelMs < 0) sawPositiveV = true;
    if (susp.voc < -0.5 && susp.strokeVelMs > 0) sawNegativeV = true;
  }

  assert.ok(sawPositiveV, 'Expected positive voltage during rebound');
  assert.ok(sawNegativeV, 'Expected negative voltage during compression');
});

test('Engine harvester responds to engine vibration with bounded travel and induction', () => {
  const eng = new EngineHarvesterModel();
  const params = {
    ...DEFAULT_PARAMS,
    engineEnabled: true,
    engineAmpMm: 2.2,
    engineFreqHz: 15.0,
  };

  let maxV = 0;
  for (let i = 0; i < 300; i++) {
    eng.step(1 / 60, i / 60, params);
    assert.ok(Math.abs(eng.z) <= 0.018 + 1e-6, `Engine mass exceeded end stop: ${eng.z}`);
    maxV = Math.max(maxV, Math.abs(eng.voc));
  }
  assert.ok(maxV > 0.5, `Expected induced voltage > 0.5V, got ${maxV}`);
  assert.ok(eng.rpm > 1000);
});

test('Combined simulation maintains independence, accumulates energy, and respects pause/reset', () => {
  const sim = new SimulationEngine();

  // Only engine enabled: suspension stays calm, engine produces energy
  const engineOnly = {
    ...DEFAULT_PARAMS,
    chassisEnabled: false,
    suspensionEnabled: false,
    engineEnabled: true,
  };
  for (let i = 0; i < 120; i++) sim.step(1 / 60, engineOnly);
  const s1 = sim.getSnapshot();
  assert.ok(s1.engine.energyMj > 0);
  assert.equal(s1.suspension.energyJ, 0);

  // Pause stops evolution
  const paused = { ...DEFAULT_PARAMS, running: false };
  sim.step(1 / 60, paused);
  assert.equal(sim.simTime, s1.simTime);

  // All systems combined
  const allOn = { ...DEFAULT_PARAMS, running: true };
  for (let i = 0; i < 400; i++) sim.step(1 / 60, allOn);
  const s2 = sim.getSnapshot();
  assert.ok(s2.teng.energyMj > 0, 'TENG energy should accumulate');
  assert.ok(s2.suspension.energyJ > 0, 'Suspension energy should accumulate');
  assert.ok(s2.engine.energyMj > 0, 'Engine energy should accumulate');
  assert.ok(s2.storage.energyJ > 0, 'Common storage should accumulate');
  assert.ok(s2.teng.peakV > 5, `TENG should exhibit HV pulses, got ${s2.teng.peakV}`);
  assert.ok(s2.teng.currentUa < 5000, 'TENG current should remain in low-current regime');

  // Reset returns all states to zero
  sim.reset();
  const s0 = sim.getSnapshot();
  assert.equal(s0.simTime, 0);
  assert.equal(s0.storage.energyJ, 0);
  assert.equal(s0.teng.upperImpacts, 0);
});

test('3D mechanical clearances prevent clipping across full travel of all 3 generators', () => {
  // 1. TENG: upper/lower spring compressed lengths exceed solid height & mass contacts PDMS flush
  assert.ok(Math.abs(TENG_CFG.pdmsInnerY - TENG_CFG.massHalfH - TENG_CFG.visualGap) < 1e-6);
  const tengMinSpringLen = TENG_CFG.springAnchorY - (TENG_CFG.visualGap + TENG_CFG.massFlangeY);
  const tengSolidH = 5.5 * (2 * 0.0031);
  assert.ok(tengMinSpringLen > tengSolidH, `TENG spring clash: ${tengMinSpringLen} <= ${tengSolidH}`);

  // 2. Suspension EM: rear tire clearance, coil bore air gap, and end-stop clearance
  const rearTireFrontX = TRUCK.rearAxleX + TRUCK.wheelRadius;
  const suspHousingRearX = SUSP_GEN_CFG.upperPinLocal.x - SUSP_GEN_CFG.housingRadius;
  assert.ok(suspHousingRearX > rearTireFrontX + 0.05, `Suspension housing too close to rear tire: ${suspHousingRearX} vs ${rearTireFrontX}`);
  assert.ok(SUSP_GEN_CFG.coilInnerR > SUSP_GEN_CFG.magnetRadius + 0.003, 'Magnet clips coil bore');
  const maxMagTop = SUSP_GEN_CFG.neutralMagnetCenter + SUSP_GEN_CFG.maxStrokeM + SUSP_GEN_CFG.magnetHeight * 0.5;
  const minMagBot = SUSP_GEN_CFG.neutralMagnetCenter - SUSP_GEN_CFG.maxStrokeM - SUSP_GEN_CFG.magnetHeight * 0.5;
  assert.ok(maxMagTop < SUSP_GEN_CFG.housingTopOffset - 0.03, `Magnet hits upper cap: ${maxMagTop}`);
  assert.ok(minMagBot > SUSP_GEN_CFG.housingBottomOffset + 0.03, `Magnet hits lower cap: ${minMagBot}`);

  // 3. Engine EM: outer yokes NEVER clip fixed copper coil at max stroke, and housing clears chassis rail
  const minYokeClear = ENGINE_GEN_CFG.massBlockHalfH - ENGINE_GEN_CFG.visualMaxDisp - 0.007;
  const coilTop = ENGINE_GEN_CFG.coilHeight * 0.5;
  assert.ok(minYokeClear > coilTop, `Engine yoke clips coil: ${minYokeClear} <= ${coilTop}`);
  const engMinSpringLen = ENGINE_GEN_CFG.innerHalfH - (ENGINE_GEN_CFG.visualMaxDisp + ENGINE_GEN_CFG.massBlockHalfH + 0.008);
  const engSolidH = 5.5 * (2 * 0.0026);
  assert.ok(engMinSpringLen > engSolidH, `Engine spring clash: ${engMinSpringLen} <= ${engSolidH}`);
  const engWorldBot = 1.22 + ENGINE_GEN_CFG.mountLocalToEngine.y - ENGINE_GEN_CFG.housingHeight * 0.5;
  assert.ok(engWorldBot > TRUCK.railTopY + 0.05, `Engine housing clips rail: ${engWorldBot} <= ${TRUCK.railTopY}`);
});

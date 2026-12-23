import { VEHICLE_PHYS } from '../config/constants.js';

/**
 * Evaluates a continuous, smooth road surface elevation y_road (meters) at
 * a given world longitudinal coordinate xWorld (meters).
 * Positive X is forward direction of truck travel.
 */
export function sampleRoadElevation(xWorld, bumpIntensity = 0.85) {
  if (bumpIntensity <= 0) return 0;

  const { bumpSpacingM, bumpWidthM, bumpBaseHeightM } = VEHICLE_PHYS;

  // Periodic speed bump / road undulation pulses (smooth raised cosine)
  const mod = ((xWorld % bumpSpacingM) + bumpSpacingM) % bumpSpacingM;
  const halfW = bumpWidthM * 0.5;
  let bump = 0;

  // Primary positive bump centered at phase 3.2m
  const d1 = mod - 3.2;
  if (Math.abs(d1) < halfW) {
    bump += bumpBaseHeightM * 0.5 * (1 + Math.cos((Math.PI * d1) / halfW));
  }

  // Secondary gentle dip (pothole / expansion joint) centered at phase 7.9m
  const dipW = 1.45;
  const d2 = mod - 7.9;
  if (Math.abs(d2) < dipW * 0.5) {
    bump -= bumpBaseHeightM * 0.42 * 0.5 * (1 + Math.cos((Math.PI * d2) / (dipW * 0.5)));
  }

  // Subtle multi-harmonic heavy-highway roughness
  const ripple =
    0.009 * Math.sin(xWorld * 1.45) +
    0.005 * Math.sin(xWorld * 3.17 + 0.8) +
    0.003 * Math.cos(xWorld * 5.6 + 1.9);

  return (bump + ripple) * bumpIntensity;
}

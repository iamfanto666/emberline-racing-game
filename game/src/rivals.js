// rivals.js — the AI drivers: how each rival steers, brakes and drifts, and
// the rubber-banding that keeps the field close for a whole race.
// A rival aims at a point ahead on the centreline, brakes when the track
// turns sharply ahead of it, and drifts the hairpins. Its pace is its skill
// times the rubber band: faster when it trails the player, slower when it
// leads by a long way, so no race is decided on lap one.

import { curvatureAhead, pointAtDistance } from './tracks.js';

/** How far ahead, in world units, a rival looks for its steering target. */
function lookAheadDistance(speed) {
  return 55 + speed * 0.55;
}

/** Wrap an angle difference into [-PI, PI]. */
function angleDifference(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * One rival's inputs for this step. `rivalIndex` picks its skill; `gapToPlayer`
 * is progress ahead of the player in world units (negative when trailing).
 */
export function rivalInput(carState, rivalIndex, skill, gapToPlayer, track, dt) {
  void dt;
  const speed = Math.abs(carState.speed);
  const ahead = lookAheadDistance(speed);
  const target = pointAtDistance(track, carState.s + ahead);
  const aimAngle = Math.atan2(target.y - carState.y, target.x - carState.x);
  const steerError = angleDifference(aimAngle, carState.angle);
  const steer = Math.max(-1, Math.min(1, steerError * 2.4));

  // Brake early for a corner: the sharper the turn ahead, the lower the speed
  // the rival will carry into it. Hairpins get the handbrake.
  const turnNear = curvatureAhead(track, carState.s + 30, 90);
  const turnFar = curvatureAhead(track, carState.s + 120, 130);
  const sharpness = Math.abs(turnNear) + Math.abs(turnFar) * 0.7;
  const cornerSpeed = 185 - sharpness * 130;
  const driftCorner = sharpness > 0.85 && speed > 95 && carState.car.drift > 1.0;

  // Rubber band: trail the player and the rival finds pace; lead by a long
  // way and it eases off, so the field stays a fight to the line.
  let pace = skill;
  if (gapToPlayer < -260) pace = Math.min(1.06, skill + 0.09);
  else if (gapToPlayer < -120) pace = Math.min(1.02, skill + 0.045);
  else if (gapToPlayer > 420) pace = skill - 0.07;
  else if (gapToPlayer > 240) pace = skill - 0.035;

  const targetSpeed = Math.min(carState.car.topSpeed * pace, Math.max(55, cornerSpeed * pace));
  const throttle = speed < targetSpeed;
  const brake = speed > targetSpeed + 12;
  return {
    throttle,
    brake,
    steer,
    drift: driftCorner,
    boost: carState.boostMeter > 60 && speed > 60 && Math.abs(turnNear) < 0.15,
  };
}

/** Is `car` drafting the car directly ahead of it? Fills the slipstream meter. */
export function findDraftTarget(carState, others) {
  for (const other of others) {
    if (other === carState || other.finished) continue;
    const gap = other.progress - carState.progress;
    if (gap <= 4 || gap > 130) continue;
    const dx = other.x - carState.x;
    const dy = other.y - carState.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 130) continue;
    const aheadAngle = Math.atan2(dy, dx);
    let diff = aheadAngle - carState.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < 0.35) return other;
  }
  return null;
}

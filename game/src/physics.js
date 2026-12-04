// physics.js — how a car moves: arcade handling with a real drift model.
// A car has a heading and a forward speed plus a sideways slide vector. Grip
// pulls the slide back into the heading; the handbrake (drift) loosens that
// pull, so the car slides through corners leaving tyre marks and smoke.
// Off the asphalt grip collapses and drag bites, so braking early for a
// corner and staying on the racing line is genuinely faster.

import { nearestOnTrack, pointAtDistance, wrapDistance } from './tracks.js';

/** A fresh car on the grid: `slot` rows behind the start line, alternating sides. */
export function createCarState(car, driver, track, slot, isPlayer) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const start = pointAtDistance(track, -46 - row * 58);
  const px = -Math.sin(start.angle);
  const py = Math.cos(start.angle);
  return {
    car, driver, isPlayer,
    x: start.x + px * side * 30,
    y: start.y + py * side * 30,
    angle: start.angle,
    speed: 0,
    slideX: 0, slideY: 0,
    drifting: false,
    offTrack: false,
    drafting: false,
    boosting: false,
    boostMeter: isPlayer ? 25 : 0,
    s: wrapDistance(track, -46 - row * 58),
    progress: -46 - row * 58,
    lap: 1,
    finished: false,
    finishTime: 0,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: 0,
    lastPad: -1,
    smokeTimer: 0,
  };
}

/**
 * Advance one car a step. `input` is {throttle, brake, steer (-1..1), drift, boost}.
 * `emit` receives {type: 'smoke'|'mark', ...} for tyre marks and drift smoke.
 */
export function stepCarPhysics(state, input, track, dt, weatherGrip, emit) {
  const spec = state.car;
  const near = nearestOnTrack(track, state.x, state.y);
  state.s = near.s;
  state.offTrack = near.distance > track.width / 2 - 6;

  // Grip: the weather's grip, the car's own grip, worse off the asphalt,
  // much worse while the handbrake is held.
  let grip = weatherGrip * spec.grip * (state.offTrack ? 0.45 : 1);
  state.drifting = input.drift && Math.abs(state.speed) > 40;
  if (state.drifting) grip *= 0.38;

  const boostActive = input.boost && state.boostMeter > 0 && state.speed > 20;
  state.boosting = boostActive;
  if (boostActive) state.boostMeter = Math.max(0, state.boostMeter - 55 * dt);

  const topSpeed = spec.topSpeed * (boostActive ? 1.35 : 1) * (state.offTrack ? 0.55 : 1)
    * (state.drafting ? 1.04 : 1);
  if (input.throttle) state.speed += spec.accel * (boostActive ? 1.6 : 1) * dt;
  if (input.brake) state.speed -= 175 * dt;
  // Drag and rolling resistance; off-track drag is much heavier.
  state.speed -= state.speed * (state.offTrack ? 0.55 : 0.12) * dt;
  if (!input.throttle && !input.brake) state.speed -= state.speed * 0.25 * dt;
  if (state.speed > topSpeed) state.speed = Math.max(topSpeed, state.speed - 220 * dt);
  if (state.speed < 0) state.speed = Math.max(-28, state.speed);

  // Steering: sharper at low speed, duller at full speed; the handbrake
  // lets the nose swing round faster, which is what makes a drift turn.
  const speedFactor = Math.min(1, Math.abs(state.speed) / 90);
  const steerRate = (2.35 - 1.05 * Math.min(1, Math.abs(state.speed) / spec.topSpeed))
    * (state.drifting ? 1.45 : 1) * spec.drift;
  const dir = state.speed >= 0 ? 1 : -1;
  state.angle += input.steer * steerRate * speedFactor * dir * dt;

  // Velocity: forward along the heading plus the sideways slide. Grip bleeds
  // the slide away; drifting keeps it alive, so the car crabs through a turn.
  const fx = Math.cos(state.angle);
  const fy = Math.sin(state.angle);
  const slideDecay = Math.exp(-grip * (state.drifting ? 1.1 : 6.5) * dt);
  state.slideX *= slideDecay;
  state.slideY *= slideDecay;
  if (state.drifting) {
    const sideX = -fy;
    const sideY = fx;
    const sideSpeed = state.slideX * sideX + state.slideY * sideY;
    const push = Math.min(46, Math.abs(state.speed) * 0.55) * input.steer;
    state.slideX += sideX * push * dt * 3.2;
    state.slideY += sideY * push * dt * 3.2;
    void sideSpeed;
  }
  const vx = fx * state.speed + state.slideX;
  const vy = fy * state.speed + state.slideY;
  const prevX = state.x;
  const prevY = state.y;
  state.x += vx * dt;
  state.y += vy * dt;

  // Drift evidence: tyre marks on the asphalt and smoke in the air.
  if (state.drifting && Math.abs(state.speed) > 50) {
    state.smokeTimer -= dt;
    if (emit) {
      emit({ type: 'mark', x1: prevX, y1: prevY, x2: state.x, y2: state.y });
      if (state.smokeTimer <= 0) {
        state.smokeTimer = 0.05;
        emit({ type: 'smoke', x: state.x - fx * 14, y: state.y - fy * 14 });
      }
    }
  }

  // Lap progress: the wrapped delta of distance along the track, so crossing
  // the line forward adds a lap and spinning backwards never does.
  let delta = near.s - state._prevS;
  if (state._prevS === undefined) delta = 0;
  else {
    if (delta > track.length / 2) delta -= track.length;
    if (delta < -track.length / 2) delta += track.length;
  }
  state._prevS = near.s;
  state.progress += delta;
  const lap = Math.floor(state.progress / track.length) + 1;
  return { lapChanged: lap !== state.lap, lap, offTrack: state.offTrack };
}

/** Push two overlapping cars apart so the field can lean on each other. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = 30;
  if (dist >= min || dist === 0) return;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = a.speed * 0.92 + avg * 0.08;
  b.speed = b.speed * 0.92 + avg * 0.08;
}

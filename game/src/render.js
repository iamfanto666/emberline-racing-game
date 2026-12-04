// render.js — everything the eye sees: the track, the cars, the tyre marks,
// the smoke, the weather and the race screens. The camera follows the player
// with the track north-up; the minimap and HUD keep the whole race in view.

import { pointAtDistance } from './tracks.js';
import { drawRaceHud, drawCountdownLights, drawResultsScreen, drawMenuScreen, drawPausedScreen } from './hud.js';

/** Deterministic decoration: trees and grandstand dots seeded per track. */
function seededDecorations(track, count) {
  let seed = 1234567 + track.length;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const spots = [];
  for (let i = 0; i < count; i += 1) {
    const x = rand() * 2600;
    const y = rand() * 1700;
    spots.push({ x, y, r: 5 + rand() * 9, shade: rand() });
  }
  return spots;
}

const DECOR_CACHE = new Map();
function decorationsFor(track) {
  if (!DECOR_CACHE.has(track.def.id)) DECOR_CACHE.set(track.def.id, seededDecorations(track, 170));
  return DECOR_CACHE.get(track.def.id);
}

/** Draw the asphalt: a wide dark stroke, then edge lines, kerbs and the line. */
function drawTrackSurface(ctx, track, race) {
  const pts = track.points;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = track.width + 10;
  ctx.stroke();
  ctx.strokeStyle = '#4a4f5c';
  ctx.lineWidth = track.width;
  ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(240, 240, 220, 0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Red-white kerbs at the sharpest corners.
  ctx.lineWidth = 7;
  for (let i = 0; i < pts.length; i += 14) {
    const p = pts[i];
    const q = pts[(i + 7) % pts.length];
    ctx.strokeStyle = (i / 14) % 2 === 0 ? '#d23b2e' : '#f2f2f2';
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.stroke();
  }
  // Boost pads: cyan chevrons across the asphalt.
  ctx.fillStyle = '#22d3ee';
  for (const f of race.boostPadFractions) {
    const at = pointAtDistance(track, f * track.length);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(at.angle);
    for (let k = -1; k <= 1; k += 1) {
      ctx.beginPath();
      ctx.moveTo(-8 + k * 4, -34);
      ctx.lineTo(8 + k * 4, -34);
      ctx.lineTo(2 + k * 4, -18);
      ctx.lineTo(-14 + k * 4, -18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  // The checkered finish line across the start straight.
  drawFinishLine(ctx, track);
  // Nitro pickups: glowing amber orbs with a lightning bolt.
  for (const pk of race.pickups) {
    if (pk.taken) continue;
    const at = pointAtDistance(track, pk.s);
    const px = at.x - Math.sin(at.angle) * pk.d;
    const py = at.y + Math.cos(at.angle) * pk.d;
    const pulse = 0.75 + 0.25 * Math.sin(race.raceTime * 5 + pk.s);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath();
    ctx.arc(px, py, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.moveTo(px + 3, py - 9);
    ctx.lineTo(px - 5, py + 2);
    ctx.lineTo(px, py + 2);
    ctx.lineTo(px - 3, py + 9);
    ctx.lineTo(px + 5, py - 2);
    ctx.lineTo(px, py - 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawFinishLine(ctx, track) {
  const at = pointAtDistance(track, 0);
  const nx = -Math.sin(at.angle);
  const ny = Math.cos(at.angle);
  const half = track.width / 2;
  const cell = 9;
  const rows = Math.floor((half * 2) / cell);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < 2; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f5f0' : '#15151a';
      const lx = at.x + nx * (-half + r * cell);
      const ly = at.y + ny * (-half + r * cell);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(at.angle);
      ctx.fillRect(-7 + c * 7, -cell / 2, 7, cell);
      ctx.restore();
    }
  }
}

/** One car, drawn top-down: a silhouette per shape, spoiler, stripe, number. */
export function drawCarShape(ctx, car, x, y, angle, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  const L = 34;
  const W = 17;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L / 2 + 2, W / 2 + 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#101014';
  for (const [wx, wy] of [[-11, -W / 2 - 2], [11, -W / 2 - 2], [-11, W / 2 + 2], [11, W / 2 + 2]]) {
    ctx.fillRect(wx - 5, wy - 3, 10, 6);
  }
  // Body silhouette by shape.
  ctx.fillStyle = car.color;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (car.shape === 'dart') {
    ctx.moveTo(L / 2 + 4, 0);
    ctx.lineTo(L / 2 - 8, -W / 2);
    ctx.lineTo(-L / 2 + 4, -W / 2);
    ctx.lineTo(-L / 2, 0);
    ctx.lineTo(-L / 2 + 4, W / 2);
    ctx.lineTo(L / 2 - 8, W / 2);
  } else if (car.shape === 'wedge') {
    ctx.moveTo(L / 2 + 2, 0);
    ctx.lineTo(L / 2 - 12, -W / 2 + 1);
    ctx.lineTo(-L / 2, -W / 2 + 3);
    ctx.lineTo(-L / 2, W / 2 - 3);
    ctx.lineTo(L / 2 - 12, W / 2 - 1);
  } else if (car.shape === 'openwheel') {
    ctx.moveTo(L / 2, -5);
    ctx.lineTo(L / 2 - 6, -W / 2 + 4);
    ctx.lineTo(-L / 2 + 2, -W / 2 + 4);
    ctx.lineTo(-L / 2, -5);
    ctx.lineTo(-L / 2, 5);
    ctx.lineTo(-L / 2 + 2, W / 2 - 4);
    ctx.lineTo(L / 2 - 6, W / 2 - 4);
    ctx.lineTo(L / 2, 5);
  } else {
    ctx.moveTo(L / 2, -4);
    ctx.quadraticCurveTo(L / 2 + 2, 0, L / 2, 4);
    ctx.lineTo(-L / 2 + 6, W / 2);
    ctx.lineTo(-L / 2, W / 2 - 2);
    ctx.lineTo(-L / 2, -W / 2 + 2);
    ctx.lineTo(-L / 2 + 6, -W / 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit and stripe.
  ctx.fillStyle = 'rgba(10, 14, 22, 0.85)';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 7, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = car.accent;
  ctx.fillRect(-L / 2 + 2, -2, L - 10, 4);
  // Spoiler for gt and wedge.
  if (car.shape === 'gt' || car.shape === 'wedge') {
    ctx.fillStyle = car.accent;
    ctx.fillRect(-L / 2 - 3, -W / 2 - 1, 4, W + 2);
  }
  ctx.restore();
}

/** Tyre marks and drift smoke left on the track. */
function drawMarksAndSmoke(ctx, race) {
  ctx.lineCap = 'round';
  for (const m of race.marks) {
    ctx.strokeStyle = `rgba(12, 12, 16, ${0.55 * m.life})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  for (const p of race.smoke) {
    ctx.fillStyle = `rgba(225, 225, 230, ${0.4 * p.life})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - p.life * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRain(ctx, race, w, h) {
  if (race.weather.id !== 'rain') return;
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 90; i += 1) {
    const x = ((i * 137 + race.raceTime * 900) % (w + 40)) - 20;
    const y = (i * 211 + race.raceTime * 1400) % (h + 40) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
    ctx.stroke();
  }
}

function drawWeatherTint(ctx, race, w, h) {
  if (race.weather.id === 'dusk') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255, 120, 40, 0.10)');
    g.addColorStop(1, 'rgba(40, 20, 90, 0.22)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (race.weather.id === 'fog') {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, h * 0.85);
    g.addColorStop(0, 'rgba(200, 205, 215, 0)');
    g.addColorStop(1, 'rgba(200, 205, 215, 0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (race.weather.id === 'rain') {
    ctx.fillStyle = 'rgba(30, 50, 90, 0.10)';
    ctx.fillRect(0, 0, w, h);
  }
}

/** The whole frame for one race state, at the canvas size. */
export function drawRaceFrame(ctx, race, w, h) {
  const player = race.cars[0];
  // Camera: follow the player, whole-track view on the menu and results.
  let camX = 1300;
  let camY = 850;
  let scale = Math.min(w / 2600, h / 1700) * 0.96;
  if (player && race.state !== 'menu' && race.state !== 'results') {
    camX = player.x;
    camY = player.y;
    scale = 0.8;
  }
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  // Grass.
  ctx.fillStyle = race.weather.id === 'dusk' ? '#2f5a2e' : '#3d7a37';
  ctx.fillRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-camX, -camY);
  // Decoration trees (kept off the asphalt by a quick distance check).
  const deco = decorationsFor(race.track);
  for (const d of deco) {
    ctx.fillStyle = d.shade > 0.5 ? '#2c5c28' : '#356b2f';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawTrackSurface(ctx, race.track, race);
  drawMarksAndSmoke(ctx, race);
  // Rivals first, player on top; name tags over the rivals.
  const ordered = [...race.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of ordered) {
    drawCarShape(ctx, car.car, car.x, car.y, car.angle);
    if (!car.isPlayer && race.state !== 'menu') {
      // Stagger the tag height so a bunched pack stays readable.
      const tagLift = 30 + (car._rivalIndex % 2) * 13;
      ctx.save();
      ctx.translate(car.x, car.y - tagLift);
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(car.driver, 1, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(car.driver, 0, 0);
      ctx.restore();
    }
  }
  // Drafting slipstream cone behind the car ahead.
  if (player && player.drafting && race.state === 'racing') {
    const target = player.draftTarget;
    if (target) {
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.15 * Math.sin(race.raceTime * 10);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();

  // Screen-space layers: weather, rain, HUD and screens.
  drawWeatherTint(ctx, race, w, h);
  drawRain(ctx, race, w, h);
  if (race.state === 'menu') drawMenuScreen(ctx, race, w, h);
  else if (race.state === 'countdown' || race.state === 'racing') {
    drawRaceHud(ctx, race, w, h);
    if (race.state === 'countdown') drawCountdownLights(ctx, race, w, h);
  } else if (race.state === 'results') drawResultsScreen(ctx, race, w, h);
  else if (race.state === 'paused') {
    drawRaceHud(ctx, race, w, h);
    drawPausedScreen(ctx, race, w, h);
  }
}

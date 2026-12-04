// hud.js — the interface that stays off the road: lap, speed, position,
// timer, boost meter, minimap, countdown lights, menus and results.
// Everything is drawn on the canvas so it shows in the screenshots exactly
// as the player sees it.

import { KMH_PER_UNIT, CHAMPIONSHIP_POINTS } from './cars.js';
import { pointAtDistance } from './tracks.js';

/** A dark translucent panel with a thin light edge. */
function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(12, 14, 20, ${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

/** Minimap: the whole circuit outline with a dot per car, player in amber. */
function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h, 0.72);
  const pts = race.track.points;
  const sx = (w - 16) / 2600;
  const sy = (h - 16) / 1700;
  ctx.save();
  ctx.translate(x + 8, y + 8);
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * sx, pts[0][1] * sy);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0] * sx, pts[i][1] * sy);
  ctx.closePath();
  ctx.strokeStyle = '#9aa3b2';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.isPlayer ? '#ffb03a' : car.car.color;
    ctx.beginPath();
    ctx.arc(car.x * sx, car.y * sy, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The in-race HUD: lap, speed, position, timer, boost meter, minimap. */
export function drawRaceHud(ctx, race, w, h) {
  const player = race.cars[0];
  const kmh = Math.round(Math.abs(player.speed) * KMH_PER_UNIT);
  const pos = race.positions.indexOf(player) + 1;

  // Top-left: lap and race timer.
  panel(ctx, 16, 14, 218, 64);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb03a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, race.laps)}/${race.laps}`, 30, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px monospace';
  ctx.fillText(formatTime(race.raceTime), 30, 68);

  // Top-centre: track, mode, weather.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`${race.track.def.name.toUpperCase()}  •  ${race.modeLabel.toUpperCase()}`, w / 2, 34);
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '14px sans-serif';
  ctx.fillText(race.weather.label, w / 2, 56);

  // Top-right: position and speed.
  panel(ctx, w - 234, 14, 218, 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`P ${pos}/8`, w - 30, 42);
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${kmh}`, w - 96, 68);
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('km/h', w - 88, 68);

  // Bottom-centre: slipstream boost meter.
  const bw = 320;
  const bx = (w - bw) / 2;
  const by = h - 46;
  panel(ctx, bx - 10, by - 26, bw + 20, 52, 0.72);
  ctx.textAlign = 'left';
  ctx.fillStyle = player.boosting ? '#22d3ee' : '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(player.boosting ? 'BOOST!' : player.drafting ? 'SLIPSTREAM — DRAFTING!' : 'SLIPSTREAM BOOST  [SHIFT]', bx, by - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 14, 7);
  ctx.fill();
  const fill = Math.max(0, Math.min(1, player.boostMeter / 100));
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, '#0ea5b7');
  grad.addColorStop(1, '#22d3ee');
  ctx.fillStyle = grad;
  if (fill > 0) {
    ctx.beginPath();
    ctx.roundRect(bx, by, bw * fill, 14, 7);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 14, 7);
  ctx.stroke();

  // Bottom-right: minimap. Bottom-left: best lap.
  drawMinimap(ctx, race, w - 216, h - 150, 200, 134);
  if (player.bestLap > 0) {
    panel(ctx, 16, h - 58, 218, 42, 0.72);
    ctx.fillStyle = '#c8d0dc';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`BEST LAP  ${formatTime(player.bestLap)}`, 30, h - 31);
  }
  // Off-track warning.
  if (player.offTrack && race.state === 'racing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a4d';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('OFF TRACK — GRIP LOST', w / 2, h - 78);
  }
  // Lap flash message.
  if (race.flashText && race.flashTimer > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb03a';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(race.flashText, w / 2, 118);
  }
}

/** The 3-2-1-GO start lights over the grid. */
export function drawCountdownLights(ctx, race, w, h) {
  const step = Math.max(0, Math.min(3, Math.ceil(race.countdownT)));
  const lights = 3;
  const size = 34;
  const gap = 14;
  const total = lights * size + (lights - 1) * gap;
  const x0 = (w - total) / 2;
  const y0 = 150;
  panel(ctx, x0 - 18, y0 - 18, total + 36, size + 36, 0.8);
  for (let i = 0; i < lights; i += 1) {
    const lit = step <= 3 - i && race.countdownT > 0;
    ctx.fillStyle = lit ? '#ff2e2e' : 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.arc(x0 + i * (size + gap) + size / 2, y0 + size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  const label = race.countdownT > 0 ? String(step) : 'GO!';
  ctx.fillText(label, w / 2, y0 + 108);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#c8d0dc';
  ctx.fillText('W / ↑ accelerate   •   SPACE drift   •   SHIFT boost', w / 2, y0 + 136);
}

/** Title menu: pick a track, a car, a mode and the weather, then race. */
export function drawMenuScreen(ctx, race, w, h) {
  ctx.fillStyle = 'rgba(8, 10, 16, 0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb03a';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('EMBERLINE', w / 2, 108);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('SLIPSTREAM GRAND PRIX — draft the car ahead, then burn past it', w / 2, 142);
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '16px sans-serif';
  ctx.fillText('6 tracks  •  12 cars  •  8 rivals  •  3 laps  •  4 weathers  •  3 modes', w / 2, 170);

  const menu = race.menu;
  const colW = 300;
  const x0 = (w - (colW * 3 + 40)) / 2;
  menu.trackRects = drawMenuColumn(ctx, 'TRACK', menu.trackOptions, menu.trackIdx, x0, 210, colW);
  // Twelve cars fit as two sub-columns of six, so the column ends with the others.
  const carX = x0 + colW + 20;
  menu.carRects = [];
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('CAR — ROOK VANE', carX, 210);
  menu.carOptions.forEach((opt, i) => {
    const sub = Math.floor(i / 6);
    const row = i % 6;
    const rect = { x: carX + sub * 155, y: 210 + 10 + row * 34, w: 145, h: 30 };
    menu.carRects.push(rect);
    const selected = i === menu.carIdx;
    ctx.fillStyle = selected ? 'rgba(255, 176, 58, 0.9)' : 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 7);
    ctx.fill();
    ctx.fillStyle = selected ? '#15151a' : '#e8ecf2';
    ctx.font = '12px sans-serif';
    ctx.fillText(opt, rect.x + 10, rect.y + 20);
  });
  menu.modeRects = drawMenuColumn(ctx, 'MODE', menu.modeOptions, menu.modeIdx, x0 + (colW + 20) * 2, 210, colW);

  // Weather row under the columns.
  const wy = 210 + 6 * 34 + 24;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('WEATHER', w / 2, wy);
  const bw = 120;
  const totalW = menu.weatherOptions.length * (bw + 10) - 10;
  let bx = (w - totalW) / 2;
  race.menu.weatherRects = [];
  menu.weatherOptions.forEach((opt, i) => {
    const rect = { x: bx, y: wy + 12, w: bw, h: 34 };
    race.menu.weatherRects.push(rect);
    const selected = i === menu.weatherIdx;
    ctx.fillStyle = selected ? '#ffb03a' : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fill();
    ctx.fillStyle = selected ? '#15151a' : '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(opt, rect.x + rect.w / 2, rect.y + 22);
    bx += bw + 10;
  });

  // Big RACE button.
  const rb = { x: w / 2 - 150, y: h - 108, w: 300, h: 56 };
  race.menu.raceRect = rb;
  ctx.fillStyle = '#e8352c';
  ctx.beginPath();
  ctx.roundRect(rb.x, rb.y, rb.w, rb.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('▶  START RACE', w / 2, rb.y + 37);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#c8d0dc';
  ctx.fillText('or press Enter — arrows/WASD drive, Space drifts, Shift boosts', w / 2, h - 28);
}

function drawMenuColumn(ctx, title, options, selectedIdx, x, y, w) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(title, x, y);
  const rows = [];
  options.forEach((opt, i) => {
    const rect = { x, y: y + 10 + i * 34, w, h: 30 };
    rows.push(rect);
    const selected = i === selectedIdx;
    ctx.fillStyle = selected ? 'rgba(255, 176, 58, 0.9)' : 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 7);
    ctx.fill();
    ctx.fillStyle = selected ? '#15151a' : '#e8ecf2';
    ctx.font = '15px sans-serif';
    ctx.fillText(opt, rect.x + 12, rect.y + 20);
  });
  return rows;
}

/** Results after the finish line: the table, the times, the next step. */
export function drawResultsScreen(ctx, race, w, h) {
  ctx.fillStyle = 'rgba(8, 10, 16, 0.62)';
  ctx.fillRect(0, 0, w, h);
  const panelW = 620;
  const panelH = 540;
  const px = (w - panelW) / 2;
  const py = (h - panelH) / 2;
  panel(ctx, px, py, panelW, panelH, 0.92);
  ctx.textAlign = 'center';
  const playerPos = race.results.findIndex((r) => r.isPlayer) + 1;
  ctx.fillStyle = playerPos === 1 ? '#ffb03a' : '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(playerPos === 1 ? '🏆  YOU WIN!' : `P${playerPos} — RACE COMPLETE`, w / 2, py + 56);
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '17px sans-serif';
  ctx.fillText(`${race.track.def.name}  •  ${race.modeLabel}  •  ${race.weather.label}`, w / 2, py + 84);

  ctx.font = '16px monospace';
  ctx.textAlign = 'left';
  let y = py + 122;
  ctx.fillStyle = '#8a94a6';
  ctx.fillText('POS', px + 36, y);
  ctx.fillText('DRIVER', px + 100, y);
  ctx.fillText('CAR', px + 300, y);
  ctx.fillText('TIME', px + 460, y);
  y += 8;
  for (const r of race.results) {
    y += 32;
    ctx.fillStyle = r.isPlayer ? '#ffb03a' : '#ffffff';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(`P${r.position}`, px + 36, y);
    ctx.font = '17px monospace';
    ctx.fillText(r.driver, px + 100, y);
    ctx.fillText(r.carName, px + 300, y);
    ctx.fillText(r.timeText, px + 460, y);
    if (r.isPlayer) {
      ctx.fillStyle = '#ffb03a';
      ctx.fillText('◀ YOU', px + 556, y);
    }
  }
  const player = race.cars[0];
  y += 44;
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Your best lap: ${formatTime(player.bestLap)}   •   Total: ${formatTime(race.raceTime)}`, w / 2, y);
  if (race.mode === 'championship') {
    y += 26;
    const leader = race.championshipStandings[0];
    ctx.fillText(`Championship leader: ${leader.driver} — ${leader.points} pts  (you: ${race.championshipStandings.find((s) => s.isPlayer)?.points ?? 0} pts)`, w / 2, y);
  }
  const btnY = py + panelH - 66;
  const nextLabel = race.mode === 'championship' && race.championshipRound < 6 ? 'NEXT TRACK  ▶' : 'BACK TO MENU';
  const nb = { x: w / 2 - 140, y: btnY, w: 280, h: 48 };
  race.resultsNextRect = nb;
  ctx.fillStyle = '#e8352c';
  ctx.beginPath();
  ctx.roundRect(nb.x, nb.y, nb.w, nb.h, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(nextLabel, w / 2, btnY + 31);
  void CHAMPIONSHIP_POINTS;
  void pointAtDistance;
}

export function drawPausedScreen(ctx, race, w, h) {
  ctx.fillStyle = 'rgba(8, 10, 16, 0.6)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('PAUSED', w / 2, h / 2 - 10);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#c8d0dc';
  ctx.fillText('P resume   •   Esc quit to menu   •   M mute', w / 2, h / 2 + 26);
  void race;
}

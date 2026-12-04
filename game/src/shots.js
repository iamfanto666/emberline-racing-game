// shots.js — deterministic staged scenes for the screenshots.
// Each scene builds a real race through the game's own startRace, then places
// the cars, the lap, the speed and the boost exactly where the shot needs
// them, so the frame is what the game really looks like — and the same query
// always gives the same frame. No randomness: ?shot=race|start|drift|finish.

import { TRACK_DEFS, WEATHERS, buildTrack } from './tracks.js';
import { startRace } from './game.js';
import { pointAtDistance } from './tracks.js';

/** Put a car at a distance along the track with a speed and a heading. */
function placeCarOnTrack(race, car, s, lateral, speedKmh, angleOffset = 0) {
  const at = pointAtDistance(race.track, s);
  const nx = -Math.sin(at.angle);
  const ny = Math.cos(at.angle);
  car.x = at.x + nx * lateral;
  car.y = at.y + ny * lateral;
  car.angle = at.angle + angleOffset;
  car.speed = speedKmh / 1.35;
  car.s = s;
  car._prevS = s;
}

/** A race staged mid-battle: lap 2, P3, drafting the car ahead at full tilt. */
function stageRaceShot(race) {
  startRace(race, { trackIdx: 5, carIdx: 0, modeIdx: 0, weatherIdx: 0 });
  race.state = 'racing';
  race.raceTime = 96.42;
  const L = race.track.length;
  const player = race.cars[0];
  player.lap = 2;
  placeCarOnTrack(race, player, L * 0.42, 6, 158);
  player.progress = L + L * 0.42;
  player.boostMeter = 78;
  player.drafting = true;
  player.draftTarget = race.cars[1];
  // Two ahead of the player, five behind: the player runs P3 in a close pack.
  const pack = [
    { car: 1, s: L * 0.42 + 62, lat: -4, kmh: 156 },
    { car: 2, s: L * 0.42 + 118, lat: 14, kmh: 154 },
    { car: 3, s: L * 0.42 - 60, lat: -12, kmh: 152 },
    { car: 4, s: L * 0.42 - 110, lat: 22, kmh: 150 },
    { car: 5, s: L * 0.42 - 170, lat: -18, kmh: 149 },
    { car: 6, s: L * 0.42 - 230, lat: 8, kmh: 151 },
    { car: 7, s: L * 0.42 - 290, lat: 4, kmh: 147 },
  ];
  for (const p of pack) {
    const c = race.cars[p.car];
    c.lap = 2;
    placeCarOnTrack(race, c, p.s, p.lat, p.kmh);
    c.progress = L + p.s;
  }
  race.positions = [...race.cars].sort((a, b) => b.progress - a.progress);
  race.flashText = '';
}

/** The start: the grid lined up, three red lights, the countdown at 3. */
function stageStartShot(race) {
  startRace(race, { trackIdx: 0, carIdx: 0, modeIdx: 0, weatherIdx: 0 });
  race.state = 'countdown';
  race.countdownT = 3.0;
  race.raceTime = 0;
  race.positions = [...race.cars];
}

/** A drift: the player sliding through a hairpin, smoke and tyre marks behind. */
function stageDriftShot(race) {
  startRace(race, { trackIdx: 2, carIdx: 4, modeIdx: 0, weatherIdx: 2 });
  race.state = 'racing';
  race.raceTime = 61.8;
  const L = race.track.length;
  const player = race.cars[0];
  player.lap = 2;
  // Hairpin: the player is sideways, sliding through the apex.
  placeCarOnTrack(race, player, L * 0.61, -8, 118, 0.55);
  player.progress = L + L * 0.61;
  player.boostMeter = 100;
  player.drifting = true;
  player.drafting = false;
  // Tyre marks curving into the corner and a cloud of smoke.
  for (let i = 0; i < 26; i += 1) {
    const t = i / 26;
    const at = pointAtDistance(race.track, L * 0.61 - 190 + t * 190);
    race.marks.push({
      x1: at.x - Math.sin(at.angle) * (10 + t * 26),
      y1: at.y + Math.cos(at.angle) * (10 + t * 26),
      x2: at.x - Math.sin(at.angle) * (12 + t * 26),
      y2: at.y + Math.cos(at.angle) * (12 + t * 26),
      life: 0.9 - t * 0.4,
    });
  }
  for (let i = 0; i < 14; i += 1) {
    const at = pointAtDistance(race.track, L * 0.61 - 30 - i * 6);
    race.smoke.push({ x: at.x + (i % 3 - 1) * 14, y: at.y + (i % 2) * 18 - 8, size: 10 + i, life: 0.9 - i * 0.04 });
  }
  const pack = [
    { car: 1, s: L * 0.61 + 90, lat: 16, kmh: 122 },
    { car: 2, s: L * 0.61 + 150, lat: -14, kmh: 120 },
    { car: 3, s: L * 0.61 - 70, lat: 20, kmh: 112 },
    { car: 4, s: L * 0.61 - 120, lat: -20, kmh: 110 },
    { car: 5, s: L * 0.61 + 210, lat: 6, kmh: 118 },
    { car: 6, s: L * 0.61 - 170, lat: 10, kmh: 108 },
    { car: 7, s: L * 0.61 - 230, lat: -8, kmh: 116 },
  ];
  for (const p of pack) {
    const c = race.cars[p.car];
    c.lap = 2;
    placeCarOnTrack(race, c, p.s, p.lat, p.kmh);
    c.progress = L + p.s;
  }
  race.positions = [...race.cars].sort((a, b) => b.progress - a.progress);
  race.flashText = 'DRIFT!';
  race.flashTimer = 10;
}

/** The finish: the player across the line first, the results table up. */
function stageFinishShot(race) {
  startRace(race, { trackIdx: 1, carIdx: 5, modeIdx: 0, weatherIdx: 1 });
  race.state = 'results';
  race.raceTime = 154.326;
  race.laps = 3;
  const player = race.cars[0];
  player.lap = 4;
  player.bestLap = 48.912;
  player.finished = true;
  player.finishTime = 154.326;
  const order = [0, 3, 1, 5, 2, 6, 4, 7];
  const times = [154.326, 155.104, 156.882, 158.021, 159.447, 160.902, 162.318, 164.075];
  const bestLaps = [48.912, 49.204, 49.810, 50.112, 50.445, 51.003, 51.288, 51.902];
  race.results = order.map((carIdx, i) => {
    const car = race.cars[carIdx];
    car.finished = true;
    car.finishTime = times[i];
    car.bestLap = bestLaps[i];
    return {
      position: i + 1,
      driver: car.driver,
      carName: car.car.name,
      isPlayer: car.isPlayer,
      timeText: formatShotTime(times[i]),
      time: times[i],
    };
  });
  race.championshipStandings = [
    { driver: 'Rook Vane', isPlayer: true, points: 10 },
    { driver: 'Mara Kestrel', isPlayer: false, points: 8 },
    { driver: 'Juno Flick', isPlayer: false, points: 6 },
  ];
  race.positions = [...race.cars];
}

function formatShotTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

/** Stage one named scene on a fresh race. Returns the race, ready to render. */
export function stageShot(race, name) {
  if (name === 'start') stageStartShot(race);
  else if (name === 'drift') stageDriftShot(race);
  else if (name === 'finish') stageFinishShot(race);
  else stageRaceShot(race);
  return race;
}

export { TRACK_DEFS, WEATHERS, buildTrack };

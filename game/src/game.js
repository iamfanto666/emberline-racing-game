// game.js — the race itself: menu, countdown, racing, results, championship.
// One race holds the track, the weather, the eight cars, the tyre marks and
// smoke, the boost pads and nitro pickups, the lap times and the standings.
// Modes: championship (six tracks, points), time trial (solo, best lap),
// sprint (one lap, eight cars). Three laps everywhere else.

import { TRACK_DEFS, WEATHERS, buildTrack, pointAtDistance, BOOST_PAD_FRACTIONS, NITRO_SPOTS } from './tracks.js';
import { CARS, PLAYER_DRIVER, RIVAL_DRIVERS, RIVAL_SKILL, CHAMPIONSHIP_POINTS, KMH_PER_UNIT } from './cars.js';
import { createCarState, stepCarPhysics, separateCars } from './physics.js';
import { rivalInput, findDraftTarget } from './rivals.js';
import { readDriveInput, confirmPressed, KEY_UP } from './input.js';
import { createRaceAudio } from './audio.js';

export const MODE_CHAMPIONSHIP = 'championship';
export const MODE_TIME_TRIAL = 'time-trial';
export const MODE_SPRINT = 'sprint';

export const MODES = [
  { id: MODE_CHAMPIONSHIP, name: 'Championship', label: 'Championship — 6 tracks' },
  { id: MODE_TIME_TRIAL, name: 'Time Trial', label: 'Time Trial — solo, best lap' },
  { id: MODE_SPRINT, name: 'Sprint', label: 'Sprint — 1 lap, 8 cars' },
];

const COUNTDOWN_SECONDS = 3.2;
const RACE_LAPS = 3;

/** A fresh race on the menu, before the player has picked anything. */
export function createRace() {
  const race = {
    state: 'menu',
    mode: MODE_CHAMPIONSHIP,
    modeLabel: 'Championship',
    laps: RACE_LAPS,
    track: buildTrack(TRACK_DEFS[0]),
    weather: WEATHERS[0],
    cars: [],
    positions: [],
    raceTime: 0,
    countdownT: COUNTDOWN_SECONDS,
    countdownBeeped: 0,
    flashText: '',
    flashTimer: 0,
    marks: [],
    smoke: [],
    boostPadFractions: BOOST_PAD_FRACTIONS,
    pickups: [],
    results: [],
    resultsNextRect: null,
    championshipRound: 1,
    championshipStandings: [],
    audio: createRaceAudio(),
    menu: {
      trackIdx: 0,
      carIdx: 0,
      modeIdx: 0,
      weatherIdx: 0,
      trackOptions: TRACK_DEFS.map((t) => `${t.name} — ${t.shape}`),
      carOptions: CARS.map((c) => `${c.name} · ${Math.round(c.topSpeed * KMH_PER_UNIT)}`),
      modeOptions: MODES.map((m) => m.name),
      weatherOptions: WEATHERS.map((w) => w.name),
      raceRect: null,
      weatherRects: [],
      trackRects: [],
      carRects: [],
      modeRects: [],
    },
  };
  return race;
}

/** Build the grid for a race: you plus seven named rivals, or solo in time trial. */
export function startRace(race, options) {
  const trackDef = TRACK_DEFS[options.trackIdx];
  const carSpec = CARS[options.carIdx];
  const mode = MODES[options.modeIdx];
  const weather = WEATHERS[options.weatherIdx];
  race.track = buildTrack(trackDef);
  race.weather = weather;
  race.mode = mode.id;
  race.modeLabel = mode.name;
  race.laps = mode.id === MODE_SPRINT ? 1 : RACE_LAPS;
  race.menu.trackIdx = options.trackIdx;
  race.menu.carIdx = options.carIdx;
  race.menu.modeIdx = options.modeIdx;
  race.menu.weatherIdx = options.weatherIdx;

  const fieldSize = mode.id === MODE_TIME_TRIAL ? 1 : 8;
  const carPool = [carSpec, ...CARS.filter((c) => c.id !== carSpec.id)];
  race.cars = [];
  for (let i = 0; i < fieldSize; i += 1) {
    const isPlayer = i === 0;
    const driver = isPlayer ? PLAYER_DRIVER : RIVAL_DRIVERS[i - 1];
    const state = createCarState(carPool[i], driver, race.track, i, isPlayer);
    state._skill = isPlayer ? 1 : RIVAL_SKILL[i - 1];
    state._rivalIndex = i - 1;
    race.cars.push(state);
  }
  race.positions = [...race.cars];
  race.raceTime = 0;
  race.countdownT = COUNTDOWN_SECONDS;
  race.countdownBeeped = 0;
  race.flashText = '';
  race.flashTimer = 0;
  race.marks = [];
  race.smoke = [];
  race.pickups = NITRO_SPOTS.map((spot) => ({ s: spot.f * race.track.length, d: spot.d, taken: false }));
  race.results = [];
  race.state = 'countdown';
  race.audio.unlock();
}

/** Rank the field by race progress: laps done, then distance along the track. */
export function rankField(race) {
  return [...race.cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    return b.progress - a.progress;
  });
}

function formatRaceTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

/** The finish-line table, in finishing order, with gaps to the winner. */
function buildResults(race) {
  const ordered = rankField(race);
  const winnerTime = ordered[0].finished ? ordered[0].finishTime : race.raceTime;
  race.results = ordered.map((car, i) => {
    const time = car.finished ? car.finishTime : winnerTime + (ordered[0].progress - car.progress) / 120;
    return {
      position: i + 1,
      driver: car.driver,
      carName: car.car.name,
      isPlayer: car.isPlayer,
      timeText: formatRaceTime(time),
      time,
    };
  });
  if (race.mode === MODE_CHAMPIONSHIP) {
    for (const r of race.results) {
      const entry = race.championshipStandings.find((s) => s.driver === r.driver)
        ?? { driver: r.driver, isPlayer: r.isPlayer, points: 0 };
      entry.points += CHAMPIONSHIP_POINTS[r.position - 1];
      if (!race.championshipStandings.includes(entry)) race.championshipStandings.push(entry);
    }
    race.championshipStandings.sort((a, b) => b.points - a.points);
  }
}

/** One fixed step of the race, whatever screen is showing. */
export function updateRace(race, input, dt) {
  if (race.state === 'menu') {
    updateMenu(race, input);
    return;
  }
  if (race.state === 'countdown') {
    const before = Math.ceil(race.countdownT);
    race.countdownT -= dt;
    const after = Math.ceil(race.countdownT);
    if (after < before && after >= 1) {
      race.audio.countdownBeep(false);
      race.countdownBeeped = after;
    }
    if (race.countdownT <= 0) {
      race.state = 'racing';
      race.audio.countdownBeep(true);
    }
    return;
  }
  if (race.state === 'paused') {
    if (input.keys.has('KeyP')) {
      input.keys.delete('KeyP');
      race.state = 'racing';
    } else if (input.keys.has('Escape')) {
      input.keys.delete('Escape');
      race.state = 'menu';
    }
    return;
  }
  if (race.state === 'results') {
    if (input.clicked && race.resultsNextRect && input.clickedIn(race.resultsNextRect)) {
      advanceFromResults(race);
    } else if (confirmPressed(input)) {
      advanceFromResults(race);
    }
    return;
  }
  // Racing.
  if (input.keys.has('KeyP')) {
    input.keys.delete('KeyP');
    race.state = 'paused';
    return;
  }
  if (input.keys.has('KeyM')) {
    input.keys.delete('KeyM');
    race.audio.toggleMute();
  }
  race.raceTime += dt;
  if (race.flashTimer > 0) race.flashTimer -= dt;

  const player = race.cars[0];
  const emit = (e) => {
    if (e.type === 'mark') {
      race.marks.push({ x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, life: 1 });
      if (race.marks.length > 500) race.marks.splice(0, race.marks.length - 500);
    } else if (e.type === 'smoke') {
      race.smoke.push({ x: e.x, y: e.y, size: 7 + Math.random() * 7, life: 1 });
      if (race.smoke.length > 220) race.smoke.shift();
    }
  };

  for (const car of race.cars) {
    if (car.finished) continue;
    let drive;
    if (car.isPlayer) {
      drive = readDriveInput(input);
      if (drive.boost && player.boostMeter > 0 && !player._boostSounded) {
        player._boostSounded = true;
        race.audio.boostWhoosh();
      }
      if (!drive.boost) player._boostSounded = false;
    } else {
      const gapToPlayer = car.progress - player.progress;
      drive = rivalInput(car, car._rivalIndex, car._skill, gapToPlayer, race.track, dt);
    }
    // Slipstream: drafting the car ahead fills the boost meter.
    const draft = findDraftTarget(car, race.cars);
    car.draftTarget = draft;
    car.drafting = draft !== null;
    if (car.drafting) car.boostMeter = Math.min(100, car.boostMeter + 42 * dt);
    // Boost pads and nitro pickups on the racing line.
    for (let p = 0; p < race.boostPadFractions.length; p += 1) {
      const padS = race.boostPadFractions[p] * race.track.length;
      const crossed = car._prevPadS === undefined
        ? false
        : (car._prevPadS < padS && car.s >= padS) || (car._prevPadS > padS && car.s < padS && car._prevPadS > race.track.length - 200);
      if (crossed && car.lastPad !== p) {
        car.lastPad = p;
        car.speed = Math.min(car.speed + 26, car.car.topSpeed * 1.4);
        if (car.isPlayer) car.boostMeter = Math.min(100, car.boostMeter + 18);
      }
      car._prevPadS = car.s;
    }
    for (const pk of race.pickups) {
      if (pk.taken) continue;
      const at = pointAtDistance(race.track, pk.s);
      const px = at.x - Math.sin(at.angle) * pk.d;
      const py = at.y + Math.cos(at.angle) * pk.d;
      if (Math.hypot(car.x - px, car.y - py) < 34) {
        pk.taken = true;
        if (car.isPlayer) {
          car.boostMeter = 100;
          race.flashText = 'NITRO!';
          race.flashTimer = 1.2;
        }
      }
    }
    const lapBefore = car.lap;
    const stepped = stepCarPhysics(car, drive, race.track, dt, race.weather.grip, emit);
    car.lap = stepped.lap;
    if (stepped.lapChanged && car.lap > lapBefore) {
      const lapTime = race.raceTime - car.lapStartTime;
      car.lapStartTime = race.raceTime;
      if (lapTime > 2) {
        car.lapTimes.push(lapTime);
        if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
      }
      if (car.isPlayer) {
        race.flashText = car.lap > race.laps ? 'FINISH!' : `LAP ${car.lap}/${race.laps}`;
        race.flashTimer = 1.6;
        race.audio.lapChime();
        if (car.lap > race.laps) {
          car.finished = true;
          car.finishTime = race.raceTime;
        }
      } else if (car.lap > race.laps && !car.finished) {
        car.finished = true;
        car.finishTime = race.raceTime + Math.max(0, (race.track.length * race.laps - car.progress) / 140);
      }
    }
  }

  // Cars lean on each other.
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      separateCars(race.cars[i], race.cars[j]);
    }
  }
  // Fade the marks and smoke.
  for (const m of race.marks) m.life -= dt * 0.05;
  race.marks = race.marks.filter((m) => m.life > 0);
  for (const p of race.smoke) {
    p.life -= dt * 1.4;
    p.y -= 12 * dt;
  }
  race.smoke = race.smoke.filter((p) => p.life > 0);
  // Nitro pickups come back next lap.
  if (race.pickups.every((pk) => pk.taken)) {
    for (const pk of race.pickups) pk.taken = false;
  }

  race.positions = rankField(race);
  race.audio.updateEngine(Math.min(1, Math.abs(player.speed) / 175), player.drifting, true);

  const playerDone = player.finished;
  const allDone = race.cars.every((c) => c.finished);
  if (playerDone && (allDone || race.mode === MODE_TIME_TRIAL)) {
    finishRace(race);
  } else if (playerDone && race.raceTime - player.finishTime > 25) {
    finishRace(race);
  }
}

function finishRace(race) {
  buildResults(race);
  race.state = 'results';
  race.audio.finishFanfare();
}

function advanceFromResults(race) {
  if (race.mode === MODE_CHAMPIONSHIP && race.championshipRound < 6) {
    race.championshipRound += 1;
    startRace(race, {
      trackIdx: race.championshipRound - 1,
      carIdx: race.menu.carIdx,
      modeIdx: race.menu.modeIdx,
      weatherIdx: (race.menu.weatherIdx + 1) % WEATHERS.length,
    });
  } else {
    race.championshipRound = 1;
    race.championshipStandings = [];
    race.state = 'menu';
  }
}

/** Menu navigation: click a row or the RACE button, or press Enter. */
function updateMenu(race, input) {
  const menu = race.menu;
  // Row rectangles are the ones the HUD drew last frame, so clicks land
  // exactly on the rows the player sees.
  const columns = [
    { rects: menu.trackRects, key: 'trackIdx' },
    { rects: menu.carRects, key: 'carIdx' },
    { rects: menu.modeRects, key: 'modeIdx' },
  ];
  for (const col of columns) {
    for (let i = 0; i < (col.rects?.length ?? 0); i += 1) {
      const rect = col.rects[i];
      if (input.clicked && input.clickX >= rect.x && input.clickX <= rect.x + rect.w
        && input.clickY >= rect.y && input.clickY <= rect.y + rect.h) {
        menu[col.key] = i;
        input.clicked = false;
      }
    }
  }
  if (menu.weatherRects) {
    menu.weatherRects.forEach((rect, i) => {
      if (input.clickedIn(rect)) menu.weatherIdx = i;
    });
  }
  if (menu.raceRect && input.clickedIn(menu.raceRect)) {
    startRace(race, { trackIdx: menu.trackIdx, carIdx: menu.carIdx, modeIdx: menu.modeIdx, weatherIdx: menu.weatherIdx });
    return;
  }
  if (confirmPressed(input)) {
    startRace(race, { trackIdx: menu.trackIdx, carIdx: menu.carIdx, modeIdx: menu.modeIdx, weatherIdx: menu.weatherIdx });
  }
}

// tracks.js — the six circuits of EMBERLINE: their shapes, lengths and weather.
// A track is a closed loop of control points, smoothed into a dense centreline
// polyline by a Catmull-Rom spline. Every race query (where am I on the track,
// how far to the next corner, where is the finish line) runs on that polyline.

/** One Catmull-Rom segment between p1 and p2, sampled `steps` times. */
function catmullRomSegment(p0, p1, p2, p3, steps, out) {
  for (let i = 0; i < steps; i += 1) {
    const t = i / steps;
    const t2 = t * t;
    const t3 = t2 * t;
    out.push([
      0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
    ]);
  }
}

/** Smooth a closed loop of control points into a dense centreline polyline. */
export function smoothClosedLoop(control, stepsPerSegment) {
  const out = [];
  const n = control.length;
  for (let i = 0; i < n; i += 1) {
    catmullRomSegment(control[(i - 1 + n) % n], control[i], control[(i + 1) % n], control[(i + 2) % n], stepsPerSegment, out);
  }
  return out;
}

export const WEATHER_CLEAR = 'clear';
export const WEATHER_RAIN = 'rain';
export const WEATHER_DUSK = 'dusk';
export const WEATHER_FOG = 'fog';

export const WEATHERS = [
  { id: WEATHER_CLEAR, name: 'Clear', grip: 1.0, label: 'CLEAR SKIES' },
  { id: WEATHER_RAIN, name: 'Rain', grip: 0.82, label: 'RAIN — SLICK' },
  { id: WEATHER_DUSK, name: 'Dusk', grip: 0.95, label: 'DUSK' },
  { id: WEATHER_FOG, name: 'Fog', grip: 0.9, label: 'FOG — LOW VIS' },
];

/** The six circuits. Control points live in a 2600 x 1700 world. */
export const TRACK_DEFS = [
  {
    id: 'ember-oval', name: 'Ember Oval', shape: 'High-speed oval',
    width: 132, weather: WEATHER_CLEAR,
    control: [[500, 350], [1300, 300], [2100, 350], [2250, 600], [2250, 1100], [2100, 1350], [1300, 1400], [500, 1350], [350, 1100], [350, 600]],
  },
  {
    id: 'serpent-pass', name: 'Serpent Pass', shape: 'Flowing S-curves',
    width: 118, weather: WEATHER_RAIN,
    control: [[400, 500], [900, 320], [1500, 480], [2000, 340], [2250, 700], [1950, 950], [1500, 820], [1100, 1150], [700, 1250], [350, 950]],
  },
  {
    id: 'hairpin-ridge', name: 'Hairpin Ridge', shape: 'Three brutal hairpins',
    width: 116, weather: WEATHER_DUSK,
    control: [[400, 400], [1200, 320], [1900, 380], [2200, 700], [1800, 850], [2100, 1150], [1400, 1350], [900, 1100], [500, 1300], [300, 800]],
  },
  {
    id: 'chicane-circuit', name: 'Chicane Circuit', shape: 'Chicane and sweepers',
    width: 120, weather: WEATHER_CLEAR,
    control: [[350, 600], [900, 350], [1500, 420], [1750, 700], [1400, 800], [1900, 950], [2200, 1200], [1500, 1400], [800, 1300], [400, 1000]],
  },
  {
    id: 'switchback-vale', name: 'Switchback Vale', shape: 'Tight switchback zigzag',
    width: 104, weather: WEATHER_FOG,
    control: [[400, 500], [1000, 350], [1500, 600], [1100, 850], [1700, 800], [2100, 1050], [1600, 1250], [1000, 1150], [600, 1350], [300, 900]],
  },
  {
    id: 'grand-figure-eight', name: 'Grand Figure Eight', shape: 'Crossover figure-eight',
    width: 122, weather: WEATHER_DUSK,
    control: [[1300, 300], [2000, 450], [2200, 850], [1500, 1000], [900, 1150], [350, 950], [500, 550], [900, 700]],
  },
];

/** Build a race-ready track: dense centreline, cumulative lengths, total length. */
export function buildTrack(def) {
  const points = smoothClosedLoop(def.control, 24);
  const cum = [0];
  let length = 0;
  for (let i = 1; i <= points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i % points.length];
    length += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cum.push(length);
  }
  return { def, points, cum, length, width: def.width };
}

/** Wrap a distance into [0, length). */
export function wrapDistance(track, s) {
  let v = s % track.length;
  if (v < 0) v += track.length;
  return v;
}

/** Point and tangent angle on the centreline at distance `s` along the track. */
export function pointAtDistance(track, s) {
  const w = wrapDistance(track, s);
  const { points, cum } = track;
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= w) lo = mid; else hi = mid;
  }
  const segLen = cum[lo + 1] - cum[lo] || 1;
  const f = (w - cum[lo]) / segLen;
  const a = points[lo % points.length];
  const b = points[(lo + 1) % points.length];
  return {
    x: a[0] + (b[0] - a[0]) * f,
    y: a[1] + (b[1] - a[1]) * f,
    angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
  };
}

/** How much the track turns between `s` and `s + ahead`: >0 means a left ahead. */
export function curvatureAhead(track, s, ahead) {
  const a1 = pointAtDistance(track, s).angle;
  const a2 = pointAtDistance(track, s + ahead).angle;
  let d = a2 - a1;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Nearest point on the centreline to (x, y): distance along the track `s`,
 * signed lateral offset `lateral` (positive = left of travel) and distance.
 */
export function nearestOnTrack(track, x, y) {
  const { points, cum } = track;
  let best = { s: 0, lateral: 0, distance: Infinity };
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const segLen2 = dx * dx + dy * dy || 1;
    let t = ((x - a[0]) * dx + (y - a[1]) * dy) / segLen2;
    t = Math.max(0, Math.min(1, t));
    const px = a[0] + dx * t;
    const py = a[1] + dy * t;
    const dist = Math.hypot(x - px, y - py);
    if (dist < best.distance) {
      const segLen = Math.sqrt(segLen2);
      const nx = -dy / segLen;
      const ny = dx / segLen;
      best = { s: cum[i] + segLen * t, lateral: (x - px) * nx + (y - py) * ny, distance: dist };
    }
  }
  return best;
}

/** Boost pads sit at these fractions of each lap; nitro pickups at these (fraction, lateral). */
export const BOOST_PAD_FRACTIONS = [0.22, 0.58, 0.86];
export const NITRO_SPOTS = [{ f: 0.38, d: -26 }, { f: 0.72, d: 28 }];

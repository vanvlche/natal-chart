// 입력값 → 출생차트 데이터

import { BODY_ID, houses, julianDay, position } from './ephemeris.js';
import { PLANETS, elementOf, modeOf } from './terms.js';

export const norm = (x) => ((x % 360) + 360) % 360;
/** a에서 b까지 가장 가까운 방향의 각도(-180~180) */
export const arc = (a, b) => norm(b - a + 180) - 180;

// 각 항목의 오브는 두 요소의 오브를 평균한다. 노드 같은 수학적 점은 0도로 두어
// 행성과의 각은 절반 오브가 되고 점끼리는 각을 만들지 않는다. AC·MC 는 행성과 같게 본다.
export const ASPECTS = [
  { key: 'conjunction', angle: 0, orb: 10, tone: 'hard', major: true },
  { key: 'opposition', angle: 180, orb: 10, tone: 'hard', major: true },
  { key: 'square', angle: 90, orb: 10, tone: 'hard', major: true },
  { key: 'trine', angle: 120, orb: 10, tone: 'soft', major: true },
  { key: 'sextile', angle: 60, orb: 6, tone: 'soft', major: true },
  { key: 'quincunx', angle: 150, orb: 3, tone: 'inconjunct', major: false },
  { key: 'semisextile', angle: 30, orb: 3, tone: 'inconjunct', major: false },
  { key: 'semisquare', angle: 45, orb: 3, tone: 'minor', major: false },
  { key: 'sesquiquadrate', angle: 135, orb: 3, tone: 'minor', major: false },
  { key: 'quintile', angle: 72, orb: 2, tone: 'minor', major: false },
  { key: 'biquintile', angle: 144, orb: 2, tone: 'minor', major: false },
];
const POINTS = new Set(['node', 'lilith', 'fortune', 'vertex']);
const orbWeight = (key) => (POINTS.has(key) ? 0 : 1);

/** 도·분·초로 나누되 별자리 경계를 넘겨 반올림하지 않는다. */
export function split(lon, unit = 'sec') {
  const l = norm(lon);
  const sign = Math.floor(l / 30);
  const inSign = l - sign * 30;
  if (unit === 'min') {
    const t = Math.min(Math.round(inSign * 60), 30 * 60 - 1);
    return { sign, deg: Math.floor(t / 60), min: t % 60 };
  }
  const t = Math.min(Math.round(inSign * 3600), 30 * 3600 - 1);
  return { sign, deg: Math.floor(t / 3600), min: Math.floor(t / 60) % 60, sec: t % 60 };
}

export function houseOf(lon, cusps) {
  for (let h = 1; h <= 12; h++) {
    const from = cusps[h], to = cusps[h === 12 ? 1 : h + 1];
    if (norm(lon - from) < norm(to - from)) return h;
  }
  return 12;
}

function findAspect(a, b, orbScale) {
  const sep = Math.abs(arc(a.lon, b.lon));
  const weight = (orbWeight(a.key) + orbWeight(b.key)) / 2;
  let best = null;
  for (const asp of ASPECTS) {
    const orb = Math.abs(sep - asp.angle);
    if (orb <= asp.orb * weight * orbScale && weight > 0 && (!best || orb < best.orb)) best = { asp, orb };
  }
  if (!best) return null;
  // 접근·분리: 하루 뒤가 아니라 순간 속도로 판단한다. 축(AC·MC)은 속도가 없어 구분하지 않는다.
  let applying = null;
  if (Number.isFinite(a.speed) && Number.isFinite(b.speed)) {
    const dSep = Math.sign(arc(a.lon, b.lon)) * (b.speed - a.speed);
    const toward = sep > best.asp.angle ? -dSep : dSep;
    applying = toward > 0;
  }
  return { a: a.key, b: b.key, ...best.asp, exact: best.orb, applying };
}

/**
 * @param {object} t   { y, m, d, hour(UT, 소수), lat, lon, timeUnknown }
 * @param {object} opt { houseSystem, node: 'true'|'mean', orbScale, extras: string[] }
 */
export function computeChart(t, opt) {
  const jd = julianDay(t.y, t.m, t.d, t.hour);
  const at = (key, id) => {
    const p = position(jd, id);
    return { key, lon: norm(p.lon), lat: p.lat, speed: p.speed, retro: p.speed < 0 };
  };
  const bodies = PLANETS.map((k) => at(k, BODY_ID[k]));
  bodies.push({ ...at('node', opt.node === 'mean' ? BODY_ID.meanNode : BODY_ID.trueNode), retro: false });
  bodies.push(at('chiron', BODY_ID.chiron));

  const h = t.timeUnknown ? null : houses(jd, t.lat, t.lon, opt.houseSystem);
  const extras = opt.extras || [];
  if (extras.includes('lilith')) bodies.push({ ...at('lilith', BODY_ID.lilith), retro: false });
  let dayBirth = null;
  if (h) {
    const [sun, moon] = bodies;
    dayBirth = norm(sun.lon - h.asc) >= 180; // 지평선 위(7~12하우스 쪽)
    if (extras.includes('fortune')) {
      const lon = norm(dayBirth ? h.asc + moon.lon - sun.lon : h.asc + sun.lon - moon.lon);
      bodies.push({ key: 'fortune', lon, retro: false });
    }
    if (extras.includes('vertex')) bodies.push({ key: 'vertex', lon: norm(h.vertex), retro: false });
  }
  if (h) bodies.forEach((b) => { b.house = houseOf(b.lon, h.cusps); });

  const axes = h ? [{ key: 'asc', lon: norm(h.asc) }, { key: 'mc', lon: norm(h.mc) }] : [];
  const scale = opt.orbScale ?? 1;
  const aspects = [];
  const rows = [...bodies, ...axes];
  for (let i = 1; i < rows.length; i++) {
    for (let j = 0; j < Math.min(i, bodies.length); j++) {
      const found = findAspect(rows[j], rows[i], scale);
      if (found) aspects.push(found);
    }
  }

  const matrix = {};
  for (const r of rows) {
    const s = split(r.lon).sign;
    const cell = `${elementOf(s)}-${modeOf(s)}`;
    (matrix[cell] = matrix[cell] || []).push(r.key);
  }

  return {
    jd, bodies, axes, aspects, matrix, dayBirth,
    houses: h && {
      system: h.fallback ? 'O' : opt.houseSystem, requested: opt.houseSystem, fallback: h.fallback,
      cusps: h.cusps.map(norm), asc: norm(h.asc), mc: norm(h.mc),
    },
    siderealHours: h ? h.armc / 15 : null,
  };
}

// 도시별 표준시·서머타임 기록(IANA tz, backzone 포함)으로 현지 시각을 UT로 바꾼다.
// 브라우저 내장 시간대는 1970년 이전 기록을 도시끼리 합쳐 버리는 경우가 있어 직접 가진 표를 쓴다.

let table = null;
const parsed = new Map();

export async function loadZones(url = new URL('../data/tz.json', import.meta.url)) {
  if (table) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`시간대 자료를 받지 못했습니다 (${res.status})`);
  setZones(await res.json());
}

export function setZones(json) {
  table = json;
  parsed.clear();
}

export const hasZone = (name) => !!table?.zones[name];

function zone(name) {
  if (parsed.has(name)) return parsed.get(name);
  const packed = table?.zones[name];
  if (!packed) throw new Error(`알 수 없는 시간대: ${name}`);
  const [kinds, order, gaps] = packed.split('|');
  const kind = kinds.split(' ').map((k) => {
    const tag = /[DL]$/.test(k) ? k.slice(-1) : '';
    return { sec: parseInt(tag ? k.slice(0, -1) : k, 36), dst: tag === 'D', lmt: tag === 'L' };
  });
  const times = [];
  let t = 0;
  if (gaps) {
    for (const g of gaps.split(' ')) {
      t += seconds(g);
      times.push(t);
    }
  }
  const z = { times, segs: [...order].map((c) => kind[parseInt(c, 36)]) };
  parsed.set(name, z);
  return z;
}

// '분.초'(36진수). 음수일 때는 분만 음수이고 초는 더한다(파이썬 divmod 규칙).
function seconds(gap) {
  const [m, s] = gap.split('.');
  return parseInt(m, 36) * 60 + (s ? parseInt(s, 36) : 0);
}

function resolve(seg, lon) {
  // 표준시 도입 전에는 도시 대표값 대신 출생지 경도의 지방평균시를 쓴다.
  return seg.lmt && Number.isFinite(lon) ? { ...seg, sec: Math.round(lon * 240) } : seg;
}

/** UTC 초 → 그 시점의 오프셋 */
export function offsetAt(name, utcSec, lon) {
  const { times, segs } = zone(name);
  let lo = 0, hi = times.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= utcSec) lo = mid + 1; else hi = mid;
  }
  return resolve(segs[lo], lon);
}

/**
 * 현지 시각 → 가능한 오프셋.
 * status: 'ok' | 'twice'(시계를 되돌려 같은 시각이 두 번) | 'skipped'(시계를 앞당겨 없는 시각)
 */
export function localOffsets(name, y, mo, d, h, mi, lon) {
  const { times, segs } = zone(name);
  const local = Date.UTC(y, mo - 1, d, h, mi) / 1000;
  const hits = [];
  for (let i = 0; i < segs.length; i++) {
    const seg = resolve(segs[i], lon);
    const utc = local - seg.sec;
    const from = i === 0 ? -Infinity : times[i - 1];
    const to = i < times.length ? times[i] : Infinity;
    if (utc >= from && utc < to) hits.push(seg);
  }
  if (hits.length === 1) return { status: 'ok', options: hits };
  if (hits.length > 1) return { status: 'twice', options: hits };
  // 존재하지 않는 시각: 바뀌기 직전의 기준으로 읽는다.
  let i = 0;
  while (i < times.length && local - resolve(segs[i], lon).sec >= times[i]) i++;
  const before = resolve(segs[Math.max(0, i - 1)], lon);
  const after = resolve(segs[Math.min(segs.length - 1, i)], lon);
  return { status: 'skipped', options: [before, after] };
}

export function formatOffset(sec) {
  const s = Math.abs(sec);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const sign = sec < 0 ? '−' : '+';
  return `UTC${sign}${h}${m || r ? `:${String(m).padStart(2, '0')}` : ''}${r ? `:${String(r).padStart(2, '0')}` : ''}`;
}

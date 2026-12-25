// 출생지 찾기. 국내 시·군·구는 바로, 해외 도시는 필요할 때만 불러온다.

let korea = null;
let world = null;
let worldLoading = null;

const METRO = new Set(['서울', '부산', '대구', '인천', '광주', '대전', '울산']);
const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/[\s.,'’\-]/g, '');

const enNames = (() => {
  try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch { return null; }
})();
const countryEn = (cc) => (cc === 'KR' ? 'Korea' : enNames ? enNames.of(cc) : cc);

export const SEOUL = {
  name: '서울', country: '대한민국', cc: 'KR', nameEn: 'Seoul', countryEn: 'Korea', lat: 37.55, lon: 126.9667, tz: 'Asia/Seoul', region: '서울',
};

function toKorean([name, region, lat, lon, alias, en]) {
  const north = region === '이북';
  const full = METRO.has(region) && name !== region ? `${region} ${name}` : name;
  // 같은 이름(광주·고성·순천 등)은 지역을 붙여 구분한다.
  return {
    name: full, country: north ? '북한' : '대한민국', cc: north ? 'KP' : 'KR', nameEn: en, countryEn: countryEn(north ? 'KP' : 'KR'),
    lat, lon, tz: north ? 'Asia/Pyongyang' : 'Asia/Seoul', region, keys: [name, full, ...alias.split(' ')].filter(Boolean).map(strip), en: strip(en),
  };
}

export async function loadKorea() {
  if (korea) return korea;
  const res = await fetch(new URL('../data/places-kr.json', import.meta.url));
  if (!res.ok) throw new Error('국내 지명 자료를 받지 못했습니다');
  const list = (await res.json()).map(toKorean);
  const count = {};
  list.forEach((p) => { count[p.name] = (count[p.name] || 0) + 1; });
  list.forEach((p) => { p.twin = count[p.name] > 1; });
  korea = list;
  return korea;
}

export function loadWorld() {
  if (!worldLoading) {
    worldLoading = fetch(new URL('../data/places-world.tsv', import.meta.url))
      .then((res) => { if (!res.ok) throw new Error('해외 지명 자료를 받지 못했습니다'); return res.text(); })
      .then((text) => {
        const lines = text.split('\n');
        const head = JSON.parse(lines[0]);
        world = { countries: head.countries, zones: head.zones, rows: lines.slice(1).map((l) => l.split('\t')) };
        world.index = world.rows.map((r) => ({ ko: strip(r[0]), en: strip(r[1]), alias: r[7] ? r[7].split(' ').map(strip) : [] }));
        return world;
      })
      .catch((e) => { worldLoading = null; throw e; });
  }
  return worldLoading;
}

function toWorld(i) {
  const [ko, en, cc, admin, lat, lon, tz] = world.rows[i];
  return {
    name: ko || en, country: world.countries[cc] || cc, cc, admin, nameEn: en, countryEn: countryEn(cc),
    lat: +lat, lon: +lon, tz: world.zones[+tz], region: '',
  };
}

function rank(q, names, en) {
  let best = 9;
  names.forEach((n, i) => {
    const s = n === q ? 0 : n.startsWith(q) ? 2 : q.length > 1 && n.includes(q) ? 4 : 9;
    if (s < 9) best = Math.min(best, s + (i > 1 ? 1 : 0));
  });
  if (en) best = Math.min(best, en === q ? 0 : en.startsWith(q) ? 2 : q.length > 2 && en.includes(q) ? 5 : 9);
  return best;
}

/** 한글 입력 중간 상태(강ㄴ, 설)에서도 결과가 끊기지 않게 마지막 글자의 자음을 떼어 본다. */
function loosen(q) {
  const t = q.replace(/[ㄱ-ㅎㅏ-ㅣ]+$/, '');
  if (t !== q) return t;
  const c = q.charCodeAt(q.length - 1) - 0xac00;
  return c >= 0 && c < 11172 && c % 28 ? q.slice(0, -1) + String.fromCharCode(0xac00 + c - (c % 28)) : '';
}

function find(q) {
  const out = [];
  (korea || []).forEach((p, i) => {
    const s = rank(q, p.keys, p.en);
    if (s < 9) out.push({ s, o: i, p });
  });
  out.sort((a, b) => a.s - b.s || a.o - b.o);
  const near = out.map((x) => x.p);
  if (!world) return near;
  const far = [];
  const country = Object.keys(world.countries).find((cc) => cc !== 'KP' && strip(world.countries[cc]) === q);
  world.index.forEach((x, i) => {
    const s = country && world.rows[i][2] === country ? 1 : rank(q, x.ko ? [x.ko, x.ko, ...x.alias] : x.alias, x.en);
    if (s < 9) far.push({ s, i });
  });
  far.sort((a, b) => a.s - b.s || a.i - b.i);
  // 국내 결과가 정확히 맞으면 먼저, 아니면 해외의 정확한 이름을 앞세운다.
  const exactFar = far.filter((f) => f.s <= 1), restFar = far.filter((f) => f.s > 1);
  const pick = (list, n) => list.slice(0, n).map((f) => toWorld(f.i));
  const exactNear = out.filter((x) => x.s <= 1).map((x) => x.p), restNear = out.filter((x) => x.s > 1).map((x) => x.p);
  return [...exactNear, ...pick(exactFar, 12), ...restNear, ...pick(restFar, 30)];
}

/** @returns {{list: object[], near: boolean}} near 는 정확한 이름이 없어 비슷한 이름을 보인다는 뜻 */
export function searchPlaces(text) {
  const q = strip(text);
  if (!q) return { list: [], near: false };
  for (let t = q; t; t = loosen(t)) {
    const list = find(t);
    if (list.length) return { list: list.slice(0, 40), near: false };
  }
  const list = q.length > 1 ? find(q.slice(0, -1)) : [];
  return { list: list.slice(0, 12), near: true };
}

/** 좌표만 아는 곳: 가장 가까운 도시의 시간대를 쓴다. */
export async function nearestZone(lat, lon) {
  await loadWorld();
  const k = Math.cos((lat * Math.PI) / 180);
  let best = Infinity, tz = 'Asia/Seoul';
  const test = (la, lo, z) => {
    let dx = Math.abs(lo - lon); if (dx > 180) dx = 360 - dx;
    const d = (dx * k) ** 2 + (la - lat) ** 2;
    if (d < best) { best = d; tz = z; }
  };
  world.rows.forEach((r) => test(+r[4], +r[5], world.zones[+r[6]]));
  (korea || []).forEach((p) => test(p.lat, p.lon, p.tz));
  return tz;
}

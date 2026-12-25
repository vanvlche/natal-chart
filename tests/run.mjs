// node tests/run.mjs
// 기준값(reference.json)은 Swiss Ephemeris C 라이브러리(pyswisseph 2.10.03)와 파이썬 zoneinfo 로 만들었다.
import fs from 'node:fs';
import create from '../vendor/swisseph/swisseph.js';
import { init } from '../js/ephemeris.js';
import { arc, computeChart } from '../js/chart.js';
import { localOffsets, offsetAt, setZones } from '../js/timezone.js';
import { hasLeapMonth, toLunar, toSolar } from '../js/lunar.js';

const file = (p) => new URL(`../${p}`, import.meta.url);
const bytes = (p) => { const b = fs.readFileSync(file(p)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
await init(create, bytes('vendor/swisseph/swisseph.wasm'), bytes('vendor/swisseph/swisseph.data'));
setZones(JSON.parse(fs.readFileSync(file('data/tz.json'))));
const ref = JSON.parse(fs.readFileSync(file('tests/reference.json')));

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? '통과' : '실패'}  ${name}${detail ? `  ${detail}` : ''}`); };

let worst = 0;
for (const c of ref.charts) {
  const [y, m, d, hour, lat, lon, houseSystem] = c.t;
  const r = computeChart({ y, m, d, hour, lat, lon }, { houseSystem, node: 'true', orbScale: 1, extras: [] });
  for (const b of r.bodies) worst = Math.max(worst, Math.abs(arc(b.lon, c.bodies[b.key])));
  c.cusps.forEach((x, i) => { worst = Math.max(worst, Math.abs(arc(r.houses.cusps[i + 1], x))); });
  worst = Math.max(worst, Math.abs(arc(r.houses.asc, c.asc)), Math.abs(arc(r.houses.mc, c.mc)));
}
check(`행성·하우스 ${ref.charts.length}개 차트`, worst * 3600 < 0.01, `최대 차이 ${(worst * 3600).toFixed(5)}초`);

const wrong = ref.zones.filter(([z, t, sec]) => offsetAt(z, t).sec !== sec);
check(`시간대 ${ref.zones.length}개 시점`, !wrong.length, wrong.slice(0, 3).join(' '));

const seoul = (...a) => { const r = localOffsets('Asia/Seoul', ...a, 126.9667); return `${r.status} ${r.options.map((o) => o.sec / 3600).join('/')}`; };
const korea = [
  [[1955, 1, 1, 12, 0], 'ok 8.5'], [[1958, 7, 15, 12, 0], 'ok 9.5'], [[1961, 8, 9, 12, 0], 'ok 8.5'], [[1961, 8, 11, 12, 0], 'ok 9'],
  [[1950, 6, 25, 4, 0], 'ok 10'], [[1987, 7, 1, 12, 0], 'ok 10'], [[1987, 10, 11, 2, 30], 'twice 10/9'], [[1988, 5, 8, 2, 30], 'skipped 9/10'], [[2002, 6, 1, 0, 0], 'ok 9'],
];
for (const [a, want] of korea) check(`서울 ${a.slice(0, 3).join('.')} ${a[3]}:${String(a[4]).padStart(2, '0')}`, seoul(...a) === want, seoul(...a));

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
check('음력 1963년 윤4월 10일', same(toSolar(1963, 4, 10, true), { y: 1963, m: 6, d: 1 }));
check('음력 없는 날(1963년 2월 30일)', toSolar(1963, 2, 30) === null);
check('윤달 있는 달만 표시', hasLeapMonth(1963, 4) && !hasLeapMonth(1963, 5));
check('양력 2026년 2월 17일 = 설날', same(toLunar(2026, 2, 17), { y: 2026, m: 1, d: 1, leap: false }));

console.log(failed ? `\n${failed}건 실패` : '\n모두 통과');
process.exit(failed ? 1 : 0);

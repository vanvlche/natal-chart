// 차트 머리글과 복사용 텍스트

import { split } from './chart.js';
import { formatOffset } from './timezone.js';
import { ELEMENTS, MODES, MONTHS_EN, elementOf, houseSystemName, modeOf, terms } from './terms.js';

const two = (n) => String(n).padStart(2, '0');

/** 예: 126e58, 37n33 */
export function coords(lat, lon) {
  const f = (v, pos, neg) => {
    const t = Math.round(Math.abs(v) * 60);
    return `${Math.floor(t / 60)}${v < 0 ? neg : pos}${two(t % 60)}`;
  };
  return `${f(lon, 'e', 'w')}, ${f(lat, 'n', 's')}`;
}

function coordsLong(lat, lon) {
  const f = (v, pos, neg) => {
    const t = Math.round(Math.abs(v) * 60);
    return `${Math.floor(t / 60)}°${two(t % 60)}'${v < 0 ? neg : pos}`;
  };
  return `${f(lat, 'N', 'S')}, ${f(lon, 'E', 'W')}`;
}

export function clock(h, mi, lang) {
  const h12 = h % 12 || 12;
  return lang === 'en' ? `${h12}:${two(mi)} ${h < 12 ? 'a.m.' : 'p.m.'}` : `${h < 12 ? '오전' : '오후'} ${h12}:${two(mi)}`;
}

function siderealText(hours) {
  const t = Math.round(hours * 3600) % 86400;
  return `${Math.floor(t / 3600)}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}`;
}

const weekday = (d) => new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay();

export const placeName = (place, lang) => (lang === 'en' ? [place.nameEn, place.countryEn] : [place.name, place.country]).filter(Boolean).join(', ');

/** 표준시가 지금과 다르거나 서머타임이면 차트에 함께 적는다. */
export function offsetNote(offset, lang, long = false) {
  if (offset.manual) return lang === 'en' ? `Time zone set to ${formatOffset(offset.sec)}` : `시간대 직접 지정 ${formatOffset(offset.sec)}`;
  if (offset.dst) return lang === 'en' ? `Daylight saving time, ${formatOffset(offset.sec)}` : `서머타임 적용 ${formatOffset(offset.sec)}`;
  if (offset.lmt) return lang === 'en' ? `Local mean time, ${formatOffset(offset.sec)}` : `지방평균시 ${formatOffset(offset.sec)}`;
  if (offset.unusual) return lang === 'en' ? `Standard time then ${formatOffset(offset.sec)}` : `당시 표준시 ${formatOffset(offset.sec)}`;
  return long ? formatOffset(offset.sec) : '';
}

/** 이미지 머리글: 왼쪽·오른쪽 세 줄씩과 붉은 글씨의 차트 정보 */
export function headline(info, lang) {
  const T = terms(lang), en = lang === 'en', { date, time, ut, place } = info;
  const left = [
    en ? `${T.weekday[weekday(date)]}., ${date.d} ${MONTHS_EN[date.m - 1]} ${date.y}` : `${date.y}년 ${date.m}월 ${date.d}일 (${T.weekday[weekday(date)]})`,
    placeName(place, lang),
    coords(place.lat, place.lon),
  ];
  const sameDay = ut.d === date.d && ut.m === date.m;
  const utDay = sameDay ? '' : en ? ` ${ut.d} ${MONTHS_EN[ut.m - 1].slice(0, 3)}.` : ` (${ut.m}월 ${ut.d}일)`;
  const right = time
    ? [
      [en ? 'Time:' : '시각', clock(time.h, time.mi, lang)],
      [en ? 'Univ.Time:' : 'UT', `${ut.h}:${two(ut.mi)}${ut.s ? `:${two(ut.s)}` : ''}${utDay}`],
      [en ? 'Sid. Time:' : '항성시', siderealText(info.siderealHours)],
    ]
    : [
      [en ? 'Time:' : '시각', en ? 'unknown' : '모름'],
      [en ? 'Univ.Time:' : 'UT', `${ut.h}:${two(ut.mi)}${utDay}`],
      ['', en ? '(noon)' : '(정오 기준)'],
    ];
  const method = [en ? 'Natal Chart' : '출생차트'];
  if (info.houseSystem) method.push(en ? `Houses: ${houseSystemName(info.houseSystem, lang)}` : `하우스: ${houseSystemName(info.houseSystem, lang)}`);
  method.push(en ? `Sun sign: ${T.signFull(info.sunSign)}` : `태양: ${T.signFull(info.sunSign)}`);
  if (info.ascSign !== null) method.push(en ? `Ascendant: ${T.signFull(info.ascSign)}` : `상승: ${T.signFull(info.ascSign)}`);
  const note = time ? offsetNote(info.offset, lang) : '';
  if (note) method.push(note);
  return { left, right, method, keyWidth: en ? 4.9 : 3.1 };
}

const position = (lon, T, unit) => {
  const s = split(lon, unit);
  return `${T.signFull(s.sign)} ${s.deg}°${two(s.min)}'${unit === 'min' ? '' : `${two(s.sec)}"`}`;
};

const orbText = (deg) => {
  const t = Math.round(deg * 60);
  return `${Math.floor(t / 60)}°${two(t % 60)}'`;
};

/** 복사용 텍스트. 항목별로 나눠 돌려주어 따로 복사할 수 있게 한다. */
export function sections(chart, info, lang) {
  const T = terms(lang), en = lang === 'en', { date, time, ut, place, lunar } = info;
  const out = [];
  const title = en ? 'Natal Chart' : '출생차트';
  const who = info.name ? `${info.name}${info.gender ? ` (${T.gender[info.gender]})` : ''}` : info.gender ? T.gender[info.gender] : '';

  const day = en
    ? `${T.weekday[weekday(date)]}, ${date.d} ${MONTHS_EN[date.m - 1]} ${date.y}`
    : `${date.y}년 ${date.m}월 ${date.d}일 ${T.weekday[weekday(date)]}요일`;
  const utDate = en ? `${ut.d} ${MONTHS_EN[ut.m - 1]} ${ut.y}` : `${ut.y}년 ${ut.m}월 ${ut.d}일`;
  const base = [
    [title, who].filter(Boolean).join(' '),
    `${day} ${time ? clock(time.h, time.mi, lang) : en ? '(time unknown, cast for noon)' : '(시각 모름, 정오 기준)'}`,
  ];
  if (lunar) base.push(en ? `Lunar date: ${lunar.y}-${two(lunar.m)}-${two(lunar.d)}${lunar.leap ? ' (leap month)' : ''}` : `음력 ${lunar.y}년 ${lunar.leap ? '윤' : ''}${lunar.m}월 ${lunar.d}일`);
  base.push(`${placeName(place, lang)} (${coordsLong(place.lat, place.lon)})`);
  base.push(`UT ${utDate} ${ut.h}:${two(ut.mi)}${ut.s ? `:${two(ut.s)}` : ''} (${offsetNote(info.offset, lang, true)})`);
  if (chart.houses) base.push(`${en ? 'Sidereal time' : '항성시'} ${siderealText(info.siderealHours)}`);
  const setup = [en ? 'Tropical' : '회귀황도'];
  if (chart.houses) setup.push(houseSystemName(chart.houses.system, lang));
  setup.push(T.node[info.node]);
  base.push(setup.join(', '));
  out.push({ id: 'base', title: en ? 'Birth data' : '기본 정보', lines: base });

  out.push({
    id: 'planets', title: en ? 'Planets' : '행성',
    lines: chart.bodies.map((b) => {
      const tail = [b.retro ? (en ? 'retrograde' : '역행') : '', b.house ? (en ? `house ${b.house}` : `${b.house}하우스`) : ''].filter(Boolean).join(', ');
      return `${T.body[b.key]} ${position(b.lon, T)}${tail ? `, ${tail}` : ''}`;
    }),
  });

  if (chart.houses) {
    const { cusps, asc, mc } = chart.houses;
    const near = (a, b) => Math.abs(((a - b + 540) % 360) - 180) < 1e-6;
    const lines = [];
    if (!near(cusps[1], asc)) lines.push(`AC ${position(asc, T, 'min')}`);
    if (!near(cusps[10], mc)) lines.push(`MC ${position(mc, T, 'min')}`);
    for (let h = 1; h <= 12; h++) {
      const tag = h === 1 && near(cusps[1], asc) ? ' (AC)' : h === 10 && near(cusps[10], mc) ? ' (MC)' : '';
      lines.push(`${en ? `House ${h}` : `${h}하우스`}${tag} ${position(cusps[h], T, 'min')}`);
    }
    out.push({ id: 'houses', title: en ? `Houses (${houseSystemName(chart.houses.system, lang)})` : `하우스 (${houseSystemName(chart.houses.system, lang)})`, lines });
  }

  const line = (a) => {
    const dir = a.applying === null ? '' : a.applying ? (en ? ' applying' : ' 접근') : en ? ' separating' : ' 분리';
    return `${T.body[a.a]} ${T.aspect[a.key]} ${T.body[a.b]} ${orbText(a.exact)}${dir}`;
  };
  const major = chart.aspects.filter((a) => a.major), minor = chart.aspects.filter((a) => !a.major);
  const order = new Map([...chart.bodies, ...chart.axes].map((b, i) => [b.key, i]));
  const byBody = (x, y) => order.get(x.a) - order.get(y.a) || order.get(x.b) - order.get(y.b);
  if (major.length) out.push({ id: 'major', title: en ? 'Major aspects (orb)' : '주요 애스펙트 (오브)', lines: major.sort(byBody).map(line) });
  if (minor.length) out.push({ id: 'minor', title: en ? 'Minor aspects (orb)' : '보조 애스펙트 (오브)', lines: minor.sort(byBody).map(line) });

  const rows = [...chart.bodies, ...chart.axes];
  const tally = (keys, pick, names) => keys.map((k) => {
    const list = rows.filter((r) => pick(split(r.lon).sign) === k).map((r) => T.body[r.key]);
    return `${names[k]} ${list.length}${list.length ? `: ${list.join(', ')}` : ''}`;
  });
  const elementNames = en ? { fire: 'Fire', earth: 'Earth', air: 'Air', water: 'Water' } : T.element;
  const modeNames = en ? { cardinal: 'Cardinal', fixed: 'Fixed', mutable: 'Mutable' } : { cardinal: '활동궁', fixed: '고정궁', mutable: '변통궁' };
  out.push({
    id: 'balance', title: en ? 'Elements and modes' : '원소와 양태',
    lines: [...tally(ELEMENTS, elementOf, elementNames), ...tally(MODES, modeOf, modeNames)],
  });
  return out;
}

export const sectionText = (s) => (s.id === 'base' ? s.lines.join('\n') : `[${s.title}]\n${s.lines.join('\n')}`);
export const fullText = (list) => list.map(sectionText).join('\n\n');

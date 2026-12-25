import { computeChart, split } from './chart.js';
import { loadFonts, renderChart } from './draw.js';
import { loadEphemeris, isReady } from './ephemeris.js';
import { hasLeapMonth, toLunar, toSolar } from './lunar.js';
import { SEOUL, loadKorea, loadWorld, nearestZone, searchPlaces } from './places.js';
import { clock, coords, fullText, offsetNote, sectionText, sections } from './report.js';
import { Ribbon } from './ribbon.js';
import { copyText, env, openInBrowser, saveImage, shareChart } from './share.js';
import { load, recent, save, session } from './store.js';
import { HOUSE_SYSTEMS, houseSystemName, terms } from './terms.js';
import { formatOffset, loadZones, localOffsets, offsetAt } from './timezone.js';

const $ = (id) => document.getElementById(id);
const all = (sel, root = document) => [...root.querySelectorAll(sel)];
const el = (tag, props = {}, ...children) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...children);
  return n;
};
const KO = terms('ko');

const DEFAULTS = { house: 'P', node: 'true', extras: [], orb: 100, lang: 'ko', layout: null };
const settings = { ...DEFAULTS, ...load('settings', {}) };
const state = { place: { ...SEOUL }, zone: null, twice: 0, result: null, images: {} };

/* ---------- 덮는 화면과 뒤로 가기 ---------- */

const layers = [];
history.replaceState(null, '');

function pushLayer(close) {
  layers.push(close);
  history.pushState({ depth: layers.length }, '');
}
let leaving = false;
window.addEventListener('popstate', () => { leaving = false; const close = layers.pop(); if (close) close(); });
// 닫기를 두 번 눌러도 한 단계만 돌아간다.
const popLayer = () => { if (layers.length && !leaving) { leaving = true; history.back(); } };

function openPanel(node, { onOpen, onClose } = {}) {
  const from = document.activeElement;
  node.hidden = false;
  document.body.classList.add('locked');
  for (const v of ['view-form', 'view-result']) $(v).inert = true;
  if (onOpen) onOpen();
  pushLayer(() => {
    node.hidden = true;
    document.body.classList.remove('locked');
    for (const v of ['view-form', 'view-result']) $(v).inert = false;
    if (onClose) onClose();
    if (from && from.isConnected) from.focus({ preventScroll: true });
  });
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && layers.length) popLayer(); });
all('[data-close]').forEach((b) => b.addEventListener('click', popLayer));

let toastTimer = 0;
function toast(text, { ms = 2600, undo } = {}) {
  const t = $('toast');
  const hide = () => t.classList.remove('on');
  t.replaceChildren(el('span', { textContent: text }));
  if (undo) {
    const b = el('button', { type: 'button', textContent: '되돌리기' });
    b.addEventListener('click', () => { hide(); undo(); });
    t.append(b);
  }
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hide, undo ? 6000 : ms);
}

/* ---------- 입력 읽기 ---------- */

const num = (id) => { const v = $(id).value.trim(); return /^\d+$/.test(v) ? Number(v) : null; };
const radio = (name) => { const r = document.querySelector(`input[name="${name}"]:checked`); return r ? r.value : null; };
const setRadio = (name, value) => all(`input[name="${name}"]`).forEach((r) => { r.checked = r.value === value; });
const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const weekday = (d) => KO.weekday[new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay()];
const longDate = (d) => `${d.y}년 ${d.m}월 ${d.d}일`;

/** 두 자리 연도는 올해를 기준으로 가장 가까운 과거로 읽는다(65 → 1965, 02 → 2002). */
function readYear() {
  const y = num('y');
  if (y === null || $('y').value.trim().length > 2) return y;
  return y + (y <= new Date().getFullYear() % 100 ? 2000 : 1900);
}

function readDate() {
  const y = readYear(), m = num('m'), d = num('d'), lunar = radio('calendar') === 'lunar';
  if (y === null) return { error: '태어난 해를 입력하세요.', focus: 'y' };
  if (m === null) return { error: '태어난 달을 입력하세요.', focus: 'm' };
  if (d === null) return { error: '태어난 날을 입력하세요.', focus: 'd' };
  if (y < 1801 || y > 2399) return { error: '연도는 1801년부터 2399년까지 계산할 수 있습니다.', focus: 'y' };
  if (m < 1 || m > 12) return { error: '월은 1부터 12까지입니다.', focus: 'm' };
  if (lunar) {
    if (y > 2050) return { error: '음력은 2050년까지 바꿀 수 있습니다.', focus: 'y' };
    const leap = radio('leap') === 'y' && hasLeapMonth(y, m);
    const solar = d >= 1 && d <= 30 ? toSolar(y, m, d, leap) : null;
    if (!solar) return { error: `음력 ${y}년 ${leap ? '윤' : ''}${m}월에는 ${d}일이 없습니다.`, focus: 'd' };
    return { solar, lunar: { y, m, d, leap } };
  }
  if (d < 1 || d > daysIn(y, m)) return { error: `${y}년 ${m}월에는 ${d}일이 없습니다.`, focus: 'd' };
  return { solar: { y, m, d }, lunar: null };
}

function readTime() {
  if ($('unknown').checked) return { unknown: true, h: 12, mi: 0 };
  let h = num('h');
  const mi = $('mi').value.trim() === '' ? 0 : num('mi'), half = radio('ampm');
  if (h === null) return { error: '태어난 시각을 입력하세요. 모르면 ‘시각을 모름’을 누르세요.', focus: 'h' };
  if (h > 23) return { error: '시는 0부터 23까지입니다.', focus: 'h' };
  if (mi === null || mi > 59) return { error: '분은 0부터 59까지입니다.', focus: 'mi' };
  if (h <= 12 && h > 0) {
    if (!half) return { error: '오전과 오후 가운데 하나를 고르세요.', focus: 'am' };
    h = (h % 12) + (half === 'pm' ? 12 : 0);
  }
  return { unknown: false, h, mi };
}

/** 현지 시각에 적용할 시간대. 직접 지정한 값이 있으면 그것을 쓴다. */
function readZone(date, time) {
  if (state.zone !== null) return { status: 'manual', offset: { sec: state.zone, manual: true } };
  const { tz, lon } = state.place;
  const r = localOffsets(tz, date.y, date.m, date.d, time.h, time.mi, lon);
  const offset = { ...r.options[r.status === 'twice' ? state.twice : 0] };
  const usual = [1767225600, 1782864000].map((t) => offsetAt(tz, t, lon)).find((o) => !o.dst) || offset;
  offset.unusual = !offset.dst && !offset.lmt && offset.sec !== usual.sec;
  return { status: r.status, offset, options: r.options };
}

function readAll() {
  const date = readDate(), time = readTime();
  if (date.error || time.error) return { date, time };
  const zone = readZone(date.solar, time);
  const t = new Date(Date.UTC(date.solar.y, date.solar.m - 1, date.solar.d, time.h, time.mi) - zone.offset.sec * 1000);
  const ut = { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes(), s: t.getUTCSeconds() };
  return { ok: true, date, time, zone, ut };
}

const options = () => ({ houseSystem: settings.house, node: settings.node, orbScale: settings.orb / 100, extras: settings.extras });

function cast(r, opt = options()) {
  const { ut } = r, { lat, lon } = state.place;
  return computeChart({ ...ut, hour: ut.h + ut.mi / 60 + ut.s / 3600, lat, lon, timeUnknown: r.time.unknown }, opt);
}

/* ---------- 입력 화면 ---------- */

const ribbon = new Ribbon($('ribbon'));

function refresh() {
  const lunarMode = radio('calendar') === 'lunar', y = readYear(), m = num('m');
  const canLeap = lunarMode && y >= 1801 && y <= 2050 && m >= 1 && m <= 12 && hasLeapMonth(y, m);
  $('leap').hidden = !canLeap;
  if (!canLeap) setRadio('leap', 'n');

  const date = readDate(), time = readTime();
  let hint = '';
  if (!date.error) {
    if (date.lunar) hint = `양력 ${longDate(date.solar)} ${weekday(date.solar)}요일`;
    else {
      const l = date.solar.y <= 2050 ? toLunar(date.solar.y, date.solar.m, date.solar.d) : null;
      hint = `${weekday(date.solar)}요일${l ? `, 음력 ${l.y}년 ${l.leap ? '윤' : ''}${l.m}월 ${l.d}일` : ''}`;
    }
  }
  $('date-hint').textContent = hint;

  const h = num('h');
  $('time-hint').textContent = !$('unknown').checked && h === 12 && radio('ampm')
    ? (radio('ampm') === 'am' ? '오전 12시는 자정(밤 12시)입니다.' : '오후 12시는 정오(낮 12시)입니다.')
    : $('unknown').checked ? '정오를 기준으로 행성만 계산합니다. 하우스와 AC·MC는 나오지 않습니다.' : '';
  $('time-row').classList.toggle('off', $('unknown').checked);
  all('#time-row input').forEach((i) => { i.disabled = $('unknown').checked; });

  $('fresh').hidden = !['name', 'y', 'm', 'd', 'h', 'mi'].some((id) => $(id).value) && !radio('gender') && !$('unknown').checked;
  showZone();
  showSky();
}

function showZone() {
  const box = $('zone'), text = $('zone-text'), twice = $('twice');
  let msg = '', special = false, choices = null, offset = null;
  try {
    const r = readAll();
    const probe = r.ok ? r.zone : readZone({ y: 2026, m: 1, d: 15 }, { h: 12, mi: 0 });
    offset = probe.offset;
    const z = formatOffset(offset.sec);
    if (offset.manual) { msg = `직접 지정한 시간대 ${z}`; special = true; }
    else if (!r.ok) msg = `시간대 ${z}`;
    else if (probe.status === 'twice') { msg = '시계를 한 시간 되돌려 같은 시각이 두 번 있던 때입니다. 하나를 고르세요.'; special = true; choices = probe.options; }
    else if (probe.status === 'skipped') { msg = `시계를 앞당겨 실제로는 없던 시각입니다. ${z} 적용`; special = true; }
    else if (offset.dst) { msg = `서머타임 기간입니다. ${z} 적용`; special = true; }
    else if (offset.lmt) { msg = `표준시를 쓰기 전입니다. 지방평균시 ${z} 적용`; special = true; }
    else if (offset.unusual) { msg = `당시 표준시 ${z} 적용`; special = true; }
    else msg = `시간대 ${z}`;
  } catch { msg = ''; }
  text.textContent = msg;
  box.classList.toggle('special', special);
  twice.hidden = !choices;
  if (choices) {
    twice.replaceChildren(...choices.flatMap((o, i) => {
      const input = el('input', { type: 'radio', name: 'twice', id: `twice-${i}`, checked: i === state.twice });
      input.addEventListener('change', () => { state.twice = i; refresh(); });
      return [input, el('label', { htmlFor: `twice-${i}`, textContent: `${o.dst ? '서머타임' : i ? '되돌린 뒤' : '되돌리기 전'} ${formatOffset(o.sec)}` })];
    }));
  }
}

let skyTimer = 0;
function showSky() {
  clearTimeout(skyTimer);
  skyTimer = setTimeout(() => {
    if (!isReady()) return;
    const r = readAll();
    const deg = (lon) => { const s = split(lon, 'min'); return `${KO.sign[s.sign]} ${s.deg}°`; };
    let chart, timed = true;
    if (r.ok) {
      chart = cast(r, { ...options(), extras: [] });
      timed = !r.time.unknown;
    } else {
      const n = new Date();
      chart = computeChart({ y: n.getUTCFullYear(), m: n.getUTCMonth() + 1, d: n.getUTCDate(), hour: n.getUTCHours() + n.getUTCMinutes() / 60, lat: state.place.lat, lon: state.place.lon }, { ...options(), extras: [] });
    }
    const sun = chart.bodies[0].lon;
    ribbon.show({ bodies: chart.bodies.slice(0, 10), hasTime: timed, asc: timed ? chart.houses.asc : (sun + 90) % 360, mc: timed ? chart.houses.mc : sun });
    // 입력을 마치면 상승점과 태양을 바로 보여 주어 잘못 쓴 시각을 알아차릴 수 있게 한다.
    $('sky').textContent = !r.ok ? `지금 ${state.place.name}의 하늘` : timed ? `상승 ${deg(chart.houses.asc)}, 태양 ${deg(sun)}` : `태양 ${deg(sun)}`;
    $('sky').classList.toggle('mine', !!r.ok);
  }, 160);
}

function showPlace() {
  const p = state.place;
  $('place-name').textContent = p.name;
  $('place-sub').textContent = [p.country, p.admin].filter(Boolean).join(' ') || coords(p.lat, p.lon);
}

function setPlace(p) {
  state.place = p;
  state.zone = null;
  state.twice = 0;
  $('zone-select').hidden = true;
  $('zone-edit').textContent = '직접 지정';
  showPlace();
  refresh();
}

/* 숫자를 다 쓰면 다음 칸으로 */
const FLOW = { y: ['m', 4, 10], m: ['d', 2, 2], d: [null, 2, 4], h: ['mi', 2, 3], mi: [null, 2, 6] };
const BACK = { m: 'y', d: 'm', mi: 'h' };
for (const [id, [next, len, soon]] of Object.entries(FLOW)) {
  const input = $(id);
  // 이미 쓴 값은 통째로 선택해 바로 고쳐 쓰게 한다. 그사이 새로 쓴 글자가 있으면 건드리지 않는다.
  input.addEventListener('focus', () => {
    const before = input.value;
    if (before) setTimeout(() => { if (input.value === before && document.activeElement === input) input.select(); }, 0);
  });
  input.addEventListener('input', () => {
    const clean = input.value.replace(/\D/g, '');
    if (clean !== input.value) input.value = clean;
    clearError(input);
    if (id === 'h') normalizeHour(false);
    // 오전·오후를 이미 골랐으면 시는 12까지라 2 이상은 한 자리로 끝난다.
    const single = id === 'h' && radio('ampm') ? 2 : soon;
    const done = clean.length >= len || (clean.length === 1 && Number(clean) >= single);
    refresh();
    if (!done) return;
    if (next) { $(next).focus(); $(next).select(); } else input.blur();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !input.value && BACK[id]) { e.preventDefault(); $(BACK[id]).focus(); }
  });
}
$('y').addEventListener('blur', () => { const y = readYear(); if (y !== null && y !== num('y')) { $('y').value = y; refresh(); } });
$('h').addEventListener('blur', () => { normalizeHour(true); refresh(); });
$('mi').addEventListener('blur', () => { if (/^\d$/.test($('mi').value)) $('mi').value = `0${$('mi').value}`; });

/** 13~23시로 쓰면 오후로, 0시로 쓰면 오전 12시로 바꿔 준다. */
function normalizeHour(leaving) {
  const h = num('h');
  if (h === null) return;
  if (h >= 13 && h <= 23) { setRadio('ampm', 'pm'); $('h').value = h - 12; }
  else if (h === 0 && (leaving || $('h').value.length === 2)) { setRadio('ampm', 'am'); $('h').value = 12; }
}

all('input[name="ampm"]').forEach((r) => r.addEventListener('change', () => { clearError($('h')); refresh(); if (!$('h').value) $('h').focus(); }));
all('input[name="calendar"], input[name="leap"]').forEach((r) => r.addEventListener('change', () => { clearError($('d')); refresh(); }));
$('unknown').addEventListener('change', () => { clearError($('h')); refresh(); });
// 성별은 둘 중 하나만, 다시 누르면 해제
all('input[name="gender"]').forEach((c) => c.addEventListener('change', () => all('input[name="gender"]').forEach((o) => { if (o !== c) o.checked = false; })));

function clearError(input) {
  const field = input.closest('.field');
  if (!field) return;
  all('[aria-invalid]', field).forEach((i) => i.removeAttribute('aria-invalid'));
  const box = field.querySelector('.error');
  if (box) box.textContent = '';
}

function showError(where, problem) {
  $(`${where}-error`).textContent = problem.error;
  const target = $(problem.focus);
  (target.closest('.seg') || target).setAttribute('aria-invalid', 'true');
  target.focus();
  $(`field-${where}`).scrollIntoView({ block: 'center' });
}

/* 시간대 직접 지정 */
(function buildZoneSelect() {
  const s = $('zone-select');
  const mins = [];
  for (let m = -720; m <= 840; m += 30) mins.push(m);
  mins.push(345, 525, 765);
  mins.sort((a, b) => a - b);
  s.append(el('option', { value: 'auto', textContent: '자동 (출생지 기록에 따름)' }), ...mins.map((m) => el('option', { value: String(m * 60), textContent: formatOffset(m * 60) })));
  s.addEventListener('change', () => {
    state.zone = s.value === 'auto' ? null : Number(s.value);
    if (state.zone === null) { s.hidden = true; $('zone-edit').textContent = '직접 지정'; }
    refresh();
  });
  $('zone-edit').addEventListener('click', () => {
    if (!s.hidden) { state.zone = null; s.value = 'auto'; s.hidden = true; $('zone-edit').textContent = '직접 지정'; refresh(); return; }
    let now = 32400;
    try { const r = readAll(); now = (r.ok ? r.zone : readZone({ y: 2026, m: 1, d: 15 }, { h: 12, mi: 0 })).offset.sec; } catch { /* 기본값 */ }
    const near = mins.reduce((a, b) => (Math.abs(b * 60 - now) < Math.abs(a * 60 - now) ? b : a));
    s.hidden = false; s.value = String(near * 60); state.zone = near * 60;
    $('zone-edit').textContent = '자동으로';
    refresh(); s.focus();
  });
}());

/* ---------- 최근 차트 ---------- */

function snapshot() {
  return {
    name: $('name').value.trim(), gender: radio('gender'), cal: radio('calendar'), y: readYear(), m: num('m'), d: num('d'), leap: radio('leap') === 'y',
    unknown: $('unknown').checked, h: num('h'), mi: num('mi') || 0, ampm: radio('ampm'), place: state.place, zone: state.zone, twice: state.twice,
  };
}

function restore(x) {
  $('name').value = x.name || '';
  setRadio('gender', x.gender);
  setRadio('calendar', x.cal);
  $('y').value = x.y ?? ''; $('m').value = x.m ?? ''; $('d').value = x.d ?? '';
  $('unknown').checked = !!x.unknown;
  $('h').value = x.h ?? ''; $('mi').value = x.h === null || x.h === undefined ? '' : String(x.mi).padStart(2, '0');
  setRadio('ampm', x.ampm);
  setPlace(x.place);
  state.zone = x.zone ?? null; state.twice = x.twice || 0;
  if (state.zone !== null) { $('zone-select').hidden = false; $('zone-select').value = String(state.zone); $('zone-edit').textContent = '자동으로'; }
  $('leap').hidden = false; setRadio('leap', x.leap ? 'y' : 'n');
  all('.error').forEach((e) => { e.textContent = ''; });
  all('[aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid'));
  refresh();
}

const EMPTY = { name: '', gender: null, cal: 'solar', y: null, m: null, d: null, leap: false, unknown: false, h: null, mi: 0, ampm: null, zone: null, twice: 0 };

$('fresh').addEventListener('click', () => {
  const kept = snapshot();
  restore({ ...EMPTY, place: { ...SEOUL } });
  $('name').focus();
  toast('입력 칸을 비웠습니다', { undo: () => restore(kept) });
});
$('name').addEventListener('input', () => { $('fresh').hidden = false; });

const SHOWN = 8;
function showRecent(full = false) {
  const list = recent.all();
  $('recent').hidden = !list.length;
  $('more-recent').hidden = full || list.length <= SHOWN;
  $('more-recent').textContent = `나머지 ${list.length - SHOWN}개 보기`;
  $('recent-list').replaceChildren(...list.slice(0, full ? list.length : SHOWN).map((x, i) => {
    const date = `${x.cal === 'lunar' ? '음력 ' : ''}${x.y}.${x.leap ? '윤' : ''}${x.m}.${x.d}`;
    const hour = x.unknown ? '시각 모름' : `${x.ampm === 'pm' ? '오후' : '오전'} ${x.h}:${String(x.mi).padStart(2, '0')}`;
    const open = el('button', { type: 'button', className: 'open' }, el('strong', { textContent: x.name || date }), el('span', { textContent: [x.name ? date : '', hour, x.place.name].filter(Boolean).join(' ') }));
    open.addEventListener('click', () => { restore(x); submit(); });
    const del = el('button', { type: 'button', className: 'del', textContent: '지우기', ariaLabel: `${x.name || date} 지우기` });
    del.addEventListener('click', () => forget('지웠습니다', () => recent.remove(i)));
    return el('li', {}, open, del);
  }));
}
function forget(text, act) {
  const kept = recent.all();
  act();
  showRecent();
  toast(text, { undo() { save('recent', kept); showRecent(); } });
}
$('more-recent').addEventListener('click', () => showRecent(true));
$('clear-recent').addEventListener('click', () => forget(`최근 차트 ${recent.all().length}개를 지웠습니다`, () => recent.clear()));

/* ---------- 차트 만들기 ---------- */

const ready = { promise: null };
function prepare() {
  if (!ready.promise) {
    ready.promise = Promise.all([loadEphemeris(), loadZones(), loadKorea()]).catch((e) => { ready.promise = null; throw e; });
  }
  return ready.promise;
}

$('birth').addEventListener('submit', (e) => { e.preventDefault(); submit(); });

async function submit() {
  document.activeElement?.blur?.();
  all('.error').forEach((x) => { x.textContent = ''; });
  const date = readDate(), time = readTime();
  if (date.error) { showError('date', date); if (time.error) $('time-error').textContent = time.error; return; }
  if (time.error) { showError('time', time); return; }
  const btn = $('submit');
  btn.setAttribute('aria-busy', 'true'); btn.textContent = isReady() ? '계산하는 중' : '천체력 받는 중';
  try {
    await prepare();
    if (!$('unknown').checked && $('mi').value.trim() === '') $('mi').value = '00';
    refresh();
    await build();
    recent.add(snapshot());
    session.save('draft', snapshot());
    showResult();
  } catch (err) {
    console.error(err);
    $('form-error').textContent = '계산에 필요한 자료를 받지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.';
  } finally {
    btn.removeAttribute('aria-busy'); btn.textContent = '차트 보기';
  }
}

const layoutNow = () => settings.layout || (window.innerWidth >= 900 ? 'landscape' : 'portrait');

/** 현재 입력과 설정으로 차트·텍스트를 계산하고 이미지를 그린다. */
async function build() {
  const r = readAll();
  const chart = cast(r);
  const name = $('name').value.trim(), { place } = state;
  const info = {
    name, gender: radio('gender'), date: r.date.solar, lunar: r.date.lunar, time: r.time.unknown ? null : { h: r.time.h, mi: r.time.mi }, ut: r.ut, place,
    offset: r.zone.offset, siderealHours: chart.siderealHours, node: settings.node, houseSystem: chart.houses ? chart.houses.system : null,
    sunSign: split(chart.bodies[0].lon).sign, ascSign: chart.houses ? split(chart.houses.asc).sign : null,
  };
  Object.values(state.images).forEach((i) => URL.revokeObjectURL(i.url));
  state.images = {};
  state.result = { chart, info, zone: r.zone };
  await loadFonts(`${name}${place.name}${place.country}`);
  await draw();
  showTexts();
  showNotice();
}

const fileName = (info) => {
  const d = info.date, name = info.name.replace(/[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ\u4e00-\u9fff_ -]/g, '').replace(/\s+/g, ' ').trim();
  return `출생차트_${name ? `${name}_` : ''}${d.y}${String(d.m).padStart(2, '0')}${String(d.d).padStart(2, '0')}.png`;
};

async function draw() {
  const layout = layoutNow(), { chart, info } = state.result;
  if (!state.images[layout]) {
    const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const canvas = renderChart(chart, info, { lang: settings.lang, layout, today });
    const blob = await new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('이미지를 만들지 못했습니다'))), 'image/png'));
    // 앱 안의 브라우저는 blob 주소의 이미지를 길게 눌러 저장하지 못하는 경우가 있어 주소에 그림을 담는다.
    const url = env.inapp ? canvas.toDataURL('image/png') : URL.createObjectURL(blob);
    state.images[layout] = { blob, url, file: new File([blob], fileName(info), { type: 'image/png' }), width: canvas.width, height: canvas.height };
    canvas.width = canvas.height = 0;
  }
  const image = state.images[layout], img = $('chart-img');
  img.width = image.width; img.height = image.height; img.src = image.url;
  img.alt = `${info.name ? `${info.name}의 ` : ''}출생차트. 같은 내용이 아래 텍스트에 있습니다.`;
  $('chart').className = `chart ${layout}`;
  setRadio('layout', layout);
  await img.decode?.().catch(() => {});
}

function showNotice() {
  const { chart, zone } = state.result, notes = [];
  if (chart.houses?.fallback) notes.push(`이 위도에서는 ${houseSystemName(chart.houses.requested, 'ko')} 하우스를 계산할 수 없어 포르피리로 표시했습니다.`);
  if (zone.status === 'skipped') notes.push('시계를 앞당겨 실제로는 없던 시각입니다. 시각을 다시 확인하세요.');
  const box = $('notice');
  box.textContent = notes.join(' ');
  box.hidden = !notes.length;
}

function showTexts() {
  const { chart, info } = state.result, list = sections(chart, info, settings.lang);
  state.result.sections = list;
  $('texts').lang = settings.lang;
  $('texts').replaceChildren(...list.map((s) => {
    const copy = el('button', { type: 'button', className: 'btn small', textContent: '복사', ariaLabel: `${s.title} 복사` });
    copy.addEventListener('click', async () => toast(await copyText(sectionText(s)) ? `${s.title.replace(/ \(.*/, '')} 텍스트를 복사했습니다` : '복사하지 못했습니다. 글자를 길게 눌러 복사하세요.'));
    return el('section', { className: 'block' }, el('div', { className: 'head' }, el('h2', { textContent: s.title }), copy), el('pre', { textContent: s.lines.join('\n') }));
  }));
}

function showResult() {
  $('view-form').hidden = true;
  $('view-result').hidden = false;
  window.scrollTo(0, 0);
  $('result-title').focus({ preventScroll: true });
  session.save('view', 'result');
  pushLayer(() => {
    session.save('view', null);
    $('view-result').hidden = true;
    $('view-form').hidden = false;
    showRecent();
    window.scrollTo(0, 0);
    ribbon.draw();
  });
}

$('back').addEventListener('click', popLayer);
all('input[name="layout"]').forEach((r) => r.addEventListener('change', async () => { settings.layout = r.value; save('settings', settings); await draw(); }));

/* ---------- 저장·복사·공유 ---------- */

$('save').addEventListener('click', async () => {
  const image = state.images[layoutNow()];
  const done = await saveImage(image.file, image.url);
  if (done === 'downloaded') toast('이미지를 저장했습니다. ‘다운로드’ 폴더에 있습니다.', { ms: 3600 });
  else if (done === 'manual') openViewer('그림을 길게 누른 다음 ‘이미지 저장’을 고르세요.');
});
$('copy').addEventListener('click', async () => {
  toast(await copyText(fullText(state.result.sections)) ? '텍스트를 모두 복사했습니다' : '복사하지 못했습니다. 글자를 길게 눌러 복사하세요.');
});
$('share').addEventListener('click', async () => {
  const { info, sections: list } = state.result, text = fullText(list);
  const done = await shareChart(state.images[layoutNow()].file, `${info.name ? `${info.name} ` : ''}출생차트`, text);
  if (done === 'unsupported') toast(await copyText(text) ? '이 브라우저에는 공유 기능이 없어 텍스트를 복사했습니다' : '이 브라우저에는 공유 기능이 없습니다', { ms: 3600 });
});

/* ---------- 크게 보기 ---------- */

let zoom = 2;
function applyZoom(keep) {
  const box = $('viewer-scroll'), img = $('viewer-img');
  const cx = (box.scrollLeft + box.clientWidth / 2) / (box.scrollWidth || 1), cy = (box.scrollTop + box.clientHeight / 2) / (box.scrollHeight || 1);
  img.style.width = `${Math.round(box.clientWidth * zoom)}px`;
  if (keep) { box.scrollLeft = cx * box.scrollWidth - box.clientWidth / 2; box.scrollTop = cy * box.scrollHeight - box.clientHeight / 2; }
}
function openViewer(tip = '') {
  const image = state.images[layoutNow()], portrait = layoutNow() === 'portrait', wide = window.innerWidth >= 900;
  openPanel($('viewer'), {
    onOpen() {
      $('viewer-img').src = image.url;
      $('viewer-img').alt = $('chart-img').alt;
      $('viewer-tip').textContent = tip;
      zoom = tip ? 1 : portrait ? (wide ? 1 : 1.8) : wide ? 1.4 : 2.6;
      applyZoom(false);
      const box = $('viewer-scroll');
      box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
      box.scrollTop = 0;
      $('zoom-in').focus({ preventScroll: true });
    },
    onClose() { $('viewer-img').removeAttribute('src'); },
  });
}
$('chart').addEventListener('click', () => openViewer());
$('zoom-in').addEventListener('click', () => { zoom = Math.min(zoom * 1.35, 6); applyZoom(true); });
$('zoom-out').addEventListener('click', () => { zoom = Math.max(zoom / 1.35, 0.6); applyZoom(true); });

/* ---------- 출생지 ---------- */

const QUICK = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '수원', '청주', '전주', '춘천', '제주'];
let quick = [];

function listPlaces(items, isQuick) {
  const ul = $('place-list');
  ul.className = isQuick ? 'places quick' : 'places';
  ul.replaceChildren(...items.map((p) => {
    // 광주는 전남과 경기에 둘 있으므로 어느 쪽인지 적는다. '서울 종로구'처럼 지역이 이름에 든 곳은 되풀이하지 않는다.
    const region = p.name === '광주' && p.region === '광주' ? '전남' : p.name.startsWith(p.region) ? '' : p.region;
    const where = [p.cc === 'KR' ? region : p.country, p.admin].filter(Boolean).join(' ');
    const b = isQuick
      ? el('button', { type: 'button' }, el('strong', { textContent: p.name }))
      : el('button', { type: 'button' }, el('strong', { textContent: p.name }), el('span', { textContent: [p.cc !== 'KR' && p.cc !== 'KP' && p.nameEn !== p.name ? p.nameEn : '', where].filter(Boolean).join(', ') }), el('span', { textContent: coords(p.lat, p.lon) }));
    b.addEventListener('click', () => {
      const { name, country, cc, admin, nameEn, countryEn, lat, lon, tz } = p;
      setPlace({ name, country, cc, admin, nameEn, countryEn, lat, lon, tz });
      popLayer();
    });
    return el('li', {}, b);
  }));
}

function search() {
  const text = $('q').value.trim();
  if (!text) { $('q-hint').textContent = ''; listPlaces(quick, true); return; }
  const { list, near } = searchPlaces(text);
  $('q-hint').textContent = !list.length ? `‘${text}’을(를) 찾지 못했습니다. 가까운 큰 도시를 찾거나 좌표로 입력하세요.` : near ? `‘${text}’과(와) 비슷한 이름입니다.` : '';
  listPlaces(list, false);
}
$('q').addEventListener('input', search);

function coordsMode(on) {
  $('place-search').hidden = on; $('coords').hidden = !on; $('co-error').textContent = '';
  (on ? $('co-name') : $('q')).focus();
}
$('to-coords').addEventListener('click', () => coordsMode(true));
$('to-search').addEventListener('click', () => coordsMode(false));
$('coords').addEventListener('submit', async (e) => {
  e.preventDefault();
  const v = ['lat-d', 'lat-m', 'lon-d', 'lon-m'].map((id) => ($(id).value.trim() === '' && id.endsWith('-m') ? 0 : num(id)));
  const [ad, am, od, om] = v;
  let problem = '';
  if (ad === null || od === null) problem = '위도와 경도의 도를 입력하세요.';
  else if (am === null || om === null || am > 59 || om > 59) problem = '분은 0부터 59까지입니다.';
  else if (ad + am / 60 > 89 || od + om / 60 > 180) problem = '위도는 89도, 경도는 180도까지 입력할 수 있습니다.';
  $('co-error').textContent = problem;
  if (problem) return;
  const lat = Number(radio('ns')) * (ad + am / 60), lon = Number(radio('ew')) * (od + om / 60);
  const name = $('co-name').value.trim() || coords(lat, lon);
  let tz = 'Asia/Seoul';
  try { tz = await nearestZone(lat, lon); } catch { $('co-error').textContent = '시간대 자료를 받지 못했습니다. 인터넷 연결을 확인하세요.'; return; }
  setPlace({ name, country: '', cc: '', admin: '', nameEn: name, countryEn: '', lat, lon, tz });
  popLayer();
});

/* ---------- 설정 ---------- */

$('set-house').append(...HOUSE_SYSTEMS.flatMap(([code, name]) => [
  el('input', { type: 'radio', name: 'house', id: `hs-${code}`, value: code }), el('label', { htmlFor: `hs-${code}`, textContent: name }),
]));

function showSettings() {
  setRadio('house', settings.house); setRadio('node', settings.node); setRadio('lang', settings.lang);
  all('input[name="extras"]').forEach((c) => { c.checked = settings.extras.includes(c.value); });
  $('orb').textContent = `${settings.orb}%`;
  const deg = (n) => `${+((n * settings.orb) / 100).toFixed(1)}°`;
  $('orb-hint').textContent = `합·오포지션·스퀘어·트라인 ${deg(10)}, 섹스타일 ${deg(6)}, 퀸컹스·세미스퀘어 ${deg(3)}, 퀸타일 ${deg(2)}`;
}
function changeSettings(patch) {
  Object.assign(settings, patch);
  save('settings', settings);
  showSettings();
}
all('input[name="house"], input[name="node"], input[name="lang"]').forEach((r) => r.addEventListener('change', () => changeSettings({ [r.name]: r.value })));
all('input[name="extras"]').forEach((c) => c.addEventListener('change', () => changeSettings({ extras: all('input[name="extras"]:checked').map((x) => x.value) })));
$('orb-down').addEventListener('click', () => changeSettings({ orb: Math.max(30, settings.orb - 10) }));
$('orb-up').addEventListener('click', () => changeSettings({ orb: Math.min(150, settings.orb + 10) }));
$('reset-settings').addEventListener('click', () => { changeSettings({ ...DEFAULTS, extras: [], layout: settings.layout }); toast('처음 설정으로 되돌렸습니다'); });

all('[data-open]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.open === 'settings') {
    const before = JSON.stringify(settings);
    openPanel($('sheet-settings'), {
      onOpen() { showSettings(); $('sheet-settings').querySelector('.sheet-body').scrollTop = 0; $('t-settings').parentElement.querySelector('button').focus({ preventScroll: true }); },
      async onClose() { if (JSON.stringify(settings) !== before && !$('view-result').hidden) await build(); else refresh(); },
    });
    return;
  }
  openPanel($('sheet-places'), {
    onOpen() {
      $('place-search').hidden = false; $('coords').hidden = true;
      $('q').value = ''; search();
      $('q').focus({ preventScroll: true });
      loadKorea().then((list) => { quick = QUICK.map((n) => list.find((p) => p.name === n && (n !== '광주' || p.region === '광주'))); search(); }).catch(() => { $('q-hint').textContent = '지명 자료를 받지 못했습니다. 인터넷 연결을 확인하세요.'; });
      loadWorld().then(() => { if ($('q').value) search(); }).catch(() => {});
    },
  });
}));

/* ---------- 시작 ---------- */

$('inapp').hidden = !env.kakao;
$('open-browser').addEventListener('click', openInBrowser);
showPlace();
showRecent();
// 휴대폰은 다른 앱에 다녀오면 화면을 새로 불러오기도 한다. 그때 보던 차트를 다시 연다.
const draft = session.load('draft', null);
if (draft && draft.place) {
  restore(draft);
  if (session.load('view', null) === 'result') submit();
} else refresh();
prepare().then(() => { refresh(); setInterval(() => { if (!$('view-form').hidden && !readAll().ok) showSky(); }, 60000); }).catch((e) => console.error(e));

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

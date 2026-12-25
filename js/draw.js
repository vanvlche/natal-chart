// 출생차트 이미지. 가로형은 예시 양식 그대로의 배치, 세로형은 같은 요소를 휴대폰 폭에 맞춰 크게 쌓은 배치다.

import { Pen, COLOR } from './pen.js';
import { arrange, place } from './labels.js';
import { arc, norm, split } from './chart.js';
import { ELEMENTS, MODES, SIGNS, elementOf, terms } from './terms.js';
import { headline } from './report.js';

const RAD = Math.PI / 180;
const two = (n) => String(n).padStart(2, '0');
const MAJOR_BODIES = new Set(['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto']);
const signColor = (sign) => COLOR[elementOf(sign)];

const MINUTE = 0.66; // 위첨자 분의 크기 비율

function degMinWidth(p, lon, size) {
  const s = split(lon, 'min');
  const d = p.width(String(s.deg), size), m = p.width(two(s.min), size * MINUTE);
  return { d, m, total: d + size * 0.06 + m };
}

/** 도수 + 위첨자 분(26³⁹). 역행은 분 아래에 붉은 R 로 표시한다. */
function degMin(p, lon, x, y, size, { align = 'left', halo, retro = false } = {}) {
  const s = split(lon, 'min'), w = degMinWidth(p, lon, size), small = size * MINUTE;
  const x0 = align === 'center' ? x - w.total / 2 : x, x1 = x0 + w.d + size * 0.06;
  p.text(String(s.deg), x0, y, { size, halo, base: 'middle' });
  p.text(two(s.min), x1, y - size * 0.25, { size: small, halo, base: 'middle' });
  if (retro) p.text('R', x1 + size * 0.04, y + size * 0.29, { size: small * 0.86, weight: 700, color: COLOR.red, halo, base: 'middle' });
  return w.total;
}

function wheel(p, chart, cx, cy, R, o) {
  const asc = chart.houses ? chart.houses.asc : 0;
  const at = (lon, r) => { const a = (180 + lon - asc) * RAD; return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
  const ray = (lon, r0, r1, style) => p.line(...at(lon, r0), ...at(lon, r1), style);
  const rIn = R * o.ringIn, rAsp = R * o.aspect, rHub = R * o.hub, tick = R * 0.028;

  // 바탕
  p.circle(cx, cy, R * o.sky, { fill: COLOR.skyOuter });
  p.circle(cx, cy, R, { fill: COLOR.ivory });
  p.circle(cx, cy, rIn, { fill: COLOR.skyInner });
  p.circle(cx, cy, rAsp, { fill: COLOR.ivory });

  // 황도대: 별자리 경계, 5도 눈금
  for (let d = 0; d < 360; d += 5) {
    if (d % 30 === 0) ray(d, rIn, R, { color: COLOR.ring, width: o.thin });
    else ray(d, rIn, rIn + R * (d % 10 === 0 ? 0.03 : 0.018), { color: COLOR.ring, width: o.thin });
  }
  p.circle(cx, cy, R, { stroke: COLOR.ring, width: o.thin });
  p.circle(cx, cy, rIn, { stroke: COLOR.ring, width: o.thin });
  SIGNS.forEach((name, i) => {
    const [x, y] = at(i * 30 + 15, (R + rIn) / 2 + R * 0.008);
    const box = Pen.glyphBox(name, 1);
    p.glyph(name, x, y, (R * o.sign) / Math.max(box.w, box.h), signColor(i), { bold: o.bold });
  });

  // 하우스 선과 축
  if (chart.houses) {
    const { cusps, mc } = chart.houses;
    for (let h = 1; h <= 12; h++) ray(cusps[h], rHub, rIn, { width: o.thin * 1.15 });
    for (const lon of [asc, mc]) {
      ray(lon, rHub, rIn, { width: o.axis });
      ray(lon + 180, rHub, rIn, { width: o.axis });
    }
  }
  p.circle(cx, cy, rHub, { fill: COLOR.ivory, stroke: COLOR.ring, width: o.thin });

  // 애스펙트 선: 행성끼리만
  const lonOf = Object.fromEntries(chart.bodies.map((b) => [b.key, b.lon]));
  const dash = {
    quincunx: [o.aspectLine * 5.5, o.aspectLine * 3.6], semisextile: [o.aspectLine * 1.1, o.aspectLine * 3],
    semisquare: [o.aspectLine * 1.1, o.aspectLine * 3], sesquiquadrate: [o.aspectLine * 1.1, o.aspectLine * 3],
  };
  const drawn = chart.aspects.filter((a) => MAJOR_BODIES.has(a.a) && MAJOR_BODIES.has(a.b) && !a.key.includes('quintile'));
  for (const a of [...drawn].sort((x, y) => Number(x.major) - Number(y.major))) {
    p.line(...at(lonOf[a.a], rAsp), ...at(lonOf[a.b], rAsp), { color: COLOR[a.tone], width: o.aspectLine, dash: dash[a.key] });
  }

  // 하우스 번호: 좁은 하우스는 바깥쪽으로 밀고, 축 위에 걸리면 옆으로 비킨다
  if (chart.houses) {
    const { cusps, mc } = chart.houses, size = R * o.number;
    const axes = [asc, asc + 180, mc, mc + 180];
    for (let h = 1; h <= 12; h++) {
      const span = norm(cusps[h === 12 ? 1 : h + 1] - cusps[h]);
      const r = Math.min(Math.max(rHub + R * o.numberAt, (size * 1.02) / (span * RAD)), rAsp * 0.94);
      let lon = cusps[h] + span / 2;
      const clear = (size * 0.72) / r / RAD;
      for (const x of axes) {
        const off = arc(x, lon);
        if (Math.abs(off) < clear && span > clear * 2.4) lon = x + (off < 0 ? -clear : clear);
      }
      const [x, y] = at(lon, r);
      p.text(String(h), x, y, { size, align: 'center', base: 'middle', halo: COLOR.ivory, haloWidth: R * 0.014 });
    }
  }

  // 행성: 정확한 자리는 파란 눈금, 기호와 도수는 겹치지 않게 옮겨서 표시
  const ring = { outer: rIn - tick, inner: rAsp, pad: R * 0.012, gap: R * 0.012, margin: R * o.margin };
  const makeLabel = (it, k) => {
    const size = R * o.planet * k, deg = R * o.degree * k, min = deg * 0.76;
    const box = Pen.glyphBox(it.body.key, size), w = degMinWidth(p, it.body.lon, deg);
    return {
      size, deg, min, gw: box.w, gh: box.h, tw: w.total, th: deg * 0.86,
      fw: Math.max(w.d, (w.m / MINUTE) * 0.76), fh: deg * 0.8 + min * 0.94,
    };
  };
  let items = chart.bodies.map((body) => ({ body, u: norm(body.lon - asc) }));
  let walls;
  if (chart.houses) {
    const { cusps, mc } = chart.houses, m = norm(mc - asc);
    walls = [{ u: 0, hard: true, end: true }, { u: 360, hard: true, end: true }, { u: 180, hard: true }, { u: m, hard: true }, { u: norm(m + 180), hard: true }];
    for (let h = 1; h <= 12; h++) {
      const u = norm(cusps[h] - asc);
      if (!walls.some((w) => Math.abs(w.u - u) < 0.05)) walls.push({ u });
    }
  } else {
    // 시간을 모르면 상승점이 없으므로 가장 넓은 빈 곳을 배열의 시작점으로 삼는다.
    const us = items.map((i) => i.u).sort((a, b) => a - b);
    let cut = us[0], best = -1;
    us.forEach((u, i) => { const g = norm(us[(i + 1) % us.length] - u); if (g > best) { best = g; cut = norm(u + g / 2); } });
    items = items.map((i) => ({ ...i, u: cut + norm(i.u - cut) }));
    walls = [{ u: cut, end: true }, { u: cut + 360, end: true }];
  }
  let { labels } = arrange(items, walls, makeLabel, ring);
  const moved = Math.max(...labels.map((l) => Math.abs(l.at - l.u)));
  if (moved > 9) {
    // 많이 옮긴 차트는 이음선이 지나갈 자리를 띠와 기호 사이에 비워 둔다.
    ring.pad = R * 0.03;
    ({ labels } = arrange(items, walls, makeLabel, ring));
  }
  for (const l of labels) {
    const { lon } = l.item.body;
    ray(lon, rIn, rIn - tick, { color: COLOR.value, width: o.tick });
    ray(lon, rAsp, rAsp + tick * 0.8, { color: COLOR.value, width: o.tick });
    if (Math.abs(l.at - l.u) > 1.2) {
      // 눈금에서 기호까지 안쪽으로 천천히 감기는 선: 옆 기호를 가로지르지 않는다.
      const { edge } = place(l, l.at, ring), r0 = rIn - tick, steps = 14, pts = [];
      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        pts.push(at(asc + l.u + (l.at - l.u) * k, r0 + (edge + R * 0.006 - r0) * k));
      }
      p.path(pts, { color: COLOR.leader, width: o.tick * 0.7 });
    }
  }
  for (const l of labels) {
    const { body } = l.item, pos = place(l, l.at, ring), halo = COLOR.skyInner;
    p.glyph(body.key, cx + pos.g.x, cy + pos.g.y, l.size, COLOR.ink, { halo, haloWidth: R * 0.018, bold: o.bold });
    if (!pos.fold) {
      degMin(p, body.lon, cx + pos.t.x, cy + pos.t.y, l.deg, { align: 'center', halo, retro: body.retro });
      continue;
    }
    const v = split(body.lon, 'min'), x = cx + pos.t.x, top = cy + pos.t.y - l.fh / 2;
    p.text(String(v.deg), x, top + l.deg * 0.4, { size: l.deg, align: 'center', base: 'middle', halo });
    const w = p.text(two(v.min), x, top + l.deg * 0.82 + l.min * 0.46, { size: l.min, align: 'center', base: 'middle', halo });
    if (body.retro) p.text('R', x + w / 2 + l.min * 0.05, top + l.deg * 0.82 + l.min * 0.46, { size: l.min * 0.72, weight: 700, color: COLOR.red, halo, base: 'middle' });
  }

  // AC·DC·MC·IC
  if (chart.houses) {
    const { mc } = chart.houses, s = R * o.axisLabel, small = s * 0.84;
    for (const [name, lon] of [['AC', asc], ['DC', asc + 180], ['MC', mc], ['IC', mc + 180]]) {
      ray(lon, R, R * 1.028, { width: o.thin * 1.4 });
      const w1 = p.width(name, s, 700), w2 = degMinWidth(p, lon, small).total;
      let shown = lon;
      if (name === 'MC' || name === 'IC') {
        // 고위도에서 MC 가 AC·DC 바로 옆에 오면 글자가 겹치지 않을 만큼 띄운다.
        for (const other of [asc, asc + 180]) {
          const off = arc(other, lon);
          if (Math.abs(off) < 15) shown = other + (off < 0 ? -15 : 15);
        }
      }
      const a = (180 + shown - asc) * RAD, cos = Math.cos(a), sin = Math.sin(a);
      if (Math.abs(cos) > 0.88) {
        const w = Math.max(w1, w2);
        let x = cx + (R * 1.036 + w / 2) * cos;
        const y = cy - R * 1.036 * sin;
        x = Math.min(Math.max(x, o.left + w / 2), o.right - w / 2);
        p.text(name, x, y, { size: s, weight: 700, align: 'center', base: 'middle', halo: COLOR.skyOuter });
        degMin(p, lon, x, y + s * 1.02, small, { align: 'center' });
      } else {
        const w = w1 + s * 0.14 + w2, r = R * 1.04 + Math.hypot((w / 2) * cos * 0.9, (s / 2) * sin);
        const x = Math.min(Math.max(cx + r * cos - w / 2, o.left), o.right - w), y = cy - r * sin;
        p.text(name, x, y, { size: s, weight: 700, base: 'middle' });
        degMin(p, lon, x + w1 + s * 0.14, y, small);
      }
    }
  }
}

/** 행성 위치표 + 축·하우스 커스프 */
function positions(p, chart, T, x, y, w, o) {
  const { row, size } = o, pad = o.pad;
  const names = chart.bodies.map((b) => T.body[b.key]);
  const nameW = Math.max(...names.map((n) => p.width(n, size)));
  const signW = Math.max(...T.sign.map((s) => p.width(s, size)));
  const d2 = p.width('00', size), q = p.width("'", size), qq = p.width('"', size);
  const g = size * 0.28;
  const xGlyph = x + pad + size * 0.55, xName = x + pad + size * 1.28;
  const xDeg = xName + nameW + size * o.gap + d2, xSign = xDeg + g + signW / 2;
  const xMin = xSign + signW / 2 + g + d2, xSec = xMin + q + d2;
  const h = chart.bodies.length * row;
  p.rect(x, y, w, h, { fill: COLOR.ivory });
  chart.bodies.forEach((b, i) => {
    const cy = y + row * (i + 0.5), s = split(b.lon), v = { size, color: COLOR.value, base: 'middle' };
    p.glyph(b.key, xGlyph, cy, size * 0.98, COLOR.ink, { bold: o.bold });
    p.text(names[i], xName, cy, { size, base: 'middle' });
    p.text(String(s.deg), xDeg, cy, { ...v, align: 'right' });
    p.text(T.sign[s.sign], xSign, cy, { ...v, align: 'center' });
    p.text(String(s.min), xMin, cy, { ...v, align: 'right' });
    p.text("'", xMin, cy, v);
    p.text(String(s.sec), xSec, cy, { ...v, align: 'right' });
    p.text('"', xSec, cy, v);
    if (b.retro) p.text('R', xSec + qq + size * 0.12, cy, { size: size * 0.84, weight: 700, color: COLOR.red, base: 'middle' });
    if (b.house) p.text(o.houseText(b.house), x + w - pad, cy, { size: size * o.houseSize, align: 'right', color: COLOR.ink, base: 'middle' });
    if (o.rules && i) p.line(x, y + row * i, x + w, y + row * i, { color: '#E4E4D6', width: o.thin });
  });
  let bottom = y + h;
  p.rect(x, y, w, h, { stroke: COLOR.cell, width: o.thin });

  if (chart.houses) {
    const c = chart.houses, list = o.cuspOrder.map((k) => [k, k === 'AC' ? c.asc : k === 'MC' ? c.mc : c.cusps[k]]);
    const cols = o.cuspCols, rows = Math.ceil(list.length / cols), cw = w / cols, fs = o.cuspSize, ch = o.cuspRow;
    p.rect(x, bottom, w, rows * ch, { fill: COLOR.ivory });
    const useGlyph = T.lang === 'ko';
    const lw = p.width('00:', fs, 700), dW = p.width('00', fs), sp = fs * 0.24;
    const sW = useGlyph ? fs * 1.02 : Math.max(...T.sign.map((t) => p.width(t, fs)));
    const need = lw + sp + dW + sp + sW + sp + dW + p.width("'", fs);
    list.forEach(([k, lon], i) => {
      const cx = x + (i % cols) * cw + (cw - need) / 2, cy = bottom + ch * (Math.floor(i / cols) + 0.5), s = split(lon, 'min');
      const v = { size: fs, color: COLOR.value, base: 'middle' };
      let xx = cx + lw;
      p.text(typeof k === 'number' ? `${k}:` : k, xx, cy, { size: fs, weight: 700, align: 'right', base: 'middle' });
      xx += sp + dW;
      p.text(String(s.deg), xx, cy, { ...v, align: 'right' });
      xx += sp + sW / 2;
      if (useGlyph) {
        const box = Pen.glyphBox(SIGNS[s.sign], 1);
        p.glyph(SIGNS[s.sign], xx, cy, (fs * 0.96) / Math.max(box.w, box.h), COLOR.value, { bold: o.bold * 1.2 });
      } else p.text(T.sign[s.sign], xx, cy, { ...v, align: 'center' });
      xx += sW / 2 + sp + dW;
      p.text(String(s.min), xx, cy, { ...v, align: 'right' });
      p.text("'", xx, cy, v);
    });
    p.rect(x, bottom, w, rows * ch, { stroke: COLOR.cell, width: o.thin });
    bottom += rows * ch;
  }
  return bottom;
}

/** 원소 × 양태 표 */
function balance(p, chart, T, x, y, o) {
  const { cw, ch, size } = o, head = size * 1.25;
  MODES.forEach((m, j) => p.text(T.mode[m], x + cw * (j + 0.5), y + head * 0.42, { size, align: 'center', base: 'middle' }));
  ELEMENTS.forEach((e, i) => {
    const top = y + head + i * ch;
    p.text(T.element[e], x - size * 0.4, top + ch / 2, { size, align: 'right', base: 'middle' });
    MODES.forEach((m, j) => {
      const left = x + j * cw, keys = chart.matrix[`${e}-${m}`] || [];
      p.rect(left, top, cw, ch, { fill: COLOR.ivory, stroke: COLOR.cell, width: o.thin });
      const fit = (n) => Math.min((ch / n) * 0.64, (cw * 0.95) / Math.max(Math.ceil(keys.length / n), 1) / 1.1);
      const lines = fit(2) > fit(1) ? 2 : 1, per = Math.ceil(keys.length / lines), g = Math.min(fit(lines), o.max);
      keys.forEach((k, n) => {
        const r = Math.floor(n / per), c = n % per, inRow = r === lines - 1 ? keys.length - per * r : per, step = Math.min(g * 1.3, (cw * 0.96) / per);
        p.glyph(k, left + cw / 2 + (c - (inRow - 1) / 2) * step, top + (ch / lines) * (r + 0.5), g, COLOR[e], { bold: o.bold });
      });
    });
  });
  return y + head + 4 * ch;
}

/** 계단식 애스펙트 그리드 */
function grid(p, chart, x, y, o) {
  const { cw, ch } = o, n = chart.bodies.length;
  const byPair = new Map(chart.aspects.map((a) => [`${a.a}|${a.b}`, a]));
  const rows = [...chart.bodies, ...chart.axes];
  rows.forEach((r, i) => {
    const cells = Math.min(i, n), top = y + i * ch;
    for (let j = 0; j < cells; j++) {
      p.rect(x + j * cw, top, cw, ch, { fill: COLOR.ivory, stroke: COLOR.cell, width: o.thin });
      const a = byPair.get(`${chart.bodies[j].key}|${r.key}`);
      if (a) p.aspect(a.key, x + (j + 0.5) * cw, top + ch / 2, o.mark, COLOR[a.tone], o.stroke);
    }
    p.glyph(r.key, x + (cells + 0.5) * cw, top + ch * 0.54, o.glyph, COLOR.ink, { bold: o.bold });
  });
  return y + rows.length * ch;
}

function footer(p, x, y, size, opt) {
  p.text(`Swiss Ephemeris 2.10.03, ${opt.today}`, x, y, { size, align: 'right', color: COLOR.faint });
}

function genderAndName(p, info, x, y, size, max) {
  if (!info.name) return;
  let left = x;
  if (info.gender) {
    p.glyph(info.gender === 'f' ? 'venus' : 'mars', x + size * 0.36, y, size * 0.98, COLOR.ink, { bold: size * 0.03 });
    left += size * 0.98;
  }
  p.text(info.name, left, y, { size, weight: 700, base: 'middle', max: max - (left - x) });
}

/** 가로형: 예시 이미지와 같은 배치(A4 비율) */
function landscape(p, chart, info, opt) {
  const T = terms(opt.lang), n = chart.bodies.length, extra = n - 12;
  const W = 1414, H = 1000 + extra * 30;
  p.rect(0, 0, W, H, { fill: COLOR.paper });
  const R = 424, cx = W - R * 1.118 - 14, cy = H / 2;
  wheel(p, chart, cx, cy, R, {
    sky: 1.118, ringIn: 0.845, aspect: 0.585, hub: 0.122, sign: 0.104, planet: 0.09, degree: 0.068, number: 0.056, numberAt: 0.056, axisLabel: 0.066,
    margin: 0.014, thin: 1.6, axis: 4.2, tick: 2.4, aspectLine: 2.2, bold: 0.7, left: 408, right: W - 6,
  });
  const L = 18, h = headline(info, opt.lang), fs = 23.5;
  let y = 34;
  genderAndName(p, info, L, y, 30, 380);
  y += info.name ? 36 : 0;
  h.left.forEach((s, i) => p.text(s, L, y + i * 29, { size: fs, base: 'middle', max: 218 }));
  h.right.forEach(([k, v], i) => {
    p.text(k, L + 226, y + i * 29, { size: fs, base: 'middle' });
    p.text(v, L + 226 + h.keyWidth * fs, y + i * 29, { size: fs, base: 'middle', max: 250 });
  });
  y += 3 * 29 + 8;
  h.method.forEach((s, i) => p.text(s, L, y + i * 28, { size: fs, color: COLOR.red, base: 'middle', max: 390 }));
  y += h.method.length * 28 + 2;
  const tw = 392;
  const bottom = positions(p, chart, T, L - 6, y, tw, {
    row: 26.5, size: 22.5, pad: 9, gap: 0.55, thin: 1.4, bold: 0.6, houseText: (x) => `${x}H`, houseSize: 0.86,
    cuspOrder: ['AC', 2, 3, 'MC', 11, 12], cuspCols: 3, cuspSize: opt.lang === 'en' ? 18 : 20, cuspRow: 27,
  });
  const rows = n + chart.axes.length, ch = Math.min(24, (H - 12 - (bottom + 34)) / rows), cw = 40;
  const top = H - 10 - rows * ch;
  // 원소 표는 계단 그리드의 여섯째 기호 위까지만 내려온다.
  const bh = Math.min(28.5, (top + 5 * ch - (bottom + 10 + 19 * 1.25)) / 4);
  balance(p, chart, T, L + 232, bottom + 10, { cw: 76, ch: bh, size: Math.min(19, bh * 0.7), max: 20, thin: 1.4, bold: 0.5 });
  grid(p, chart, L - 6, top, { cw, ch, mark: 17, stroke: 1.9, glyph: 17, thin: 1.4, bold: 0.6 });
  footer(p, W - 16, H - 14, 17, opt);
  return { W, H };
}

function portraitHeight(chart, info, lang) {
  const rows = chart.bodies.length + chart.axes.length;
  const methodRows = Math.ceil(headline(info, lang).method.length / 2);
  return 36 + (info.name ? 78 : 0) + (3 + methodRows) * 60 + 24 + 1064 + chart.bodies.length * 78 + (chart.houses ? 2 * 78 : 0) + 52 + rows * 64 + 78;
}

/** 세로형: 휴대폰 화면 폭에 맞춘 배치 */
function portrait(p, chart, info, opt) {
  const T = terms(opt.lang), W = 1080, H = portraitHeight(chart, info, opt.lang), M = 28;
  p.rect(0, 0, W, H, { fill: COLOR.paper });
  const h = headline(info, opt.lang), fs = 45, lh = 60;
  let y = 58;
  if (info.name) { genderAndName(p, info, M, y, 62, W - 2 * M); y += 78; }
  h.left.forEach((s, i) => p.text(s, M, y + i * lh, { size: fs, base: 'middle', max: 500 }));
  h.right.forEach(([k, v], i) => {
    p.text(k, 548, y + i * lh, { size: fs, base: 'middle' });
    p.text(v, 548 + h.keyWidth * fs, y + i * lh, { size: fs, base: 'middle', max: W - M - 548 - h.keyWidth * fs });
  });
  y += 3 * lh;
  h.method.forEach((s, i) => p.text(s, i % 2 ? 548 : M, y + Math.floor(i / 2) * lh, { size: fs, color: COLOR.red, base: 'middle', max: 500 }));
  y += Math.ceil(h.method.length / 2) * lh + 2;

  const R = 452, cy = y + 520;
  wheel(p, chart, W / 2, cy, R, {
    sky: 1.118, ringIn: 0.842, aspect: 0.525, hub: 0.125, sign: 0.114, planet: 0.114, degree: 0.09, number: 0.074, numberAt: 0.07, axisLabel: 0.084,
    margin: 0.014, thin: 2, axis: 6, tick: 3.4, aspectLine: 3.2, bold: 1.6, left: 4, right: W - 4,
  });
  y = cy + 544;
  const bottom = positions(p, chart, T, M - 8, y, W - 2 * M + 16, {
    row: 78, size: 56, pad: 20, gap: 0.5, thin: 2, bold: 1.5, houseText: (x) => (opt.lang === 'en' ? `H${x}` : `${x}하우스`), houseSize: 0.78, rules: true,
    cuspOrder: ['AC', 2, 3, 'MC', 11, 12], cuspCols: 3, cuspSize: opt.lang === 'en' ? 43 : 50, cuspRow: 78,
  });
  y = bottom + 48;
  const cw = (W - 2 * M + 16) / (chart.bodies.length + 1), ch = 64;
  const gridBottom = grid(p, chart, M - 8, y, { cw, ch, mark: 40, stroke: 4, glyph: 44, thin: 2, bold: 1.2 });
  balance(p, chart, T, W - M + 8 - 3 * 146, y - 16, { cw: 146, ch: 78, size: 38, max: 44, thin: 2, bold: 1.2 });
  footer(p, W - M, gridBottom + 48, 27, opt);
  return { W, H };
}

export function sizeOf(chart, info, opt) {
  return opt.layout === 'landscape' ? { W: 1414, H: 1000 + (chart.bodies.length - 12) * 30 } : { W: 1080, H: portraitHeight(chart, info, opt.lang) };
}

/** 고해상도 캔버스에 차트를 그려 돌려준다. */
export function renderChart(chart, info, opt) {
  const { W, H } = sizeOf(chart, info, opt);
  const scale = opt.scale || (opt.layout === 'landscape' ? 2 : 1.5);
  const canvas = opt.canvas || document.createElement('canvas');
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const pen = new Pen(ctx);
  (opt.layout === 'landscape' ? landscape : portrait)(pen, chart, info, opt);
  return canvas;
}

/** 캔버스는 글꼴을 기다려 주지 않으므로 쓸 글자로 미리 불러 둔다. */
export async function loadFonts(text = '') {
  const sample = `${text}0123456789가나다ABC'"°`;
  await Promise.all(['500', '700'].map((w) => document.fonts.load(`${w} 20px "NC Sans"`, sample)));
}

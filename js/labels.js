// 휠 안의 행성 표시(기호+도수)가 서로, 그리고 하우스 선과 겹치지 않도록 자리를 잡는다.
// 좌표 u = 황경 − 상승점(시계 반대 방향, 도). 화면 각도 = 180° + u.

const RAD = Math.PI / 180;

/**
 * 라벨이 u 위치에 놓였을 때 기호(g)와 도수(t) 상자의 중심과 크기.
 * 도수는 한 줄(26³⁹)로 쓰고, 별이 몰린 차트에서만 위아래쪽 라벨을 두 줄(도/분)로 접어 폭을 줄인다.
 */
export function place(label, u, ring) {
  const a = (180 + u) * RAD, cos = Math.cos(a), sin = Math.sin(a);
  const reach = (w, h) => Math.hypot((w / 2) * cos, (h / 2) * sin);
  const fold = label.fold && Math.abs(sin) > 0.6;
  const w = fold ? label.fw : label.tw, h = fold ? label.fh : label.th;
  const g = reach(label.gw, label.gh), t = reach(w, h);
  const rg = ring.outer - ring.pad - g, rt = rg - g - ring.gap - t;
  const gBox = { x: rg * cos, y: -rg * sin, w: label.gw, h: label.gh };
  const tBox = { x: rt * cos, y: -rt * sin, w, h };
  return { g: gBox, t: tBox, boxes: [gBox, tBox], fold, edge: rg + g };
}

const hit = (a, b, m) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + m;
const collide = (p, q, m) => p.boxes.some((a) => q.boxes.some((b) => hit(a, b, m)));

/** 상자가 중심에서 뻗은 선(각도 u)에 닿는지 */
function crosses(box, u, ring, m) {
  const a = (180 + u) * RAD, dx = Math.cos(a), dy = -Math.sin(a);
  let lo = ring.inner * 0.4, hi = ring.outer;
  for (const [d, c, half] of [[dx, box.x, box.w / 2 + m], [dy, box.y, box.h / 2 + m]]) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(c) > half) return false; continue; }
    const t0 = (c - half) / d, t1 = (c + half) / d;
    lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
  }
  return lo < hi;
}

function gapBetween(a, b, mid, ring) {
  for (let d = 2; d < 44; d += 0.5) {
    if (!collide(place(a, mid - d / 2, ring), place(b, mid + d / 2, ring), ring.margin)) return d;
  }
  return 44;
}

/** 벽(하우스 선)에서 떨어져야 하는 각도. lite 면 기호만 지키고 도수는 선 위에 얹는 것을 허용한다. */
function clearance(label, wall, side, ring, lite) {
  for (let d = 0.5; d < 30; d += 0.5) {
    const p = place(label, wall + side * d, ring);
    const ok = lite ? !crosses(p.g, wall, ring, ring.margin * 0.3) : !p.boxes.some((b) => crosses(b, wall, ring, ring.margin * 0.8));
    if (ok) return d;
  }
  return 30;
}

/**
 * @param {{u:number}[]} items  u 오름차순
 * @param {{u:number, hard?:boolean, end?:boolean}[]} walls  하우스 선(hard = AC·MC 축, end = 배열의 양 끝)
 * @param {boolean} lite  도수가 가는 하우스 선에 얹히는 것까지 허용할지
 * @returns {{u:number[]}|{fails:object[]}} 자리가 모자란 칸이 있으면 fails
 */
function solve(items, walls, ring, lite) {
  const n = items.length;
  if (!n) return { u: [] };
  const cells = [];
  for (let i = 0; i < n; i++) {
    let lo = null, hi = null;
    for (const w of walls) {
      if (w.u <= items[i].u) lo = w; else { hi = w; break; }
    }
    const last = cells[cells.length - 1];
    if (last && last.lo === lo && last.hi === hi) last.idx.push(i);
    else cells.push({ lo, hi, idx: [i] });
  }
  const min = new Array(n).fill(-Infinity), max = new Array(n).fill(Infinity);
  const cache = new Map();
  const need = (i, mid) => {
    const key = i * 1000 + Math.round(mid);
    if (!cache.has(key)) cache.set(key, gapBetween(items[i], items[i + 1], Math.round(mid), ring));
    return cache.get(key);
  };
  const fails = [];
  for (const cell of cells) {
    const { lo, hi } = cell, first = cell.idx[0], last = cell.idx[cell.idx.length - 1];
    const span = lo && hi ? hi.u - lo.u : Infinity;
    // 칸 안에 고르게 폈을 때의 위치에서 필요한 간격을 잰다.
    let between = 0;
    for (let k = first; k < last; k++) {
      const mid = lo && hi ? lo.u + (span * (k - first + 1)) / (last - first + 1) : (items[k].u + items[k + 1].u) / 2;
      between += need(k, mid);
    }
    let fits = false;
    for (const soft of lite ? [false, true] : [false]) {
      const cLo = lo ? clearance(items[first], lo.u, 1, ring, soft && !lo.hard) : 0;
      const cHi = hi ? clearance(items[last], hi.u, -1, ring, soft && !hi.hard) : 0;
      if (cLo + between + cHi > span + 0.5) continue;
      if (lo) min[first] = lo.u + cLo;
      if (hi) max[last] = hi.u - cHi;
      fits = true;
      break;
    }
    if (!fits) fails.push(cell);
  }
  if (fails.length) return { fails };
  const u = items.map((it) => it.u);
  for (let pass = 0; pass < 320; pass++) {
    if (pass < 200) for (let i = 0; i < n; i++) u[i] += (items[i].u - u[i]) * 0.12;
    for (let i = 0; i < n - 1; i++) {
      const s = need(i, (u[i] + u[i + 1]) / 2), d = u[i + 1] - u[i];
      if (d < s) { const push = (s - d) / 2; u[i] -= push; u[i + 1] += push; }
    }
    for (let i = 0; i < n; i++) u[i] = Math.min(Math.max(u[i], min[i]), max[i]);
  }
  return { u };
}

/**
 * 자리 잡기 순서
 * 1. 큰 글씨 그대로, 모든 라벨을 자기 하우스 안에
 * 2. 도수가 가는 하우스 선에 살짝 얹히는 것까지 허용하고, 필요하면 조금 줄이거나 두 줄로 접기
 * 3. 그래도 넘치는 하우스만 가는 선을 넘게 하기(AC·MC 축은 끝까지 지킨다)
 */
export function arrange(items, walls, makeLabel, ring) {
  const sorted = [...items].sort((a, b) => a.u - b.u);
  const order = [...walls].sort((a, b) => a.u - b.u);
  const attempt = (scale, fold, w, lite) => {
    const labels = sorted.map((it) => ({ ...makeLabel(it, scale), fold, u: it.u, item: it }));
    const res = solve(labels, w, ring, lite);
    return res.fails ? res : { labels: labels.map((l, i) => ({ ...l, at: res.u[i] })), scale, fold, open: order.length - w.length };
  };
  const first = (list, w, lite) => {
    for (const [scale, fold] of list) {
      const r = attempt(scale, fold, w, lite);
      if (!r.fails) return r;
    }
    return null;
  };
  const strict = first([[1, false], [0.95, false], [0.9, false]], order, false)
    || first([[1, false], [0.95, false], [0.9, false], [0.86, false], [0.95, true], [0.88, true], [0.82, true], [0.76, true]], order, true);
  if (strict) return strict;

  // 가장 작게 해도 넘치는 칸의 선만 연다.
  const reopen = (scale, keepAxes) => {
    let w = order;
    for (let guard = 0; guard < 40; guard++) {
      const r = attempt(scale, true, w, true);
      if (!r.fails) return w;
      const drop = r.fails.flatMap((c) => [c.lo, c.hi]).filter((x) => x && !x.end && (keepAxes ? !x.hard : true));
      if (!drop.length) return null;
      w = w.filter((x) => !drop.includes(x));
    }
    return null;
  };
  for (const [scale, keep] of [[0.76, true], [0.68, true], [0.6, true], [0.76, false], [0.6, false]]) {
    const w = reopen(scale, keep);
    const r = w && first([[0.84, true], [0.8, true], [0.76, true], [0.7, true], [0.64, true], [0.6, true]], w, true);
    if (r) return r;
  }
  return attempt(0.5, true, [], true);
}

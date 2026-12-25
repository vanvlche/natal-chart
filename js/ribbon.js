// 첫 화면의 황도 띠: 차트의 위쪽 절반(12~7하우스)을 곧게 편 모양이다.
// 왼쪽 끝이 상승점(AC), 오른쪽 끝이 하강점(DC). 입력한 시각에 맞춰 띠가 움직인다.

import { Pen, COLOR } from './pen.js';
import { arc, norm } from './chart.js';
import { SIGNS, elementOf } from './terms.js';

const still = window.matchMedia('(prefers-reduced-motion: reduce)');

export class Ribbon {
  constructor(canvas) {
    this.canvas = canvas;
    this.asc = 0;
    this.sky = null;
    this.frame = 0;
    new ResizeObserver(() => this.draw()).observe(canvas);
  }

  /** sky: { asc, mc, bodies, hasTime } */
  show(sky) {
    const from = this.asc, by = arc(from, sky.asc), first = !this.sky;
    this.sky = sky;
    cancelAnimationFrame(this.frame);
    if (still.matches || (Math.abs(by) < 0.6 && !first)) { this.asc = sky.asc; this.draw(); return; }
    const t0 = performance.now(), ms = Math.min(1100, 420 + Math.abs(by) * 5);
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - (1 - k) ** 3;
      this.asc = norm(from + by * e);
      this.draw();
      if (k < 1) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  draw() {
    const { canvas, sky, asc } = this, W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const p = new Pen(ctx), top = 24, bottom = 68;
    const x = (lon) => ((norm(asc - lon + 15) - 15) / 180) * W;

    p.rect(0, top, W, bottom - top, { fill: COLOR.ivory });
    for (let d = 0; d < 360; d += 5) {
      const px = x(d);
      if (px > W + 1) continue;
      if (d % 30 === 0) p.line(px, top, px, bottom, { color: COLOR.ring, width: 1.3 });
      else p.line(px, bottom, px, bottom - (d % 10 === 0 ? 8 : 5), { color: COLOR.ring, width: 1.1 });
    }
    SIGNS.forEach((name, i) => {
      const px = x(i * 30 + 15);
      if (px > W + 40) return;
      const b = Pen.glyphBox(name, 1);
      p.glyph(name, px, (top + bottom) / 2 - 3, 27 / Math.max(b.w, b.h), COLOR[elementOf(i)], { bold: 0.7 });
    });
    p.line(0, top, W, top, { color: COLOR.ring, width: 1.3 });
    p.line(0, bottom, W, bottom, { color: COLOR.ring, width: 1.3 });

    if (!sky) return;
    if (sky.hasTime) {
      const mc = x(sky.mc);
      p.line(mc, top, mc, bottom, { width: 3 });
      p.line(1.5, top, 1.5, bottom, { width: 3 });
      p.line(W - 1.5, top, W - 1.5, bottom, { width: 3 });
      p.text('AC', 6, 18, { size: 16, weight: 700 });
      p.text('MC', Math.min(Math.max(mc, 48), W - 48), 18, { size: 16, weight: 700, align: 'center' });
      p.text('DC', W - 6, 18, { size: 16, weight: 700, align: 'right' });
    }
    // 지평선 위의 행성: 눈금은 정확한 자리, 기호는 겹치지 않게
    const up = sky.bodies.map((b) => ({ key: b.key, x: ((norm(asc - b.lon)) / 180) * W })).filter((b) => b.x <= W).sort((a, b) => a.x - b.x);
    const gap = 25, pos = up.map((b) => Math.min(Math.max(b.x, 14), W - 14));
    for (let k = 0; k < 60; k++) {
      for (let i = 1; i < pos.length; i++) {
        const need = gap - (pos[i] - pos[i - 1]);
        if (need > 0) { pos[i - 1] -= need / 2; pos[i] += need / 2; }
      }
      for (let i = 0; i < pos.length; i++) pos[i] = Math.min(Math.max(pos[i], 14 + i * gap), W - 14 - (pos.length - 1 - i) * gap);
    }
    up.forEach((b, i) => {
      p.path([[b.x, bottom], [b.x, bottom + 6], [pos[i], bottom + 13]], { color: COLOR.value, width: 1.4 });
      p.glyph(b.key, pos[i], bottom + 25, 21, COLOR.ink, { bold: 0.5 });
    });
  }
}

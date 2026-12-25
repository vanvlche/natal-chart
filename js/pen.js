// 캔버스 위에 글자·기호·선을 그리는 작은 도구

import { GLYPHS } from './glyph-paths.js';

export const FONT = '"NC Sans", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

export const COLOR = {
  ink: '#11161C', paper: '#FFFFFF', ivory: '#FFFFF0', skyOuter: '#D6FBFD', skyInner: '#F0FFFF',
  ring: '#6B6F6B', cell: '#BDBDB0', value: '#1C40DC', leader: '#8EA3F0', red: '#DC1A14', faint: '#5C666E',
  fire: '#DC1A14', earth: '#07842A', air: '#DB6100', water: '#1C40DC',
  hard: '#E0211A', soft: '#1F48E6', inconjunct: '#0A9430', minor: '#2A2F34',
};

const paths = new Map();
function pathOf(name) {
  if (!paths.has(name)) paths.set(name, new Path2D(GLYPHS[name].d));
  return paths.get(name);
}

export class Pen {
  constructor(ctx) { this.c = ctx; }

  font(size, weight = 500) { this.c.font = `${weight} ${size}px ${FONT}`; }

  width(s, size, weight) { this.font(size, weight); return this.c.measureText(s).width; }

  /** base: 'middle' 은 숫자·대문자 높이의 가운데(글꼴 메트릭과 무관) */
  text(s, x, y, { size = 30, weight = 500, color = COLOR.ink, align = 'left', halo, haloWidth = 7, base = 'alphabetic', max } = {}) {
    const c = this.c;
    if (max) { while (size > 8 && this.width(s, size, weight) > max) size -= 1; }
    this.font(size, weight);
    c.textAlign = align;
    c.textBaseline = 'alphabetic';
    const yy = base === 'middle' ? y + size * 0.355 : y;
    if (halo) {
      c.lineJoin = 'round'; c.strokeStyle = halo; c.lineWidth = haloWidth;
      c.strokeText(s, x, yy);
    }
    c.fillStyle = color;
    c.fillText(s, x, yy);
    return c.measureText(s).width;
  }

  /** 기호의 실제 폭·높이. size 는 태양 기호의 지름에 해당한다. */
  static glyphBox(name, size) {
    if (name === 'fortune') return { w: size * 0.92, h: size * 0.92 };
    if (name === 'vertex') return { w: size * 0.98, h: size * 0.66 };
    if (name === 'asc' || name === 'mc') return { w: size * 1.1, h: size * 0.66 };
    const g = GLYPHS[name];
    return { w: (g.w / 720) * size, h: (g.h / 720) * size };
  }

  glyph(name, x, y, size, color = COLOR.ink, { halo, haloWidth = 8, bold = 0 } = {}) {
    const c = this.c;
    if (name === 'asc' || name === 'mc' || name === 'vertex') {
      const label = { asc: 'AC', mc: 'MC', vertex: 'Vx' }[name];
      this.text(label, x, y, { size: size * 0.82, weight: 700, color, align: 'center', base: 'middle', halo, haloWidth });
      return;
    }
    if (name === 'fortune') {
      const r = size * 0.43, d = r * Math.SQRT1_2;
      const draw = (w, col) => { this.circle(x, y, r, { stroke: col, width: w }); this.line(x - d, y - d, x + d, y + d, { color: col, width: w }); this.line(x - d, y + d, x + d, y - d, { color: col, width: w }); };
      if (halo) draw(size * 0.08 + haloWidth, halo);
      draw(size * 0.08, color);
      return;
    }
    const k = size / 720;
    c.save();
    c.translate(x, y); c.scale(k, k);
    const p = pathOf(name);
    c.lineJoin = 'round';
    if (halo) { c.strokeStyle = halo; c.lineWidth = haloWidth / k; c.stroke(p); }
    c.fillStyle = color; c.fill(p);
    if (bold) { c.strokeStyle = color; c.lineWidth = bold / k; c.stroke(p); }
    c.restore();
  }

  line(x0, y0, x1, y1, { color = COLOR.ink, width = 2, dash, cap = 'butt' } = {}) {
    const c = this.c;
    c.save();
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = cap;
    if (dash) c.setLineDash(dash);
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.restore();
  }

  path(points, { color = COLOR.ink, width = 2 } = {}) {
    const c = this.c;
    c.save();
    c.strokeStyle = color; c.lineWidth = width; c.lineJoin = 'round';
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
    c.restore();
  }

  circle(x, y, r, { fill, stroke, width = 2 } = {}) {
    const c = this.c;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }

  rect(x, y, w, h, { fill, stroke, width = 2 } = {}) {
    const c = this.c;
    if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.strokeRect(x, y, w, h); }
  }

  /** 애스펙트 기호. s 는 기호가 차지하는 한 변의 크기 */
  aspect(key, x, y, s, color, width) {
    const c = this.c, h = s / 2;
    if (key === 'quintile' || key === 'biquintile') {
      this.text(key === 'quintile' ? 'Q' : 'bQ', x, y, { size: s * 0.86, weight: 500, color, align: 'center', base: 'middle' });
      return;
    }
    const X = (v) => x + v * h, Y = (v) => y + v * h;
    const seg = (...pts) => { c.moveTo(X(pts[0]), Y(pts[1])); for (let i = 2; i < pts.length; i += 2) c.lineTo(X(pts[i]), Y(pts[i + 1])); };
    const ring = (cx, cy, r) => { c.moveTo(X(cx) + r * h, Y(cy)); c.arc(X(cx), Y(cy), r * h, 0, Math.PI * 2); };
    c.save();
    c.strokeStyle = color; c.lineWidth = width; c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath();
    switch (key) {
      case 'conjunction': ring(-0.22, 0.26, 0.42); seg(0.08, -0.04, 0.72, -0.7); break;
      case 'opposition': ring(-0.48, 0.48, 0.3); ring(0.48, -0.48, 0.3); seg(-0.27, 0.27, 0.27, -0.27); break;
      case 'square': seg(-0.6, -0.6, 0.6, -0.6, 0.6, 0.6, -0.6, 0.6); c.closePath(); break;
      case 'trine': seg(0, -0.7, 0.76, 0.6, -0.76, 0.6); c.closePath(); break;
      case 'sextile': seg(-0.74, 0, 0.74, 0); seg(-0.37, -0.64, 0.37, 0.64); seg(-0.37, 0.64, 0.37, -0.64); break;
      case 'quincunx': seg(-0.72, -0.42, 0.72, -0.42); seg(-0.6, 0.5, 0, -0.42, 0.6, 0.5); break;
      case 'semisextile': seg(-0.72, 0.42, 0.72, 0.42); seg(-0.6, -0.5, 0, 0.42, 0.6, -0.5); break;
      case 'semisquare': seg(0.5, -0.58, -0.6, 0.5, 0.66, 0.5); break;
      case 'sesquiquadrate': seg(-0.52, -0.74, 0.52, -0.74, 0.52, 0.24, -0.52, 0.24); c.closePath(); seg(0, 0.24, 0, 0.76, 0.56, 0.76); break;
      default: break;
    }
    c.stroke();
    c.restore();
  }
}

#!/usr/bin/env python3
"""점성학 기호를 Noto Sans Symbols(OFL)의 외곽선에서 뽑아 js/glyphs.js 로 저장한다.

사용법: build_glyphs.py <NotoSansSymbols[wght].ttf> <굵기> <출력 js>
"""
import sys

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

NAMES = {
    'moon': '☽', 'mercury': '☿', 'venus': '♀', 'mars': '♂', 'jupiter': '♃', 'saturn': '♄',
    'uranus': '♅', 'neptune': '♆', 'pluto': '♇', 'node': '☊', 'chiron': '⚷', 'lilith': '⚸',
    'aries': '♈', 'taurus': '♉', 'gemini': '♊', 'cancer': '♋', 'leo': '♌', 'virgo': '♍',
    'libra': '♎', 'scorpio': '♏', 'sagittarius': '♐', 'capricorn': '♑', 'aquarius': '♒', 'pisces': '♓',
}

src, wght, dest = sys.argv[1], float(sys.argv[2]), sys.argv[3]
font = instancer.instantiateVariableFont(TTFont(src), {'wght': wght})
gs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font['head'].unitsPerEm
k = 1000 / upm
lines = []
# 태양은 이 글꼴에 없어 원과 점으로 직접 그린다(획 굵기는 다른 기호와 맞춤).
def ring(r, inner):
    return (f'M{-r} 0A{r} {r} 0 1 1 {r} 0A{r} {r} 0 1 1 {-r} 0Z'
            + (f'M{-inner} 0A{inner} {inner} 0 1 0 {inner} 0A{inner} {inner} 0 1 0 {-inner} 0Z' if inner else ''))
STEM = round(58 * wght / 400)
lines.append(f"  sun: {{ w: 720, h: 720, d: '{ring(360, 360 - STEM)}{ring(66, 0)}' }},")
for name, ch in NAMES.items():
    g = gs[cmap[ord(ch)]]
    b = BoundsPen(gs); g.draw(b)
    x0, y0, x1, y1 = b.bounds
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    pen = SVGPathPen(gs, ntos=lambda v: str(round(v)))
    g.draw(TransformPen(pen, (k, 0, 0, -k, -cx * k, cy * k)))  # 중심을 원점으로, y축은 아래로
    lines.append(f"  {name}: {{ w: {round((x1 - x0) * k)}, h: {round((y1 - y0) * k)}, d: '{pen.getCommands()}' }},")
    print(name, round((x1 - x0) * k), round((y1 - y0) * k))
head = """// 자동 생성: tools/build_glyphs.py — Noto Sans Symbols (SIL OFL 1.1) 외곽선
// 좌표는 1000 단위, 기호의 중심이 원점이다.
export const GLYPHS = {
"""
open(dest, 'w').write(head + '\n'.join(lines) + '\n};\n')

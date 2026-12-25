#!/usr/bin/env python3
"""화면·차트용 글꼴을 가볍게 만든다.

- NC Sans  : Pretendard(OFL)에서 한글 2,350자 + 도시 이름에 쓰인 글자 + 라틴 문자만 남기고,
             숫자를 고정폭(tnum)으로 바꾼 파생 글꼴. OFL 의 예약 글꼴 이름 규칙에 따라 이름을 바꾼다.
- NC Batang: 고운바탕 Bold(OFL)에서 제목에 쓰는 글자만 남긴 파생 글꼴.

사용법: build_fonts.py <Pretendard-Medium.ttf> <Pretendard-Bold.ttf> <GowunBatang-Bold.ttf> <places 폴더> <출력 폴더>
"""
import glob
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

TITLE = '출생차트태어난순간의하늘지금서울입력한시각최근에본설정텍스트이미지행성하우스애스펙트원소양태 '


def hangul_2350():
    return {bytes([a, b]).decode('euc-kr') for a in range(0xB0, 0xC9) for b in range(0xA1, 0xFF)}


def place_chars(folder):
    out = set()
    for f in glob.glob(f'{folder}/places-*'):
        out |= {c for c in open(f, encoding='utf-8').read() if ord(c) >= 0x20}
    return out


def latin():
    r = set(map(chr, range(0x20, 0x7F))) | set(map(chr, range(0xA0, 0x180)))
    return r | set('‐–—‘’“”…′″·•×−±°→←↑↓‹›✓①②③½') | set(map(chr, range(0x3131, 0x3164)))


def rename(font, family, style):
    for rec in list(font['name'].names):
        if rec.nameID in (1, 3, 4, 6, 16, 17, 18, 21, 22, 25):
            font['name'].removeNames(nameID=rec.nameID)
    full = f'{family} {style}'
    for nid, s in ((1, full), (2, 'Regular'), (3, full), (4, full), (6, full.replace(' ', '')), (16, family), (17, style)):
        font['name'].setName(s, nid, 3, 1, 0x409)


def bake_tabular(font):
    """tnum 치환을 기본값으로 굳혀 캔버스에서도 숫자 폭이 일정하게 한다."""
    gsub, table = font['GSUB'].table, {}
    for r in gsub.FeatureList.FeatureRecord:
        if r.FeatureTag == 'tnum':
            for i in r.Feature.LookupListIndex:
                for st in gsub.LookupList.Lookup[i].SubTable:
                    table.update(getattr(st, 'ExtSubTable', st).mapping)
    for cmap in font['cmap'].tables:
        for ch in '0123456789':
            if ord(ch) in cmap.cmap:
                cmap.cmap[ord(ch)] = table.get(cmap.cmap[ord(ch)], cmap.cmap[ord(ch)])


def make(src, chars, dest, family, style, tabular):
    font = TTFont(src)
    if tabular:
        bake_tabular(font)
    opt = subset.Options()
    opt.layout_features = ['kern', 'ccmp', 'locl', 'mark', 'mkmk']
    opt.hinting = False
    opt.name_IDs = ['*']
    opt.notdef_outline = True
    s = subset.Subsetter(opt)
    s.populate(text=''.join(sorted(chars)))
    s.subset(font)
    rename(font, family, style)
    font.flavor = 'woff2'
    font.save(dest)
    print(os.path.basename(dest), os.path.getsize(dest) // 1024, 'KB', len(font.getGlyphOrder()), 'glyphs')


if __name__ == '__main__':
    medium, bold, batang, places, out = sys.argv[1:6]
    chars = hangul_2350() | place_chars(places) | latin()
    make(medium, chars, f'{out}/nc-sans-500.woff2', 'NC Sans', 'Medium', True)
    make(bold, chars, f'{out}/nc-sans-700.woff2', 'NC Sans', 'Bold', True)
    make(batang, set(TITLE), f'{out}/nc-batang-700.woff2', 'NC Batang', 'Bold', False)

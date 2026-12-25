#!/usr/bin/env python3
"""IANA tz 데이터(zic 컴파일 결과)를 앱에서 쓰는 작은 JSON으로 변환한다.

사용법: build_tz.py <zic 출력 폴더> <zones.txt> <tz 버전> <출력 JSON>

zic 은 `PACKRATDATA=backzone PACKRATLIST=zone.tab` 으로 만들어야 1970년 이전
기록이 도시별로 보존된다(예: 스톡홀름과 베를린을 따로 취급).

출력 형식  zones[이름] = "오프셋들|순번들|간격들"
  오프셋  : 초 단위 36진수, 접미사 D=서머타임, L=지방평균시
  순번    : 전환 이후 적용되는 오프셋의 번호(36진수 한 글자)
  간격    : 앞 전환과의 시간차. 분 단위 36진수, 초가 남으면 '분.초'
"""
import json
import struct
import sys

LO = -5364662400  # 1800-01-01


def read_tzif(path):
    data = open(path, 'rb').read()

    def header(off):
        assert data[off:off + 4] == b'TZif'
        return struct.unpack('>6l', data[off + 20:off + 44])

    # v1 블록을 건너뛰고 64비트(v2) 블록을 읽는다.
    ut, std, leap, ntime, ntype, nchar = header(0)
    off = 44 + ntime * 5 + ntype * 6 + nchar + leap * 8 + std + ut
    ut, std, leap, ntime, ntype, nchar = header(off)
    p = off + 44
    times = struct.unpack(f'>{ntime}q', data[p:p + 8 * ntime]); p += 8 * ntime
    idx = data[p:p + ntime]; p += ntime
    types = [struct.unpack('>lbb', data[p + 6 * i:p + 6 * i + 6]) for i in range(ntype)]
    p += 6 * ntype
    abbr = data[p:p + nchar]
    name = lambda i: abbr[i:abbr.index(b'\0', i)].decode()
    return times, idx, [(o, bool(d), name(a)) for o, d, a in types]


def b36(n):
    if n == 0:
        return '0'
    s, neg = '', n < 0
    n = abs(n)
    while n:
        n, r = divmod(n, 36)
        s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
    return '-' + s if neg else s


def pack(path):
    times, idx, types = read_tzif(path)
    kinds, order = [], []

    def kind(t):
        off, dst, ab = t
        k = b36(off) + ('L' if ab == 'LMT' else 'D' if dst else '')
        if k not in kinds:
            kinds.append(k)
        return kinds.index(k)

    order.append(kind(types[0]))
    out, prev = [], None
    for t, i in zip(times, idx):
        k = kind(types[i])
        if t <= LO:
            order[0] = k
            continue
        if k == order[-1]:
            continue
        order.append(k)
        out.append(t)
    deltas, prev = [], 0
    for t in out:
        m, s = divmod(t - prev, 60)
        deltas.append(b36(m) + ('.' + b36(s) if s else ''))
        prev = t
    assert len(kinds) <= 36, path
    return '|'.join([' '.join(kinds), ''.join(b36(k) for k in order), ' '.join(deltas)])


if __name__ == '__main__':
    root, zones, version, dest = sys.argv[1:5]
    names = [z.strip() for z in open(zones) if z.strip()]
    res = {n: pack(f'{root}/{n}') for n in names}
    json.dump({'version': version, 'zones': res}, open(dest, 'w'), separators=(',', ':'))
    print(len(res), 'zones', len(json.dumps(res)), 'bytes')

"""국어의 로마자 표기법(2000)에 따른 지명 표기. 자음 동화까지 처리한다."""

L = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h']
V = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i']
# 받침 대표음
T = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't']
# 모음 앞에서 이어지는 받침
LINK = {1: 'g', 2: 'kk', 4: 'n', 7: 'd', 8: 'r', 16: 'm', 17: 'b', 19: 's', 20: 'ss', 21: 'ng', 22: 'j', 23: 'ch', 24: 'k', 25: 't', 26: 'p', 27: ''}


def romanize(word):
    syl = [divmod(ord(c) - 0xAC00, 588) for c in word]
    syl = [(l, r // 28, r % 28) for l, r in syl]
    out = ''
    for i, (l, v, t) in enumerate(syl):
        prev = syl[i - 1] if i else None
        ini = L[l]
        if prev and prev[2]:
            p, pr = prev[2], T[prev[2]]
            if l == 11:                      # ㅇ: 연음
                ini = ''
            elif l == 5:                     # ㄹ
                ini = 'l' if pr in ('l', 'n') else 'n'
            elif l == 2 and pr == 'l':       # ㄹㄴ → ll
                ini = 'l'
        out += ini + V[v]
        if t:
            nxt = syl[i + 1][0] if i + 1 < len(syl) else None
            fin = T[t]
            if nxt == 11:
                fin = LINK.get(t, fin)
            elif nxt in (2, 6):              # 비음화
                fin = {'k': 'ng', 't': 'n', 'p': 'm'}.get(fin, fin)
            elif nxt == 5:
                fin = {'k': 'ng', 't': 'n', 'p': 'm', 'n': 'l'}.get(fin, fin)
            out += fin
    return out[:1].upper() + out[1:]


if __name__ == '__main__':
    for w, r in [('서울', 'Seoul'), ('부산', 'Busan'), ('강릉', 'Gangneung'), ('정읍', 'Jeongeup'), ('원주', 'Wonju'), ('전주', 'Jeonju'), ('문경', 'Mungyeong'), ('백령도', 'Baengnyeongdo'),
                 ('신안', 'Sinan'), ('옥천', 'Okcheon'), ('속초', 'Sokcho'), ('목포', 'Mokpo'), ('영암', 'Yeongam'), ('음성', 'Eumseong'), ('독립문', 'Dongnimmun'), ('울릉', 'Ulleung'), ('거창', 'Geochang'), ('합천', 'Hapcheon'), ('왕십리', 'Wangsimni'), ('신라', 'Silla')]:
        print(w, romanize(w), 'OK' if romanize(w) == r else f'!! {r}')

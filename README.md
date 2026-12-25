# 출생차트

생년월일과 태어난 시각, 장소를 넣으면 출생차트 이미지(PNG)와 복사용 텍스트가 나오는 모바일 웹앱입니다.

**https://vanvlche.github.io/natal-chart/**

서버 없이 브라우저 안에서 모두 계산합니다. 입력한 이름과 생일은 쓰는 사람의 기기에만 저장됩니다. 한 번 열어 본 뒤에는 인터넷 없이도 쓸 수 있습니다.

## 계산 기준

| 항목 | 기준 |
| --- | --- |
| 천체 위치 | Swiss Ephemeris 2.10.03 (1801~2399년), 회귀황도 |
| 표시하는 점 | 태양~명왕성, 북교점(트루/민), 카이런. 릴리스·포르투나·버텍스는 설정에서 추가 |
| 하우스 | 플라시더스(기본), 코흐, 홀사인, 이퀄, 레지오몬타누스, 캄파누스, 포르피리, 알카비티우스, 토포센트릭 |
| 오브 | 합·오포지션·스퀘어·트라인 10°, 섹스타일 6°, 퀸컹스·세미섹스타일·세미스퀘어·세스퀴쿼드레이트 3°, 퀸타일·바이퀸타일 2°. 노드 같은 수학적 점과의 각은 절반. 설정에서 30~150%로 조절 |
| 시간대 | IANA tz 2026f. 도시별 1970년 이전 기록까지 포함 |
| 음력 | 한국천문연구원 기준 표(2050년까지) |

한국 출생은 다음을 자동으로 반영합니다.

- 1954년 3월 21일~1961년 8월 9일의 표준시 UTC+8:30
- 1948~1951년, 1955~1960년, 1987~1988년의 서머타임
- 1908년 4월 이전의 지방평균시

시계를 되돌려 같은 시각이 두 번 있던 때에는 어느 쪽인지 묻습니다. 시간대는 직접 지정할 수도 있습니다.

## 파일

```
index.html            화면
css/style.css
js/app.js             입력·결과 화면의 동작
js/chart.js           행성, 하우스, 애스펙트 계산
js/ephemeris.js       Swiss Ephemeris(WebAssembly) 연결
js/timezone.js        현지 시각 → UT
js/lunar.js           음력 ↔ 양력
js/places.js          출생지 찾기
js/draw.js            차트 이미지 (labels.js 는 휠 안의 글자 배치, pen.js 는 그리기 도구)
js/report.js          복사용 텍스트
js/ribbon.js          첫 화면의 황도 띠
sw.js                 오프라인 저장
data/ fonts/ icons/ vendor/
tools/                data 와 fonts 를 만드는 스크립트
tests/run.mjs         계산 검증
```

빌드 과정은 없습니다. 파일을 고쳐 올리면 그대로 반영됩니다. `vendor`, `fonts`, `data` 안의 파일을 바꿀 때는 `sw.js` 의 `VERSION` 을 함께 올려야 이미 쓰던 기기에도 전달됩니다.

내 컴퓨터에서 열기:

```
python3 -m http.server 8000
```

계산 검증(Node 18 이상):

```
node tests/run.mjs
```

## 라이선스

이 저장소의 코드는 [AGPL-3.0-or-later](LICENSE)를 따릅니다. Swiss Ephemeris가 AGPL이므로, 이 앱을 고쳐 서비스할 때에도 소스를 공개해야 합니다. 소스를 공개하지 않고 쓰려면 Astrodienst의 [상용 라이선스](https://www.astro.com/swisseph/)가 필요합니다.

함께 쓴 자료와 글꼴의 출처는 [NOTICE.md](NOTICE.md)에 있습니다. 이 앱은 Astrodienst와 관련이 없습니다.

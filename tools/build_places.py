#!/usr/bin/env python3
"""출생지 데이터(국내/해외)를 만든다.

국내: kr_places.py 의 시·군 소재지 좌표 + 통계청 2018 시군구 경계에서 구한 자치구 중심점
해외: GeoNames(인구 15,000 이상, CC BY 4.0) — geonamescache 패키지 사용

사용법: build_places.py <2018 시군구 geojson> <countries_ko.json> <출력 폴더>
"""
import json
import re
import sys

import geonamescache

from kr_places import rows
from romanize import romanize

HANGUL = re.compile('[가-힣]')

# 표준 표기 또는 가장 널리 쓰는 이름. GeoNames 한글 이름이 없거나 여러 개일 때 우선한다.
KO = """
Shanghai/CN 상하이 상해;Beijing/CN 베이징 북경;Shenzhen/CN 선전 심천;Tianjin/CN 톈진 천진;Guangzhou/CN 광저우 광주 광동
Nanjing/CN 난징 남경;Hangzhou/CN 항저우 항주;Shenyang/CN 선양 심양 봉천;Dalian/CN 다롄 대련;Changchun/CN 창춘 장춘 신경
Harbin/CN 하얼빈;Qingdao/CN 칭다오 청도;Yantai/CN 옌타이 연태;Weihai/CN 웨이하이 위해;Yanji/CN 옌지 연길 용정;Tonghua/CN 퉁화 통화
Jilin/CN 지린 길림;Mudanjiang/CN 무단장 목단강;Dandong/CN 단둥 단동;Tumen/CN 투먼 도문;Longjing/CN 룽징 용정;Hunchun/CN 훈춘
Suzhou/CN 쑤저우 소주;Wuxi/CN 우시 무석;Xi’an/CN 시안 서안;Chongqing/CN 충칭 중경;Chengdu/CN 청두 성도;Wuhan/CN 우한 무한
Changsha/CN 창사 장사;Kunming/CN 쿤밍 곤명;Xiamen/CN 샤먼 하문;Jinan/CN 지난 제남;Guilin/CN 구이린 계림;Lhasa/CN 라싸;Ürümqi/CN 우루무치
Shaoxing/CN 사오싱 소흥;Zhengzhou/CN 정저우 정주;Luoyang/CN 뤄양 낙양;Ningbo/CN 닝보 영파;Yangzhou/CN 양저우 양주;Kaifeng/CN 카이펑 개봉
Hong Kong/HK 홍콩;Macau/MO 마카오;Taipei/TW 타이베이 대만;Kaohsiung/TW 가오슝;Taichung/TW 타이중;Tainan/TW 타이난
Tokyo/JP 도쿄 동경;Osaka/JP 오사카 대판;Kyoto/JP 교토;Nagoya/JP 나고야;Yokohama/JP 요코하마;Kobe/JP 고베;Fukuoka/JP 후쿠오카 하카타
Kitakyushu/JP 기타큐슈 고쿠라;Sapporo/JP 삿포로;Sendai/JP 센다이;Hiroshima/JP 히로시마;Nagasaki/JP 나가사키;Kumamoto/JP 구마모토
Kagoshima/JP 가고시마;Shimonoseki/JP 시모노세키 하관;Okinawa/JP 오키나와;Naha/JP 나하 오키나와;Saitama/JP 사이타마;Chiba/JP 지바
Kawasaki/JP 가와사키;Niigata/JP 니가타;Kanazawa/JP 가나자와;Okayama/JP 오카야마;Nara-shi/JP 나라;Wakayama/JP 와카야마;Hakodate/JP 하코다테
Yamaguchi/JP 야마구치;Matsuyama/JP 마쓰야마;Takamatsu/JP 다카마쓰;Shizuoka/JP 시즈오카;Hamamatsu/JP 하마마쓰;Nagano/JP 나가노;Sakai/JP 사카이
Ōita/JP 오이타;Beppu/JP 벳푸;Miyazaki/JP 미야자키;Saga/JP 사가;Aomori/JP 아오모리;Akita/JP 아키타;Fukushima/JP 후쿠시마;Tottori-shi/JP 돗토리;Matsue/JP 마쓰에
Istanbul/TR 이스탄불;Ankara/TR 앙카라;İzmir/TR 이즈미르;Lagos/NG 라고스;Ho Chi Minh City/VN 호찌민 호치민 사이공;Hanoi/VN 하노이;Haiphong/VN 하이퐁
Da Nang/VN 다낭;Nha Trang/VN 냐짱 나트랑;Huế/VN 후에;Cần Thơ/VN 껀터;Siem Reap/KH 시엠레아프 씨엠립;Phnom Penh/KH 프놈펜;Vientiane/LA 비엔티안
Bangkok/TH 방콕;Chiang Mai/TH 치앙마이;Phuket/TH 푸껫 푸켓;Pattaya/TH 파타야;Singapore/SG 싱가포르;Kuala Lumpur/MY 쿠알라룸푸르;Kota Kinabalu/MY 코타키나발루;George Town/MY 조지타운 페낭
Jakarta/ID 자카르타;Surabaya/ID 수라바야;Bandung/ID 반둥;Denpasar/ID 덴파사르 발리;Manila/PH 마닐라;Quezon City/PH 케손시티;Cebu City/PH 세부;Davao/PH 다바오;Baguio/PH 바기오;Angeles City/PH 앙헬레스
Yangon/MM 양곤 랭군;Nay Pyi Taw/MM 네피도;Ulan Bator/MN 울란바토르 몽골;New Delhi/IN 뉴델리;Delhi/IN 델리;Mumbai/IN 뭄바이 봄베이;Bengaluru/IN 벵갈루루 방갈로르;Chennai/IN 첸나이 마드라스
Kolkata/IN 콜카타 캘커타;Hyderabad/IN 하이데라바드;Chandigarh/IN 찬디가르;Varanasi/IN 바라나시;Kathmandu/NP 카트만두;Dhaka/BD 다카;Colombo/LK 콜롬보;Karachi/PK 카라치;Lahore/PK 라호르;Islamabad/PK 이슬라마바드
Tashkent/UZ 타슈켄트;Samarkand/UZ 사마르칸트;Almaty/KZ 알마티;Astana/KZ 아스타나 누르술탄;Bishkek/KG 비슈케크;Ashgabat/TM 아시가바트;Dushanbe/TJ 두샨베
Dubai/AE 두바이;Abu Dhabi/AE 아부다비;Jeddah/SA 제다;Riyadh/SA 리야드;Doha/QA 도하;Kuwait City/KW 쿠웨이트시티;Tehran/IR 테헤란;Baghdad/IQ 바그다드;Jerusalem/IL 예루살렘;Tel Aviv/IL 텔아비브;Beirut/LB 베이루트
Moscow/RU 모스크바;Saint Petersburg/RU 상트페테르부르크 레닌그라드;Vladivostok/RU 블라디보스토크;Khabarovsk/RU 하바롭스크;Yuzhno-Sakhalinsk/RU 유즈노사할린스크 사할린;Petropavlovsk-Kamchatsky/RU 페트로파블롭스크캄차츠키
Kyiv/UA 키이우 키예프;Kharkiv/UA 하르키우;Lviv/UA 리비우;Warsaw/PL 바르샤바;Kraków/PL 크라쿠프;Prague/CZ 프라하;Budapest/HU 부다페스트;Bucharest/RO 부쿠레슈티;Sofia/BG 소피아;Athens/GR 아테네;Belgrade/RS 베오그라드
London/GB 런던;Manchester/GB 맨체스터;Birmingham/GB 버밍엄;Liverpool/GB 리버풀;Edinburgh/GB 에든버러;Glasgow/GB 글래스고;Belfast/GB 벨파스트;Oxford/GB 옥스퍼드;Cambridge/GB 케임브리지;Dublin/IE 더블린
Paris/FR 파리;Lyon/FR 리옹;Marseille/FR 마르세유;Nice/FR 니스;Strasbourg/FR 스트라스부르;Toulouse/FR 툴루즈;Bordeaux/FR 보르도;Brussels/BE 브뤼셀;Antwerp/BE 안트베르펜 앤트워프;Amsterdam/NL 암스테르담;Rotterdam/NL 로테르담;The Hague/NL 헤이그
Berlin/DE 베를린;Hamburg/DE 함부르크;Munich/DE 뮌헨;Frankfurt am Main/DE 프랑크푸르트;Köln/DE 쾰른;Düsseldorf/DE 뒤셀도르프;Bochum/DE 보훔;Essen/DE 에센;Duisburg/DE 뒤스부르크;Dortmund/DE 도르트문트;Bonn/DE 본;Stuttgart/DE 슈투트가르트;Leipzig/DE 라이프치히;Dresden/DE 드레스덴;Heidelberg/DE 하이델베르크;Aachen/DE 아헨;Göttingen/DE 괴팅겐;Hannover/DE 하노버;Bremen/DE 브레멘
Vienna/AT 빈 비엔나;Salzburg/AT 잘츠부르크;Zürich/CH 취리히;Geneva/CH 제네바;Bern/CH 베른;Basel/CH 바젤;Lausanne/CH 로잔
Rome/IT 로마;Milan/IT 밀라노;Florence/IT 피렌체 플로렌스;Venice/IT 베네치아 베니스;Turin/IT 토리노;Naples/IT 나폴리;Bologna/IT 볼로냐;Madrid/ES 마드리드;Barcelona/ES 바르셀로나;Sevilla/ES 세비야;Granada/ES 그라나다;Lisbon/PT 리스본;Porto/PT 포르투
Stockholm/SE 스톡홀름;Oslo/NO 오슬로;Copenhagen/DK 코펜하겐;Helsinki/FI 헬싱키;Reykjavík/IS 레이캬비크;Ulm/DE 울름
Cairo/EG 카이로;Alexandria/EG 알렉산드리아;Casablanca/MA 카사블랑카;Marrakesh/MA 마라케시;Tunis/TN 튀니스;Nairobi/KE 나이로비;Addis Ababa/ET 아디스아바바;Accra/GH 아크라;Johannesburg/ZA 요하네스버그;Cape Town/ZA 케이프타운;Maputo/MZ 마푸투
New York City/US 뉴욕 맨해튼;Queens/US 퀸스 뉴욕 플러싱;Brooklyn/US 브루클린 뉴욕;The Bronx/US 브롱크스 뉴욕;Los Angeles/US 로스앤젤레스 엘에이 LA;Chicago/US 시카고;Houston/US 휴스턴;Phoenix/US 피닉스;Philadelphia/US 필라델피아;San Antonio/US 샌안토니오
San Diego/US 샌디에이고 샌디에고;Dallas/US 댈러스 달라스;San Jose/US 새너제이 산호세;Austin/US 오스틴;San Francisco/US 샌프란시스코;Seattle/US 시애틀;Denver/US 덴버;Washington/US 워싱턴 D.C.;Boston/US 보스턴;Detroit/US 디트로이트;Portland/US 포틀랜드
Las Vegas/US 라스베이거스 라스베가스;Atlanta/US 애틀랜타 아틀란타;Miami/US 마이애미;Minneapolis/US 미니애폴리스;Honolulu/US 호놀룰루 하와이;Anchorage/US 앵커리지 알래스카;Baltimore/US 볼티모어;Charlotte/US 샬럿;Louisville/US 루이빌;New Orleans/US 뉴올리언스;Salt Lake City/US 솔트레이크시티
Madison/US 매디슨;Milwaukee/US 밀워키;Pittsburgh/US 피츠버그;Cleveland/US 클리블랜드;Columbus/US 콜럼버스;Indianapolis/US 인디애나폴리스;St. Louis/US 세인트루이스;Kansas City/US 캔자스시티;Nashville/US 내슈빌;Memphis/US 멤피스;Sacramento/US 새크라멘토
Irvine/US 어바인;Fullerton/US 풀러턴;Berkeley/US 버클리;Ann Arbor/US 앤아버;Palisades Park/US 팰리세이즈파크 뉴저지;Fort Lee/US 포트리 뉴저지;Jersey City/US 저지시티 뉴저지;Newark/US 뉴어크;Princeton/US 프린스턴;New Haven/US 뉴헤이븐;Hagåtña/GU 하갓냐 괌;Tamuning/GU 타무닝 괌;Saipan/MP 사이판
Toronto/CA 토론토;Vancouver/CA 밴쿠버;Montréal/CA 몬트리올;Calgary/CA 캘거리;Edmonton/CA 에드먼턴;Ottawa/CA 오타와;Québec/CA 퀘벡;Winnipeg/CA 위니펙;Halifax/CA 핼리팩스;Victoria/CA 빅토리아
Mexico City/MX 멕시코시티;Cancún/MX 칸쿤;Guadalajara/MX 과달라하라;Monterrey/MX 몬테레이;Tijuana/MX 티후아나;Guatemala City/GT 과테말라시티;Panama City/PA 파나마시티;Havana/CU 아바나;San Juan/PR 산후안
São Paulo/BR 상파울루;Rio de Janeiro/BR 리우데자네이루;Brasília/BR 브라질리아;Buenos Aires/AR 부에노스아이레스;Santiago/CL 산티아고;Lima/PE 리마;Bogotá/CO 보고타;Quito/EC 키토;Caracas/VE 카라카스;Asunción/PY 아순시온;Montevideo/UY 몬테비데오;La Paz/BO 라파스
Sydney/AU 시드니;Melbourne/AU 멜버른;Brisbane/AU 브리즈번;Perth/AU 퍼스;Adelaide/AU 애들레이드;Gold Coast/AU 골드코스트;Canberra/AU 캔버라;Cairns/AU 케언스;Darwin/AU 다윈;Hobart/AU 호바트
Auckland/NZ 오클랜드;Wellington/NZ 웰링턴;Christchurch/NZ 크라이스트처치;Nadi/FJ 난디;Suva/FJ 수바;Pago Pago/AS 파고파고
"""

CA = {'01': 'AB', '02': 'BC', '03': 'MB', '04': 'NB', '05': 'NL', '07': 'NS', '08': 'ON', '09': 'PE', '10': 'QC', '11': 'SK', '12': 'YT', '13': 'NT', '14': 'NU'}
AU = {'01': 'ACT', '02': 'NSW', '03': 'NT', '04': 'QLD', '05': 'SA', '06': 'TAS', '07': 'VIC', '08': 'WA'}
METRO = {'11': '서울', '21': '부산', '22': '대구', '23': '인천', '24': '광주', '25': '대전', '26': '울산'}


def overrides():
    out = {}
    for item in KO.replace('\n', ';').split(';'):
        item = item.strip()
        if not item:
            continue
        m = re.match(r'(.+?/[A-Z]{2}) (.+)$', item)
        words = m.group(2).replace('워싱턴 D.C.', '워싱턴_D.C.').split(' ')
        out[m.group(1)] = [w.replace('_', ' ') for w in words]
    return out


def ko_names(v):
    def norm(a):
        a = re.sub(r'\s*(특별시|광역시|직할시|특급시)$', '', a.strip())
        return re.sub(r'\s+(시|구|현|성|군|읍)$', '', a)
    cand = [norm(a) for a in v['alternatenames'] if HANGUL.search(a) and not re.search(r'[A-Za-z0-9]', a)]
    out = []
    for n in cand:
        if len(n) >= 3 and n.endswith('시') and n[:-1] in cand:
            n = n[:-1]
        if n and n not in out:
            out.append(n)
    return out


def centroid(ring):
    a = x = y = 0.0
    for (x0, y0), (x1, y1) in zip([p[:2] for p in ring], [p[:2] for p in ring[1:] + ring[:1]]):
        c = x0 * y1 - x1 * y0
        a += c; x += (x0 + x1) * c; y += (y0 + y1) * c
    return abs(a), x / (3 * a), y / (3 * a)


def main():
    geo, countries, dest = sys.argv[1:4]
    # ---- 국내
    fixed = {'평양': 'Pyongyang', '개성': 'Kaesong'}
    en = lambda n: fixed[n] if n in fixed else romanize(n[:-1]) + '-gu' if n.endswith('구') and n not in ('대구', '양구') else romanize(n)
    kr = [[n, r, round(la, 4), round(lo, 4), ' '.join(al), en(n)] for n, r, la, lo, al in rows()]
    skip = {('울산', '울주군'), ('부산', '기장군'), ('대구', '달성군'), ('인천', '강화군'), ('인천', '옹진군')}
    for f in json.load(open(geo))['features']:
        code, name = f['properties']['code'], f['properties']['name']
        region = METRO.get(code[:2])
        if not region or (region, name) in skip:
            continue
        alias = ''
        if (region, name) == ('인천', '남구'):  # 2018년 7월 미추홀구로 이름이 바뀌었다
            name, alias = '미추홀구', ' 인천남구'
        g = f['geometry']
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        _, lon, lat = max(centroid(p[0]) for p in polys)
        kr.append([name, region, round(lat, 4), round(lon, 4), f'{region}{name} {region}{name[:-1]}{alias}', f'{en(name)}, {romanize(region)}'])
    json.dump(kr, open(f'{dest}/places-kr.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('kr', len(kr))

    # ---- 해외
    cities = geonamescache.GeonamesCache(min_city_population=15000).get_cities().values()
    fix, used = overrides(), set()
    zones, lines = [], []
    seen_kp = {n for n, r, *_ in rows() if r == '이북'}
    for v in sorted(cities, key=lambda v: -v['population']):
        cc = v['countrycode']
        if cc == 'KR':
            continue
        names = ko_names(v)
        key = f"{v['name']}/{cc}"
        # 같은 이름의 작은 도시에 잘못 붙지 않도록 가장 큰 도시에만 적용한다.
        if key in fix and key not in used:
            used.add(key)
            names = fix[key] + [n for n in names if n not in fix[key]]
        if cc == 'KP' and names and names[0] in seen_kp:
            continue
        adm = v['admin1code'] if cc == 'US' else CA.get(v['admin1code'], '') if cc == 'CA' else AU.get(v['admin1code'], '') if cc == 'AU' else ''
        tz = v['timezone']
        if tz not in zones:
            zones.append(tz)
        lines.append('\t'.join([names[0] if names else '', v['name'], cc, adm, f"{v['latitude']:.3f}", f"{v['longitude']:.3f}", str(zones.index(tz)), ' '.join(names[1:])]))
    miss = [k for k in fix if k not in used]
    print('world', len(lines), 'zones', len(zones), 'unused overrides', miss)
    names_ko = json.load(open(countries))
    head = json.dumps({'zones': zones, 'countries': {c: names_ko.get(c, c) for c in sorted({l.split('\t')[2] for l in lines})}}, ensure_ascii=False, separators=(',', ':'))
    open(f'{dest}/places-world.tsv', 'w').write(head + '\n' + '\n'.join(lines))
    open(f'{dest}/zones.txt', 'w').write('\n'.join(sorted(set(zones) | {'Asia/Seoul', 'Asia/Pyongyang'})))


if __name__ == '__main__':
    main()

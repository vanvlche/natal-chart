// 용어표. 화면·이미지·텍스트가 모두 여기의 이름을 쓴다.

export const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
export const PLANETS = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];

export const ELEMENTS = ['fire', 'earth', 'air', 'water'];
export const MODES = ['cardinal', 'fixed', 'mutable'];
export const elementOf = (sign) => ELEMENTS[sign % 4];
export const modeOf = (sign) => MODES[sign % 3];

export const HOUSE_SYSTEMS = [
  ['P', '플라시더스', 'Placidus'],
  ['K', '코흐', 'Koch'],
  ['W', '홀사인', 'Whole Sign'],
  ['A', '이퀄', 'Equal'],
  ['R', '레지오몬타누스', 'Regiomontanus'],
  ['C', '캄파누스', 'Campanus'],
  ['O', '포르피리', 'Porphyry'],
  ['B', '알카비티우스', 'Alcabitius'],
  ['T', '토포센트릭', 'Topocentric'],
];

const ko = {
  lang: 'ko',
  body: {
    sun: '태양', moon: '달', mercury: '수성', venus: '금성', mars: '화성', jupiter: '목성', saturn: '토성',
    uranus: '천왕성', neptune: '해왕성', pluto: '명왕성', node: '북교점', chiron: '카이런',
    lilith: '릴리스', fortune: '포르투나', vertex: '버텍스', asc: 'AC', mc: 'MC',
  },
  sign: ['양', '황소', '쌍둥이', '게', '사자', '처녀', '천칭', '전갈', '사수', '염소', '물병', '물고기'],
  signFull: (i) => `${ko.sign[i]}자리`,
  aspect: {
    conjunction: '합', opposition: '오포지션', trine: '트라인', square: '스퀘어', sextile: '섹스타일',
    quincunx: '퀸컹스', semisextile: '세미섹스타일', semisquare: '세미스퀘어', sesquiquadrate: '세스퀴쿼드레이트',
    quintile: '퀸타일', biquintile: '바이퀸타일',
  },
  element: { fire: '불', earth: '흙', air: '공기', water: '물' },
  mode: { cardinal: '활동', fixed: '고정', mutable: '변통' },
  node: { true: '트루 노드', mean: '민 노드' },
  gender: { f: '여성', m: '남성' },
  weekday: ['일', '월', '화', '수', '목', '금', '토'],
};

const en = {
  lang: 'en',
  body: {
    sun: 'Sun', moon: 'Moon', mercury: 'Mercury', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn',
    uranus: 'Uranus', neptune: 'Neptune', pluto: 'Pluto', node: 'Node', chiron: 'Chiron',
    lilith: 'Lilith', fortune: 'Fortune', vertex: 'Vertex', asc: 'AC', mc: 'MC',
  },
  sign: ['Ari', 'Tau', 'Gem', 'Can', 'Leo', 'Vir', 'Lib', 'Sco', 'Sag', 'Cap', 'Aqu', 'Pis'],
  signFull: (i) => ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'][i],
  aspect: {
    conjunction: 'conjunction', opposition: 'opposition', trine: 'trine', square: 'square', sextile: 'sextile',
    quincunx: 'quincunx', semisextile: 'semisextile', semisquare: 'semisquare', sesquiquadrate: 'sesquiquadrate',
    quintile: 'quintile', biquintile: 'biquintile',
  },
  element: { fire: 'F', earth: 'E', air: 'A', water: 'W' },
  mode: { cardinal: 'C', fixed: 'F', mutable: 'M' },
  node: { true: 'True Node', mean: 'Mean Node' },
  gender: { f: 'Female', m: 'Male' },
  weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

export const terms = (lang) => (lang === 'en' ? en : ko);
export const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function houseSystemName(code, lang) {
  const row = HOUSE_SYSTEMS.find((r) => r[0] === code) || HOUSE_SYSTEMS[0];
  return lang === 'en' ? row[2] : row[1];
}

// 음력 ↔ 양력 (한국천문연구원 기준 표, 1000~2050년)

import KoreanLunarCalendar from '../vendor/korean-lunar-calendar/korean-lunar-calendar.js';

const cal = new KoreanLunarCalendar();
const pick = (v) => ({ y: v.year, m: v.month, d: v.day });

export function toSolar(y, m, d, leap = false) {
  return cal.setLunarDate(y, m, d, leap) ? pick(cal.getSolarCalendar()) : null;
}

export function toLunar(y, m, d) {
  if (!cal.setSolarDate(y, m, d)) return null;
  const v = cal.getLunarCalendar();
  return { ...pick(v), leap: !!v.intercalation };
}

export const hasLeapMonth = (y, m) => !!toSolar(y, m, 1, true);

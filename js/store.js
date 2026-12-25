// 기기 안에만 저장한다. 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 조용히 넘어간다.

const KEY = 'natal-chart.';

function box(name) {
  const store = () => window[name];
  return {
    load(key, fallback) {
      try {
        const v = store().getItem(KEY + key);
        return v === null ? fallback : JSON.parse(v);
      } catch { return fallback; }
    },
    save(key, value) {
      try {
        if (value === null) store().removeItem(KEY + key);
        else store().setItem(KEY + key, JSON.stringify(value));
      } catch { /* 저장하지 못해도 차트는 볼 수 있다 */ }
    },
  };
}

export const { load, save } = box('localStorage');
/** 이 탭을 닫으면 사라지는 저장소: 입력하던 내용과 보던 화면 */
export const session = box('sessionStorage');

const MAX = 60;
const same = (a, b) => ['name', 'gender', 'cal', 'y', 'm', 'd', 'leap', 'unknown', 'h', 'mi', 'zone', 'twice'].every((k) => a[k] === b[k])
  && a.place.lat === b.place.lat && a.place.lon === b.place.lon && a.place.name === b.place.name;

export const recent = {
  all: () => load('recent', []),
  add(input) {
    const list = this.all().filter((x) => !same(x, input));
    save('recent', [input, ...list].slice(0, MAX));
  },
  remove(i) { const list = this.all(); list.splice(i, 1); save('recent', list); },
  clear() { save('recent', null); },
};

// Swiss Ephemeris(WebAssembly)를 필요한 함수만 얇게 감싼다.

const SEFLG_SWIEPH = 2;
const SEFLG_SPEED = 256;

export const BODY_ID = {
  sun: 0, moon: 1, mercury: 2, venus: 3, mars: 4, jupiter: 5, saturn: 6, uranus: 7, neptune: 8, pluto: 9,
  meanNode: 10, trueNode: 11, lilith: 12, chiron: 15,
};

let M = null;
let loading = null;

/** 엔진과 천체력(1800~2399년)을 한 번만 불러온다. 실패하면 다음 호출에서 다시 시도한다. */
export function loadEphemeris() {
  if (!loading) loading = start().catch((e) => { loading = null; throw e; });
  return loading;
}

export const isReady = () => !!M;

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url.pathname.split('/').pop()} (${res.status})`);
  return res;
}

async function start() {
  const wasmUrl = new URL('../vendor/swisseph/swisseph.wasm', import.meta.url);
  const dataUrl = new URL('../vendor/swisseph/swisseph.data', import.meta.url);
  const [{ default: create }, wasmBinary, data] = await Promise.all([
    import('../vendor/swisseph/swisseph.js'),
    get(wasmUrl).then((r) => r.arrayBuffer()),
    get(dataUrl).then((r) => r.arrayBuffer()),
  ]);
  await init(create, wasmBinary, data);
}

export async function init(create, wasmBinary, data) {
  if (data.byteLength !== 2151204) throw new Error('천체력 파일이 끝까지 받아지지 않았습니다');
  let fail;
  const failed = new Promise((_, reject) => { fail = reject; });
  const ready = create({
    locateFile: (p) => p,
    getPreloadedPackage: () => data,
    // 로더는 여기서 생긴 오류를 알려 주지 않으므로 따로 받아서 넘긴다.
    instantiateWasm: (imports, receive) => {
      WebAssembly.instantiate(wasmBinary, imports).then((r) => receive(r.instance), fail);
      return {};
    },
  });
  const m = await Promise.race([ready, failed]);
  m.ccall('swe_set_ephe_path', 'string', ['string'], ['sweph']);
  M = m;
}

function withDoubles(sizes, fn) {
  const ptrs = sizes.map((n) => M._malloc(n * 8));
  try {
    return fn(ptrs, (i) => Array.from(M.HEAPF64.subarray(ptrs[i] >> 3, (ptrs[i] >> 3) + sizes[i])));
  } finally {
    ptrs.forEach((p) => M._free(p));
  }
}

export function julianDay(y, m, d, hour) {
  return M._swe_julday(y, m, d, hour, 1);
}

/** 황경·황위·일일 이동량. id 는 BODY_ID 값 */
export function position(jd, id) {
  return withDoubles([6, 32], ([xx, err], read) => {
    const flag = M._swe_calc_ut(jd, id, SEFLG_SWIEPH | SEFLG_SPEED, xx, err);
    if (flag < 0) throw new Error(`위치 계산 실패 (${id})`);
    const v = read(0);
    return { lon: v[0], lat: v[1], speed: v[3] };
  });
}

/** 하우스. 극지방처럼 계산할 수 없는 곳에서는 엔진이 포르피리로 대신하고 fallback 이 true 가 된다. */
export function houses(jd, lat, lon, system) {
  return withDoubles([13, 10], ([cusps, ascmc], read) => {
    const ret = M._swe_houses(jd, lat, lon, system.charCodeAt(0), cusps, ascmc);
    const a = read(1);
    return { cusps: read(0), asc: a[0], mc: a[1], armc: a[2], vertex: a[3], fallback: ret < 0 };
  });
}

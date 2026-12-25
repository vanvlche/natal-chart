// 한 번 열어 본 뒤에는 인터넷 없이도 쓸 수 있게 한다.
// 화면 파일은 새것을 먼저 찾고, 무거운 자료(천체력·글꼴·지명)는 저장해 둔 것을 먼저 쓴다.
// 무거운 자료를 바꾸면 VERSION 의 숫자를 올린다.
// 같은 주소(github.io) 아래의 다른 앱과 저장소를 함께 쓰므로, 이름이 PREFIX 로 시작하는 것만 읽고 지운다.

const PREFIX = 'natal-chart-';
const VERSION = `${PREFIX}1`;
const SHELL = [
  './', 'css/style.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'js/app.js', 'js/chart.js', 'js/draw.js', 'js/ephemeris.js', 'js/glyph-paths.js', 'js/labels.js', 'js/lunar.js', 'js/pen.js',
  'js/places.js', 'js/report.js', 'js/ribbon.js', 'js/share.js', 'js/store.js', 'js/terms.js', 'js/timezone.js',
  'vendor/korean-lunar-calendar/korean-lunar-calendar.js',
];
const HEAVY = [
  'vendor/swisseph/swisseph.js', 'vendor/swisseph/swisseph.wasm', 'vendor/swisseph/swisseph.data',
  'fonts/nc-sans-500.woff2', 'fonts/nc-sans-700.woff2', 'fonts/nc-batang-700.woff2', 'data/tz.json', 'data/places-kr.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll([...SHELL, ...HEAVY])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const saved = (request, options) => caches.open(VERSION).then((c) => c.match(request, options));

const keep = (request, response) => {
  if (response.ok) { const copy = response.clone(); caches.open(VERSION).then((c) => c.put(request, copy)); }
  return response;
};

async function fresh(request) {
  const old = await saved(request, { ignoreSearch: true });
  const network = fetch(request, { cache: 'no-cache' }).then((r) => keep(request, r));
  if (!old) return network;
  const slow = new Promise((done) => { setTimeout(() => done(old), 2500); });
  return Promise.race([network, slow]).catch(() => old);
}

self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (/\/(vendor|fonts|data)\//.test(url.pathname)) {
    e.respondWith(saved(request).then((hit) => hit || fetch(request).then((r) => keep(request, r))));
  } else e.respondWith(fresh(request));
});

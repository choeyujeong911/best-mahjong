// 오프라인 캐시. 파일을 바꾸면 CACHE 버전을 올린다.
const CACHE = 'best-mahjong-v4';
const FILES = ['./', 'index.html', 'css/style.css', 'js/yaku.js', 'js/examples.js', 'js/app.js', 'manifest.webmanifest', 'icon.svg',
  ...['m', 'p', 's'].flatMap((s) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `tiles/${s}${n}.svg`)),
  ...[1, 2, 3, 4, 5, 6, 7].map((n) => `tiles/z${n}.svg`),
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// 네트워크 우선, 실패하면 캐시 (개발 중 수정이 바로 보이도록)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});

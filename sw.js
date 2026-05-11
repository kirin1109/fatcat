// ============================================================
// 大肥貓 PWA Service Worker
// Version: v4
// ============================================================

const CACHE_NAME = 'big-fat-cat-v2';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-192-maskable.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png',
  './favicon.png',
  // Chart.js CDN (允許離線)
  'https://cdn.jsdelivr.net/npm/chart.js@4.5.0/dist/chart.umd.js'
];

// ============================================================
// 安裝：預快取所有靜態資源
// ============================================================
self.addEventListener('install', (event) => {
  console.log('[SW] Installing v3...');
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // 個別 add 以避免單個失敗時整個失敗
      return Promise.all(
        STATIC_ASSETS.map(url =>
          cache.add(url).catch(err => console.warn('[SW] Skip cache:', url, err))
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// ============================================================
// 啟用：清掉舊版 cache
// ============================================================
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating v3...');
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n))
      )
    ).then(() => self.clients.claim())
  );
});

// ============================================================
// 取得：快取優先策略 (Cache-first with Network fallback)
// ============================================================
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        // 已快取 → 回傳 + 背景更新
        fetchAndCache(event.request).catch(() => {});
        return cachedResponse;
      }
      // 沒快取 → 從網路取得 + 寫入快取
      return fetchAndCache(event.request).catch(() => {
        // 網路也失敗 → 回傳離線頁面
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
      });
    })
  );
});

function fetchAndCache(request) {
  return fetch(request).then((response) => {
    if (!response || response.status !== 200) return response;
    const clonedResponse = response.clone();
    caches.open(CACHE_NAME).then(cache => {
      // 只快取 GET 請求
      if (request.method === 'GET') {
        cache.put(request, clonedResponse);
      }
    });
    return response;
  });
}

// ============================================================
// 接收主程式的訊息 (例如手動清快取)
// ============================================================
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    caches.delete(CACHE_NAME);
  }
});

/* Service Worker for Hisn al-Muslim — Full Offline PWA + Interactive Tasbih Notifications */

const CHANNEL_NAME = 'hisn_tasbih_channel';
const SHELL_CACHE = 'hisn-shell-v2';
const ASSETS_CACHE = 'hisn-assets-v2';
const FONTS_CACHE = 'hisn-fonts-v1';
const DATA_CACHE = 'hisn-data-v2';
const ACTIVE_CACHES = [SHELL_CACHE, ASSETS_CACHE, FONTS_CACHE, DATA_CACHE];

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

async function safeCacheUrl(cache, url) {
  try {
    const req = new Request(url, { mode: url.startsWith(self.location.origin) ? 'same-origin' : 'cors' });
    const res = await fetch(req);
    if (res && (res.ok || res.type === 'opaque')) {
      await cache.put(req, res);
    }
  } catch {
    // Skip failed optional asset during precache
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => Promise.allSettled(PRECACHE_URLS.map((u) => safeCacheUrl(cache, u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => !ACTIVE_CACHES.includes(k)).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const payload = event.data;
  if (!payload || payload.type !== 'WARM_CACHE' || !Array.isArray(payload.urls)) return;

  event.waitUntil(
    (async () => {
      const shellCache = await caches.open(SHELL_CACHE);
      const assetsCache = await caches.open(ASSETS_CACHE);
      const fontsCache = await caches.open(FONTS_CACHE);
      const dataCache = await caches.open(DATA_CACHE);

      await Promise.allSettled(
        payload.urls.map((rawUrl) => {
          if (typeof rawUrl !== 'string' || !rawUrl.startsWith('http')) return Promise.resolve();
          if (rawUrl.includes('fonts.googleapis.com') || rawUrl.includes('fonts.gstatic.com')) {
            return safeCacheUrl(fontsCache, rawUrl);
          }
          if (rawUrl.includes('raw.githubusercontent.com')) {
            return safeCacheUrl(dataCache, rawUrl);
          }
          if (rawUrl.includes('/assets/') || /\.(js|css|svg|png|woff2)(\?.*)?$/i.test(rawUrl)) {
            return safeCacheUrl(assetsCache, rawUrl);
          }
          return safeCacheUrl(shellCache, rawUrl);
        })
      );
    })()
  );
});

async function networkFirst(request, cacheName, fallbackUrls = []) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    for (const fallbackUrl of fallbackUrls) {
      const fallback = await caches.match(fallbackUrl);
      if (fallback) return fallback;
    }
    return new Response('', { status: 503, statusText: 'Offline' });
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && (response.ok || response.type === 'opaque')) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    return new Response('', { status: 504, statusText: 'Offline Asset Unavailable' });
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Navigation requests (SPA App Shell)
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, SHELL_CACHE, ['/index.html', '/']));
    return;
  }

  // Google Fonts stylesheets & font files
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(request, FONTS_CACHE));
    return;
  }

  // Hisn al-Muslim dataset on GitHub
  if (url.hostname === 'raw.githubusercontent.com') {
    event.respondWith(networkFirst(request, DATA_CACHE));
    return;
  }

  // Same-origin compiled assets, icons, manifests
  if (url.origin === self.location.origin) {
    event.respondWith(cacheFirst(request, ASSETS_CACHE));
  }
});

function broadcastTasbihEvent(payload) {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage(payload);
      bc.close();
    }
  } catch {
    // Ignore BroadcastChannel fallback
  }

  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    for (const client of clients) {
      client.postMessage(payload);
    }
  });
}

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const data = notification.data || {};
  const action = event.action;

  if (action === 'tasbih') {
    const targetCount = Number(data.targetCount) || 10;
    const nextCount = Math.min(targetCount, (Number(data.currentCount) || 0) + 1);
    const isCompleted = nextCount >= targetCount;

    const updatedData = {
      ...data,
      currentCount: nextCount,
    };

    const completedMsg = data.completedMessage || 'تقبّل الله طاعتك';
    const tapLabelPrefix = data.tapLabelPrefix || 'سبّح الآن';

    const updatePromise = broadcastTasbihEvent({
      type: 'SW_TASBIH_TAP',
      alertId: data.alertId,
      nextCount,
      targetCount,
      isCompleted,
    }).then(() => {
      if (isCompleted) {
        return self.registration
          .showNotification(completedMsg, {
            body: `${data.dhikrText || ''}\n(${nextCount} / ${targetCount})`,
            tag: notification.tag || 'hisn-almuslim-tasbih',
            renotify: false,
            silent: true,
            data: updatedData,
          })
          .then(() => {
            setTimeout(() => {
              self.registration
                .getNotifications({ tag: notification.tag || 'hisn-almuslim-tasbih' })
                .then((list) => list.forEach((n) => n.close()));
            }, 2500);
          });
      }

      return self.registration.showNotification(
        `${data.categoryLabel || 'ذَكِّرني'} · ${nextCount} / ${targetCount}`,
        {
          body: data.dhikrText || '',
          tag: notification.tag || 'hisn-almuslim-tasbih',
          renotify: false,
          silent: true,
          requireInteraction: true,
          data: updatedData,
          actions: [
            {
              action: 'tasbih',
              title: `${tapLabelPrefix} (${nextCount} / ${targetCount})`,
            },
          ],
        }
      );
    });

    event.waitUntil(updatePromise);
    return;
  }

  // Clicking the notification body focuses an existing window if available
  notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/');
      }
    })
  );
});

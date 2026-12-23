/* Haba Messenger service worker — caches the app shell, fonts and Firebase modules so the app opens offline.
   User data lives in the app's IndexedDB cache, not here. API calls (database, auth, storage) are never touched.
   Code (app.js / preview.js / CSS) is network-first so phones never keep running an old app.js after a deploy. */
let messaging = null;
try {
  importScripts('https://www.gstatic.com/firebasejs/10.8.1/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/10.8.1/firebase-messaging-compat.js');
  firebase.initializeApp({
    apiKey: 'AIzaSyBQSPwpVbGrdCuOoyitAeWQHIeipj2MgIY',
    authDomain: 'newstart-64c43.firebaseapp.com',
    databaseURL: 'https://newstart-64c43-default-rtdb.firebaseio.com',
    projectId: 'newstart-64c43',
    storageBucket: 'newstart-64c43.firebasestorage.app',
    messagingSenderId: '941619830061',
    appId: '1:941619830061:web:de9e0f791eb8f6eacf87a4'
  });
  messaging = firebase.messaging();
} catch (e) {
  // Keep the app-shell service worker usable offline even if the optional FCM SDK can't load.
  console.warn('FCM worker setup unavailable', e);
}
const V = 'hm-shell-v22';
const HOSTS = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const SHELL = ['./', './index.html', './haba-redesign.css', './white-theme.css', './app.js', './preview.js', './preview-emoji.js', './icon.svg', './icon-maskable.svg', './apple-touch-icon.png', './manifest.json'];

// Keep push notifications intentionally generic: private message text remains end-to-end encrypted.
if (messaging) messaging.onBackgroundMessage(payload => {
  const data = payload.data || {};
  const uid = data.uid || data.chatUid || '';
  const groupId = data.groupId || '';
  const icon = new URL('./icon.svg', self.registration.scope).href;
  return self.registration.showNotification('Haba Messenger', {
    body: 'You have a new message',
    icon,
    badge: icon,
    tag: groupId ? `group-${groupId}` : (uid ? `chat-${uid}` : 'haba-message'),
    renotify: true,
    data: { uid, groupId, url: './' }
  });
});

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    // Cache each item independently with cache:'reload' so HTTP cache max-age can't give us stale JS.
    await Promise.all(SHELL.map(async u => {
      try {
        const r = await fetch(u, { cache: 'reload' });
        if (r && r.ok) await c.put(u, r.clone());
      } catch {}
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const u = new URL(req.url), same = u.origin === location.origin;
  const ok = same || (HOSTS.includes(u.hostname) && (u.hostname !== 'www.gstatic.com' || u.pathname.startsWith('/firebasejs/')));
  if (!ok) return;
  if (req.mode === 'navigate') {   // network first so markup updates arrive; cached shell when offline
    e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put('./index.html', c)); } return r; })
      .catch(() => caches.match('./index.html').then(r => r || caches.match('./') || Response.error())));
    return;
  }
  const isCode = same && (u.pathname.endsWith('.js') || u.pathname.endsWith('.css') || req.destination === 'script' || req.destination === 'style');
  if (isCode) {   // network first (bypass HTTP cache freshness) for app code so deploys apply immediately; cached fallback offline
    e.respondWith(fetch(new Request(req, { cache: 'no-cache' })).then(r => {
      if (r && r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(req, copy)); }
      return r;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || Response.error())));
    return;
  }
  e.respondWith(caches.open(V).then(async c => {   // stale-while-revalidate for static assets/fonts/Firebase modules
    const hit = await c.match(req);
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => null);
    return hit || (await net) || Response.error();
  }));
});

/* Tapping a background alert focuses the app and opens its direct or group conversation. */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = e.notification.data || {}, uid = data.uid, groupId = data.groupId;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => new URL(x.url).origin === location.origin);
    if (c) {
      if (groupId) c.postMessage({ openGroupId: groupId });
      else if (uid) c.postMessage({ openUid: uid });
      return c.focus();
    }
    const target = new URL('./', self.registration.scope);
    if (groupId) target.searchParams.set('openGroup', groupId);
    else if (uid) target.searchParams.set('openUid', uid);
    return self.clients.openWindow(target.href);
  }));
});

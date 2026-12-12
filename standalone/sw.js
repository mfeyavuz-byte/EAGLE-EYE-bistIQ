// EAGLE EYE: bistIQ SW — v106 (FIX: gist/api.github.com artik cache'lenmiyor → pozlar hard-refresh'siz guncel)
const INBOX = 'feybot-inbox';   // 📬 bildirim kutusu (uygulama + site ortak; sürüm değişiminde SİLİNMEZ)
async function inboxAdd(d) { try { const c = await caches.open(INBOX), r = await c.match('inbox.json'), a = r ? await r.json() : [], id = Date.now().toString(36);
  a.unshift({ id, t: Date.now(), title: d.title || 'EAGLE EYE: bistIQ', body: d.body || '', url: d.url || './', tag: d.tag || '', pid: d.pid || '', ts: d.ts || 0 });   /* 📲 teslim karnesi: botun bildirim kimliği + gönderim zamanı */ await c.put('inbox.json', new Response(JSON.stringify(a.slice(0, 100)), { headers: { 'Content-Type': 'application/json' } })); return id; } catch (_) { return ''; } }
const CACHE = 'feysbot-v214';

const STATIC = 'eagle-static-1';   // ⚡ 2026-12-06: değişmeyen dosyalar (kütüphane + yazı tipi) — sürüm değişiminde SİLİNMEZ, ilk kurulumda önceden yüklenir
const STATIC_FILES = ['vendor/react.min.js', 'vendor/react-dom.min.js', 'vendor/lwc.min.js', 'fonts/mona-latin.woff2', 'fonts/mona-latin-ext.woff2'];
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(STATIC).then(c => Promise.all(STATIC_FILES.map(f => c.match(f).then(h => h || c.add(f))))).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== INBOX && k !== STATIC).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  // API çağrıları cache'lenmez (gist/api.github.com DAHİL — yoksa pozlar eski cache'ten gelir)
  if (u.host.includes('api.github.com') || u.host.includes('githubusercontent.com') ||
      u.host.includes('yahoo.com') || u.host.includes('emailjs.com') ||
      u.host.includes('binance.com') || u.host.includes('anthropic.com') ||
      u.host.includes('isyatirim') || u.host.includes('allorigins') ||
      u.host.includes('corsproxy') || u.host.includes('codetabs') ||
      u.host.includes('cors.lol') || u.host.includes('cors.eu') ||
      u.host.includes('yacdn') || u.host.includes('unpkg.com')) {
    return;
  }
  // HTML/manifest/sw: NETWORK-FIRST → her zaman güncel sürüm
  if (e.request.mode === 'navigate' || u.pathname === '/' ||
      u.pathname.endsWith('.html') || u.pathname.endsWith('manifest.json') || u.pathname.endsWith('sw.js')) {
    e.respondWith(
      fetch(e.request, { cache: 'no-store' }).then(r => {   // tarayıcı HTTP önbelleği atlanır (GitHub Pages 10 dk) → yeni sürüm hemen gelir
        if (r.ok) { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)).catch(()=>{}); }
        return r;
      }).catch(() => caches.match(e.request))
    );
    return;
  }
  // ⚡ kütüphane + yazı tipi: kalıcı önbellek (anında)
  if (u.pathname.includes('/vendor/') || u.pathname.includes('/fonts/')) {
    e.respondWith(caches.open(STATIC).then(c => c.match(e.request, { ignoreSearch: true }).then(res => res || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()).catch(() => {}); return r; }))));
    return;
  }
  // PNG, ikonlar: CACHE-FIRST
  e.respondWith(
    caches.match(e.request).then(res => res || fetch(e.request).then(r => {
      if (r.ok && e.request.method === 'GET') {
        const c = r.clone();
        caches.open(CACHE).then(cc => cc.put(e.request, c)).catch(()=>{});
      }
      return r;
    }))
  );
});

// 📲 2026-11-29: TELEFON BİLDİRİMİ (Web Push) — bot şifreli yük gönderir {title, body, tag, url}; tıklayınca uygulama açılır.
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'EAGLE EYE', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(inboxAdd(d).then(id => self.registration.showNotification(d.title || 'EAGLE EYE: bistIQ', { body: d.body || '', tag: d.tag || 'eagle', icon: 'icon-192.png', badge: 'icon-192.png', data: { url: d.url || './', id } })));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const id = (e.notification.data && e.notification.data.id) || '', url = './#/bildirim/' + id;   // bildirime dokun → uygulamada o bildirim açık
  // KALICI İSTEK (2026-12-03): anlık mesaj iOS'ta / sayfa yenilenirken kayboluyordu → "açılacak bildirim" önbelleğe yazılır; uygulama açılınca/öne gelince okur
  e.waitUntil(caches.open(INBOX).then(c => c.put('open.json', new Response(JSON.stringify({ id, t: Date.now() }), { headers: { 'Content-Type': 'application/json' } }))).catch(() => {}).then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { for (const c of cs) { if ('focus' in c) { c.postMessage({ t: 'openInbox', id }); return c.focus(); } } return self.clients.openWindow(url); })));
});

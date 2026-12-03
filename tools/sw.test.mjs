// SERVİS ÇALIŞANI TESTİ: bildirim kutusu (kayıt, tıklama, sürüm güncellemesinde silinmeme). Kullanım: node tools/sw.test.mjs
import fs from "fs"; import vm from "vm";
const store = new Map(), L = {}, shown = [], msgs = [];
const caches = { open: async n => ({ match: async k => store.has(n + k) ? new Response(store.get(n + k)) : undefined, put: async (k, r) => store.set(n + k, await r.text()), keys: async () => [] }), keys: async () => ["feysbot-v1", "feybot-inbox"], delete: async k => { store.set("DEL:" + k, 1); return true; } };
const self = { addEventListener: (t, f) => L[t] = f, registration: { showNotification: async (t, o) => shown.push({ t, o }) }, clients: { matchAll: async () => [{ focus: async () => 1, postMessage: m => msgs.push(m) }], openWindow: async u => msgs.push({ open: u }), claim: async () => {} }, skipWaiting: () => {} };
vm.runInNewContext(fs.readFileSync("standalone/sw.js", "utf8"), { self, caches, fetch, Response, console, URL, Promise, Date, JSON });
let w = []; const ev = (o) => ({ ...o, waitUntil: p => w.push(p) });
L.push(ev({ data: { json: () => ({ title: "🔔 Yeni AL", body: "THYAO GÜÇLÜ AL · giriş 314₺", tag: "yeni-al" }) } })); await Promise.all(w);
const a = JSON.parse(store.get("feybot-inboxinbox.json")); const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) { console.log("::error::sw testi: " + m); process.exitCode = 1; } };
ok(a.length === 1 && a[0].title === "🔔 Yeni AL" && a[0].id, "push → bildirim kutusuna kaydedildi");
ok(shown[0]?.o.data.id === a[0].id, "telefon bildirimi kutudaki kayda bağlı (id)");
w = []; L.notificationclick(ev({ notification: { close() {}, data: shown[0].o.data } })); await Promise.all(w);
ok(msgs[0]?.t === "openInbox" && msgs[0].id === a[0].id, "bildirime dokununca açık uygulamaya 'o bildirimi aç' mesajı");
ok(JSON.parse(store.get("feybot-inboxopen.json") || "{}").id === a[0].id, "bildirime dokununca kalıcı açma isteği yazıldı (mesaj kaybolsa da uygulama açar)");
w = []; L.activate && L.activate(ev({})); await Promise.all(w);
ok(!store.has("DEL:feybot-inbox") && store.has("DEL:feysbot-v1"), "sürüm güncellemesinde bildirim kutusu SİLİNMEDİ (eski önbellek silindi)");

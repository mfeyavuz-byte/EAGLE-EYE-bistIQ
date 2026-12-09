// 📬 BİLDİRİM AKIŞI TESTİ (2026-12-10, kullanıcı "masaüstünde bildirimleri görmek için telegram ayarı gerekmesin. abd tarafında da olduğu gibi") — ağsız.
import { readFileSync } from "node:fs";
process.env.TG_HEPSI = "1"; delete process.env.TG_TOKEN; delete process.env.TG_CHAT;
const { feedTut, sendTG } = await import("./run.mjs");
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
await sendTG("📊 HİSSE TARA · 10:30\nAL 3 · SAT 5"); await sendTG("⚡ ANLIK UYARI · 10:31\n🔔 THYAO ≥ 300"); await sendTG("⚠ PORTFÖY UYARISI · 11:00\nASELS stop");
await sendTG("🗂 SON 90 DK — 2 bildirim\n..."); const F = feedTut("🔔 Yeni AL: KONTR\nayrıntı", "kuyruk");
ok(F.length === 2 && F[0].title === "📊 HİSSE TARA · 10:30" && F[0].body === "AL 3 · SAT 5" && F[1].tag === "kuyruk", "otomatik bildirimler akışa girer (başlık + metin)");
ok(!F.some(x => /ANLIK UYARI|PORTFÖY|SON 90 DK/.test(x.title)), "kişisel (alarm, portföy) ve toplu 90 dk başlığı herkese açık akışa girmez");
ok(new Set(F.map(x => x.id)).size === F.length && F.every(x => x.id && x.t > 0), "her kaydın kimliği var (çift eklenmez)");
const R = readFileSync(new URL("./run.mjs", import.meta.url), "utf8"), A = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8"), B = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
ok(/cur\.feed = \[\.\.\.\(cur\.feed \|\| \[\]\), \.\.\._feed\.filter\(x => !ids\.has\(x\.id\)\)\]\.slice\(-80\)/.test(R) && /_tgKomut \|\| FEED_KISISEL\.test\(t\)/.test(R), "site verisine son 80 kayıt; komut yanıtları girmez");
ok(/load=\(\)=>gistRaw\("eagle_signals\.json"\)\.then\(t=>\{try\{return _feedSync\(JSON\.parse\(t\|\|"\{\}"\)\.feed\)/.test(A) && /async function _feedSync\(F\)/.test(A), "uygulama: 📬 açılınca ve dakikada bir akış kutuya eklenir");
ok(/window\.__inbFeed&&window\.__inbFeed\(d\.feed\)/.test(B) && /window\.__inbFeed=function\(F\)/.test(B), "site: her yüklemede akış kutuya eklenir");
ok(/read:first/.test(A) && /read:first/.test(B) && /feybot_feed_seen/.test(A) && /feybot_feed_seen/.test(B), "ilk eşleşmede eskiler okunmuş; görülen kimlikler saklanır (silinen geri gelmez)");
console.log(fail ? `✗ ${fail} hata` : "✓ bildirim akışı testleri geçti"); process.exit(fail ? 1 : 0);

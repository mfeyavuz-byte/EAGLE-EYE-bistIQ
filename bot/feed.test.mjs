// 📬 BİLDİRİM AKIŞI TESTİ (2026-12-10, kullanıcı "masaüstünde bildirimleri görmek için telegram ayarı gerekmesin. abd tarafında da olduğu gibi") — ağsız.
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
process.env.TG_HEPSI = "1"; delete process.env.TG_TOKEN; delete process.env.TG_CHAT;
const { feedTut, sendTG } = await import("./run.mjs");
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
await sendTG("📊 HİSSE TARA · 10:30\nAL 3 · SAT 5"); await sendTG("⚡ ANLIK UYARI · 10:31\n🔔 THYAO ≥ 300"); await sendTG("⚠ PORTFÖY UYARISI · 11:00\nASELS stop");
await sendTG("🗂 SON 90 DK — 2 bildirim\n..."); const F = feedTut("🔔 Yeni AL: KONTR\nayrıntı", "kuyruk");
ok(F.length === 2 && F[0].title === "📊 HİSSE TARA · 10:30" && F[0].body === "AL 3 · SAT 5" && F[1].tag === "kuyruk", "otomatik bildirimler akışa girer (başlık + metin)");
ok(!F.some(x => /ANLIK UYARI|PORTFÖY|SON 90 DK/.test(x.title)), "kişisel (alarm, portföy) ve toplu 90 dk başlığı herkese açık akışa girmez");
ok(new Set(F.map(x => x.id)).size === F.length && F.every(x => x.id && x.t > 0), "her kaydın kimliği var (çift eklenmez)");
const R = botKaynak(), A = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8"), B = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
ok(/cur\.feed = \[\.\.\.\(cur\.feed \|\| \[\]\), \.\.\._feed\.filter\(x => !ids\.has\(x\.id\)\)\]\.slice\(-80\)/.test(R) && /_tgKomut \|\| FEED_KISISEL\.test\(t\)/.test(R), "site verisine son 80 kayıt; komut yanıtları girmez");
ok(/load=\(\)=>gistRaw\("eagle_signals\.json"\)\.then\(t=>\{try\{return _feedSync\(JSON\.parse\(t\|\|"\{\}"\)\.feed\)/.test(A) && /async function _feedSync\(F\)/.test(A), "uygulama: 📬 açılınca ve dakikada bir akış kutuya eklenir");
ok(/window\.__inbFeed&&window\.__inbFeed\(d\.feed\)/.test(B) && /window\.__inbFeed=function\(F\)/.test(B), "site: her yüklemede akış kutuya eklenir");
ok(/read:first/.test(A) && /read:first/.test(B) && /feybot_feed_seen/.test(A) && /feybot_feed_seen/.test(B), "ilk eşleşmede eskiler okunmuş; görülen kimlikler saklanır (silinen geri gelmez)");
{ const L = Array.from({ length: 12 }, (_, i) => `⚪ H${i} 10₺ — BEKLE\n   Kısa vade: → belirgin kısa vade sinyali yok\n   alım tetiği 11₺ → hedef 12₺ · stop 9₺ (tetik gelmeden alma) · ana trend düşüş` + (i === 11 ? " YEOTK" : "")).join("\n\n");
  const F2 = feedTut("🎯 TAKİP LİSTESİ · 13:38\n\n" + L); const x = F2[F2.length - 1];
  ok(L.length > 1500 && x.body.includes("YEOTK") && x.body.length <= 4000, "akış uzun mesajı kesmez: 12 hisselik takip listesi tam (YEOTK dahil)");
  const U = feedTut("UZUN\n" + ("satır 1234567890\n").repeat(400)); const y = U[U.length - 1];
  ok(y.body.length <= 4000 && y.body.endsWith("\n…") && /satır 1234567890\n…$/.test(y.body), "4000 üstü satır sınırında kesilir, … ile biter"); }
console.log(fail ? `✗ ${fail} hata` : "✓ bildirim akışı testleri geçti · akış uzun mesajı kesmez"); process.exit(fail ? 1 : 0);

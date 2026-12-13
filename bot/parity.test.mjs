// 🔗 SİTE = TELEGRAM EŞLİK TESTİ (2026-12-08, ABD parity.test'in BIST karşılığı): bot'un ürettiği HER mesaj başlığı burada bir yere bağlı olmalı.
// Değer: sitede o bölümü bulan metin (bot.html'de geçmeli) ya da gerekçeli istisna: "komut:" (yalnız Telegram komutu yanıtı) · "kişisel:" (kendi portföyün/alarmın)
// · "zarf:" (başka mesajları taşıyan kap) · "kayıt:" (Telegram'a gitmeyen günlük satırı) · "eksik:" (otomatik gidiyor ama sitede YOK → raporda uyarı).
// Yeni başlık eklenip buraya yazılmazsa test KIRMIZI: site ile Telegram'ın ayrışması sessiz kalmaz.
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
const R = botKaynak(), B = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
const S = id => `sec("${id}"`;
export const ESLIK = {
  "📈 VİOP ENDEKS ÖNERİSİ": S("viop"), "📈 VİOP": S("viop"), "⚡ ÇOK KISA VADE (5": S("viop"),
  "🦅 EAGLE EYE": S("al"), "🔴 SAT": S("sat"), "🔔 YENİ AL SİNYALİ": S("al"),
  "🟢 T3 AL": S("mcp"), "🏦 BORSA MCP ÖNERİLERİ": S("mcp"),
  "🩺 SİSTEM UYARISI": S("saglik"), "⛔ VERİ BAYAT": "sc.stale", "⚠ EAGLE EYE": S("saglik"),
  "🆚 ENDEKS KIYASI (": "d.bench", "🌪 VIX": "sc.vixNote",
  "🆕 AI TRADER": S("trader"), "📊 AI TRADER": S("trader"),
  "🏆 STRATEJİ LİGİ (": S("lig"), "🥇 DEĞERLİ METALLER": S("metal"), "📅 TAKVİM (30": S("takvim"), "📅 7 GÜNLÜK TAKVİM": S("takvim"),
  "🎯 TAKİP LİSTESİ": S("takip"), "🎯 TETİK": S("takip"),
  "🛑 MODEL PORTFÖY STOP": S("model"), "💼 MODEL PORTFÖY": S("model"),
  "🎨 TEMALAR (1": S("temalar"), "🎨 TEMALAR": S("temalar"), "🌅 GÜNÜN TEMALARI": S("temalar"), "🚀 GÜNÜN HAREKETLİLERİ": S("hareket"),
  "🔴 200 HMA TEYİTLİ AŞAĞI KIRILIM": S("wma"), "🔴 200 HMA AŞAĞI KIRILDI (": S("wma"), "🟢 200 HMA KIRILIMI TEYİT ETTİ (2": S("wma"), "🟡 200 HMA": S("wma"),
  "🟢 200 HMA KIRILIM SONRASI GERİ ÇEKİLME": S("wma"), "🔔 200 HMA YUKARI KIRILIM": S("wma"), "🧭 200 HMA": S("wma"),
  "📐 ELLIOTT / FORMASYONLAR (": S("ew"), "⚡ KISA VADE AL (1": S("kisa"), "🔄 ENDEKS DÖNÜŞÜ (": "Endeks dönüş günü",
  "✅ MA20": S("ma20"), "✅ MA20 LİMİT DOLDU": S("ma20"),
  "🏆 VADEYE GÖRE EN İYİLER (5": "d.vade", "🛰 RİSK RADARI": S("radar"),
  "📅 HAFTALIK KARNE": S("karne"), "📌 MA20": S("karne"), "🔄 RSI2": S("karne"), "📒 KARNE (": S("karne"),
  "🌅 AÇILIŞ ÖNCESİ": S("pre"),
  "🗂 SON 90 DK": "zarf: 90 dk kuyruğu, içindeki türler ayrı eşlenir", "🌇 GÜN SONU ÖZETİ": "zarf: gün sonu, içindeki bölümler ayrı eşlenir",
  "⚠ MCP": "kayıt: önbellek günlüğü (Telegram'a gitmez)",
  "⚡ ANLIK UYARI": "kişisel: fiyat alarmı / portföy stop", "🔔 ALARMLAR": "kişisel: /alarm", "💼 PORTFÖYÜM": "kişisel: /portfoy", "⚠ PORTFÖY UYARISI": "kişisel: portföy",
  "📅 HAFTALIK": "kişisel: portföy vadesi", "📅 2 HAFTA": "kişisel: portföy vadesi", "🗓 AYLIK": "kişisel: portföy vadesi", "📆 3 AYLIK": "kişisel: portföy vadesi", "🧾 KARNEM (": "kişisel: /karnem",
  "📊 PERFORMANS": "komut: /performans", "🔧 AI TEST": "komut: /aitest", "📑 VADELİ POZİSYONLAR": "komut: /vadeli", "🎟 VARANTLAR": "komut: /varant", "✅ EAGLE EYE": "komut: /bildirim",
  "📊 PİYASA": "komut: /piyasa", "📈 ENDEKSLER": "komut: /endeks", "🏷 ETİKET KURALLARI": "komut: /kural", "🔎 HİSSE ÖNERİSİ": "komut: /hisse", "⚪ BEKLE": "komut: /hisse", "🦾 KOMUTLAR": "komut: /start",
  "🟡 KURAL KANITLANDI": '["kural","🟡 KURAL ONAY BEKLİYOR"', "🚦 CANLI KURAL AÇILDI": '["canli","🚦 CANLI KURAL"',
  "🦾 GÜNLÜK AI YORUM": '["ai","🦾 GÜNLÜK AI YORUM"', "📆 HAFTALIK ÖZET (": '["hafta","📆 HAFTALIK ÖZET"', "📅 TUTUŞ LİSTESİ": '["tutus","📅 TUTUŞ LİSTESİ"',
};
export function basliklar(src) {   // "EMOJİ BÜYÜK HARF…" mesaj başlıkları
  const re = /[`"]((?:\p{Extended_Pictographic}️?)+) ?([A-ZÇĞİÖŞÜ0-9][A-ZÇĞİÖŞÜ0-9 \-\/()]{3,40})/gu, m = new Set(); let x;
  while ((x = re.exec(src))) m.add((x[1] + " " + x[2].trim()).replace(/\s+/g, " ")); return [...m];
}
if (import.meta.url === `file://${process.argv[1]}`) {
  let fail = 0; const ok = (c, msg) => { console.log((c ? "  ✓ " : "  ✗ ") + msg); if (!c) fail++; };
  const H = basliklar(R), yok = H.filter(h => !(h in ESLIK)), eski = Object.keys(ESLIK).filter(k => !H.includes(k));
  ok(!yok.length, `bot'un her mesaj başlığı eşlik tablosunda (${H.length})` + (yok.length ? " · YENİ: " + yok.join(" | ") : ""));
  ok(!eski.length, "tabloda bot'ta olmayan eski başlık yok" + (eski.length ? " · " + eski.join(" | ") : ""));
  const site = Object.entries(ESLIK).filter(([, v]) => !/^(komut|kişisel|zarf|kayıt|eksik):/.test(v)), kayip = site.filter(([, v]) => !B.includes(v));
  ok(!kayip.length, `sitede karşılığı olan ${site.length} tür sitede bulunuyor` + (kayip.length ? " · YOK: " + kayip.map(([k, v]) => k + " → " + v).join(" | ") : ""));
  ok(/siteSave\(\{ pre: \{ d, m: L\.slice\(1\)\.join/.test(R) && /d\.pre\.d===new Date\(Date\.now\(\)\+108e5\)/.test(B), "🌅 açılış öncesi: Telegram metninin aynısı siteye, yalnız o gün");
  const { istekOzet, istekSatir } = await import("./run.mjs"), io = istekOzet('{"id":1,"durum":"onay"}\n{"id":2,"durum":"tamam"}\n{"id":3,"durum":"teslim"}\n{"id":4,"durum":"acik"}\n{"id":5,"durum":"iptal"}');
  ok(io.onay === 1 && io.teslim === 2 && io.acik === 1 && /✅ 1 onaylı · 🟡 2 onayını bekliyor · ⏳ 1 yapılıyor/.test(istekSatir(io)), "📋 istek özeti: eski 'tamam' teslim sayılır (onay yalnız kullanıcıdan)");
  ok(/const io = istekOzet\(\); if \(io\) m \+= /.test(R) && /istek: istekOzet\(\) \|\| undefined/.test(R) && /d\.istek\?'<div class="row"><span class="lv">📋 İstekler: ✅ '/.test(B), "📋 istek uyumu /durum + site sağlık kartında aynı satır");
  const { siteMsgTut } = await import("./run.mjs"), sm = siteMsgTut("📅 TUTUŞ LİSTESİ — a\nTHYAO"); siteMsgTut("💼 PORTFÖYÜM\nx"); siteMsgTut("⚠ PORTFÖY UYARISI x");
  ok(sm.tutus?.m.startsWith("📅 TUTUŞ") && Object.keys(sm).length === 1, "📨 5 mesajın son metni siteye; kişisel mesaj (portföy) GİRMEZ");
  ok(/if \(Object\.keys\(_siteMsg\)\.length\) cur\.msg = \{ \.\.\.\(cur\.msg \|\| \{\}\), \.\.\._siteMsg \}/.test(R) && /function qMsg\(st, title, text\) \{ if \(!st\) return sendTG\(text\); siteMsgTut\(text\);/.test(R), "📨 kuyruk + doğrudan gönderim yakalanır, site birleştirir (eski metin silinmez)");
  const eks = Object.entries(ESLIK).filter(([, v]) => v.startsWith("eksik:"));
  if (eks.length) console.log("  ⚠ sitede olmayan otomatik mesaj: " + eks.map(([k]) => k).join(" · "));
  console.log(fail ? `✗ ${fail} hata` : "✓ eşlik testi geçti"); process.exit(fail ? 1 : 0);
}

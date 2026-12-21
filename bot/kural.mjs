// 🚦 CANLI KURAL KAPISI (2026-12-13, abd-bot bot/kural.mjs düzeni)
// Haftalık ölçüm (tools/kapi-olc.mjs, .github/workflows/kapi-research.yml) her canlı bayrağın KAPALI hâlini tabanla (B = bugünkü canlı) kıyaslar.
//   kapalı hâli kapıdan ✓ geçerse (bayrağı kapatmak daha iyi) → kanıt DÜŞTÜ · ✗ (kapatmak kötü) → TUTUYOR · ≈ → BELİRSİZ · sonuç yok → ÖLÇÜLEMEDİ.
// Sonuç ana gist'te eagle_kapi.json. Bot bu dosyaya göre canlı cfg'yi kurar; ölçülemeyen ya da belirsiz kanıt canlı kuralı DÜŞÜRMEZ (yalnız olumlu ters kanıt düşürür).
export const KAPI = { FILE: "eagle_kapi.json", V: 1, ESKI: 21, PARCA: 6 };   // PARCA: bir koşuda ölçülen kural (#332: 12 kural 5 saati aştı; 6 ≈ 3,5 saat, her kural 2 haftada bir)   // gün: bundan eski kapı sonucu bilgi sayılmaz (canlı onaylı kalır)
// canlı bayrak (bayraklar.json "sen") → kapalı hâlinin simülatör senaryosu (bot/portfolio-sim.mjs SCEN)
export const TERS = { RR3: "RR0", SKER: "SKER0", KP: "KP0", SOG0: "SOG1", GG0: "GEC0", SEK: "SEK0", GARCH: "GARCH0", ONAY: "ONAY0", SAVYOK: "SAVVAR", FREN1: "FREN2", BE05: "BE2P", VKISA: "VKISA0", VTEM: "VTEM0" };
export const kanitOf = sonuc => { const k = String(sonuc || "").trim()[0]; return k === "✓" ? "dustu" : k === "✗" ? "tutuyor" : k === "≈" ? "belirsiz" : "olculemedi"; };
export const KANIT_AD = { tutuyor: "✅ kanıt tutuyor", belirsiz: "≈ belirsiz", dustu: "⛔ kanıt düştü", olculemedi: "⚠ ölçülemedi", olculmuyor: "ℹ️ ölçülmüyor (motor değişikliği)" };
// kural defterine bu koşuda eklenen kayıtlardan kapı dosyası: her canlı bayrak için kapalı hâlinin sonucu
export function kapiDosya(acik, yeni, { d, sha = null, run = null, pencere = null } = {}) {
  const by = new Map((yeni || []).map(k => [String(k.ad || "").replace(/^sim: /, ""), k])), kurallar = {};
  for (const b of acik || []) { const t = TERS[b.sen];
    if (!t) { kurallar[b.sen] = { bayrak: b.bayrak, ters: null, kanit: "olculmuyor" }; continue; }
    const k = by.get(t); kurallar[b.sen] = { bayrak: b.bayrak, ters: t, kanit: kanitOf(k?.sonuc), sonuc: k?.sonuc || null, kapi: k?.kapi || null, bh: k?.bh ?? null, p: k?.p ?? null }; }
  return { v: KAPI.V, d, sha, run, pencere: pencere || (yeni || [])[0]?.pencere || null, kurallar };
}
export const kapiMetni = K => ["SONUÇ (canlı kural kapısı: bayrağın kapalı hâli ↔ bugünkü canlı taban)", ...Object.entries(K.kurallar || {}).map(([s, r]) =>
  `${KANIT_AD[r.kanit] || r.kanit} · ${s} (${r.bayrak}${r.ters ? `, kapalı hâli ${r.ters}` : ""}${r.d && r.d !== K.d ? `, ölçüm ${r.d}` : ""})${r.sonuc ? `: ${r.sonuc.slice(0, 160)}` : ""}`)].join("\n");

// 🔐 KULLANICI ONAYLI CANLI BAYRAKLAR (AGENTS.md "canlıya yalnız kullanıcı onayıyla"; model kendi başına canlıya almaz).
// Kullanıcının sohbette açıkça onayladığı bayraklar (tarih · söz · istek). Listede OLMAYAN yeni bayrak bayraklar.json'a girse de 🔔 ONAY BEKLER → /kural SEN ac.
// Hepsi /kural SEN kapat ile düşer; haftalık kapıda kanıt düşerse (kapalı hâli ✓) kendiliğinden canlıdan çıkar, kanıt dönerse geri girer. Listeye ekleme = kullanıcı kararı.
export const ONAYLI = { RR3: "2026-12-07 'canlıya al' (#134)", SKER: "2026-12-07 '1 evet' (#142)", KP: "2026-12-08 '1-2-3 yap' (#157)", S1: "2026-12-08 'devamı canlıya al'",
  SOG0: "2026-12-12 'ben sana soğumayı kaldır diyorum'", GG0: "2026-12-12 'önerini yapabilirsin'",
  SEK: "2026-12-13 01:53 'SEK sonucu gayet iyi canlıya al' + 2026-12-13 'evet, söyle' (açık kalsın, ℹ kanıt zayıf)",
  GARCH: "2026-12-14 'beklerken GARCH canlıya alınsın kapının amk' (kapı ✗ deflated Sharpe %45 bilerek, ℹ kanıt zayıf, #301)",
  STG2: "2026-12-15 'stg2yi hisse tara ve traderda canlıya al' (#304 kapı ✗, 9 yıl 4/10 bilerek, ℹ kanıt zayıf, #308)",
  ONAY: "2026-12-18 'hisse tara onayını ekle' (#315 ölçümü hisse bazında ✗, portföy kapısı ✗ bilerek, ℹ kanıt zayıf, #316)",
  SAVYOK: "2026-12-18 'botun savunmasını kaldır' (bütün hâli ölçülmeden, kullanıcı kararı, ℹ kanıt zayıf, #317)",
  FREN1: "2026-12-20 '%1 (evet 2 değil) günlük fren canlıya al. hemen' (önce %2: 2026-12-18 #319; ölçülmeden, kullanıcı kararı, #332)",
  BE05: "2026-12-21 'BE05 canlıya al' (deney ≈: getiri +49,43 / B +46,27, son test eşit, olasılık %81; #334)",
  VKISA: "2026-12-18 'viop short da açabilir. bunda bir engel yok' (ölçülmeden, kullanıcı kararı, ℹ kanıt zayıf, #319)",
  VTEM: "2026-12-20 'Evet, canlıya al' (VİOP uzun teminat kapanışı %90; 9 yıl ✓, 12 ay ≈ bilerek, ℹ kanıt zayıf, #320)" };
// ℹ KANIT ZAYIF: kullanıcı onaylı, ölçüm kapısını geçmemiş (kapatılmaz, canlı izlenir; karar kuralı bayraklar.json kaydında)
export const ZAYIF = { SEK: "12 ay kapı ✗ (p 0,23, BH ✗, DSR %7) · 9 yılda fark yok: açık ve kapalı toplam aynı (+146,8), kapalı hâli 10 yılın 3'ünde önde", STG2: "12 ay ≈ (p 0,53, BH ✗, DSR %0,8) · 9 yıl 4/10, faiz hariç toplam tabanın altında · ilk ölçüm", ONAY: "hisse bazında ✗ (10 g: 15 dk −0,64, saatlik 2 yıl −0,56 puan) · 12 ay portföy ≈ (p 0,19, DSR %3) · ilk ölçüm", SAVYOK: "beş etkinin birlikte kaldırılması ölçülmedi · yalnız kurulum kısıtının kaldırılması (BMN, 2026-12-11) 12 ayda ✗", BE05: "≈ 12 ay: toplam ve net ✓, son %40 test eşit (+8,50 / +8,53), DD +0,3 puan, B'yi geçme olasılığı %81 (p 0,19)", FREN1: "ölçülmeden açıldı; 12 ayda %2 ile %3 arasında hiçbir işlem değişmemişti (fren o eşiklerde hiç devreye girmedi), %1 ilk kez ölçülecek", VKISA: "portföyde +1,4 / +1,6 puan ve daha küçük düşüş (2026-12-20), şanstan ayrılmadı · hisse bazında günlük SAT 10 günde XU100'e göre 2,28 puan geride (haftalık ölçüm, plasebo %100)", VTEM: "12 ay ≈ (p 0,12, BH ✗, DSR %6) · 9 yıl ✓ 7/10 · ilk ölçüm (kısa pozisyon yokken)" };
const obj = x => (x && typeof x === "object" ? x : null), gun = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
// kapı sonucu taze mi (KAPI.ESKI gün) · eskiyse bilgi sayılmaz
export const kapiTaze = (kapi, now = new Date()) => !!obj(kapi)?.d && gun(kapi.d, now.toISOString().slice(0, 10)) <= KAPI.ESKI;
// parçalı kapı (#332): her koşu en çok KAPI.PARCA kural ölçer, kalanın son sonucu kendi tarihiyle (r.d) korunur → tazelik kural başına
const kTaze = (kapi, r, now) => { const d = r?.d || obj(kapi)?.d; return !!d && gun(d, now.toISOString().slice(0, 10)) <= KAPI.ESKI; };
export const kapiKurallar = (kapi, now = new Date()) => Object.fromEntries(Object.entries(obj(kapi)?.kurallar || {}).filter(([, r]) => kTaze(kapi, r, now)));
// bu koşuda ölçülecekler: ölçülebilen canlı bayraklardan sonucu en eski (hiç yoksa en önce) olan n tanesi; eşitlikte bayraklar.json sırası
export function kapiSec(acik, eski, n = KAPI.PARCA) { const E = obj(eski)?.kurallar || {}, t = s => (E[s]?.kanit && E[s].kanit !== "olculemedi" ? E[s].d || obj(eski)?.d || "" : "");
  return (acik || []).filter(b => TERS[b.sen]).map((b, i) => [b.sen, t(b.sen), i]).sort((x, y) => x[1].localeCompare(y[1]) || x[2] - y[2]).slice(0, n).map(x => x[0]); }
// yeni ölçülenler bugünün tarihiyle, ölçülmeyenler eski kayıtla (tarihi yoksa eski dosyanın tarihi); canlıdan çıkan bayrak düşer
export function kapiBirles(acik, yeni, eski, olculen) { const E = obj(eski)?.kurallar || {}, O = new Set(olculen), kurallar = {};
  for (const b of acik || []) { const s = b.sen;
    kurallar[s] = O.has(s) || !TERS[s] ? { ...yeni.kurallar[s], ...(O.has(s) ? { d: yeni.d } : {}) } : E[s] ? { ...E[s], d: E[s].d || obj(eski)?.d || null } : { bayrak: b.bayrak, ters: TERS[s], kanit: "olculemedi", sonuc: null, d: null }; }
  return { ...yeni, parca: [...O], kurallar }; }
// her bayrağın durumu: canli · bekliyor (onay yok) · kapali (/kural kapat) · dustu (kapıda kanıt düştü)
export function bayrakDurumlar(B, kapi, st, now = new Date()) { const K = kapiKurallar(kapi, now), S = obj(st) || {}, on = new Set(S.bayrakOn || []), off = new Set(S.bayrakOff || []);
  return (obj(B)?.acik || []).map(b => { const kanit = K[b.sen]?.kanit || (TERS[b.sen] ? "olculemedi" : "olculmuyor");
    const durum = off.has(b.sen) ? "kapali" : !(b.sen in ONAYLI) && !on.has(b.sen) ? "bekliyor" : kanit === "dustu" ? "dustu" : "canli";
    /* ℹ KANIT ZAYIF (A3, 2026-12-13): canlı ama taze kapıda kapalı hâli tabanı açıkça kaybetmiyor (≈ / ölçülemedi / geçersiz) → kapanmaz, etiketlenir, karne izler; karar kullanıcının */
    const zayif = durum === "canli" && (!!ZAYIF[b.sen] || (b.sen in K && kanit !== "tutuyor"));
    return { sen: b.sen, bayrak: b.bayrak, deger: b.deger ?? true, durum, kanit, zayif, onay: ONAYLI[b.sen] || (on.has(b.sen) ? "/kural ac" : null), sonuc: K[b.sen]?.sonuc || null }; }); }
export const canliFlags = (B, kapi = null, st = null, now = new Date()) => Object.fromEntries(bayrakDurumlar(B, kapi, st, now).filter(x => x.durum === "canli").map(x => [x.bayrak, x.deger]));
// durum değişince bir kez bildir (düştü / geri döndü / onay bekliyor) · ilk koşuda yalnız bekliyor + düştü
export function kuralBildir(st, B, kapi, now = new Date()) { const D = bayrakDurumlar(B, kapi, st, now), eski = st.bayrakDurum || {}, out = [];
  for (const x of D) { const o = eski[x.sen]; if (o === x.durum) continue;
    if (x.durum === "dustu") out.push(`⛔ CANLI KURAL DÜŞTÜ: ${x.sen} (${x.bayrak})\nHaftalık kapı: bayrağın kapalı hâli canlı tabanı kapıdan geçerek yendi${x.sonuc ? ` (${x.sonuc.slice(0, 120)})` : ""}.\nEagle Trader bu kuralı uygulamıyor; kanıt dönerse kendiliğinden geri girer. Kalıcı kapatmak: /kural ${x.sen} kapat`);
    else if (x.durum === "bekliyor") out.push(`🔔 Yeni kural onayın bekliyor: ${x.sen} (${x.bayrak})\nOnaylamazsan canlıya geçmez. ✅ Canlıya al: /kural ${x.sen} ac · ⛔ Alma: /kural ${x.sen} kapat`);
    else if (x.durum === "canli" && o === "dustu") out.push(`✅ ${x.sen} yeniden canlı: haftalık kapıda kanıt döndü`); }
  st.bayrakDurum = Object.fromEntries(D.map(x => [x.sen, x.durum])); return out; }
// /kural SEN ac|kapat (yalnız bayraklar.json'daki "sen" kodları) · liste satırları
export const bayrakKodu = (B, kod) => (obj(B)?.acik || []).find(b => b.sen.toLocaleLowerCase("tr") === String(kod || "").toLocaleLowerCase("tr"))?.sen || null;
export function bayrakKomut(st, B, kod, ne) { const s = bayrakKodu(B, kod); if (!s || !/^(ac|aç|kapat)$/i.test(ne || "")) return null;
  const on = new Set(st.bayrakOn || []), off = new Set(st.bayrakOff || []), kapat = /^kapat$/i.test(ne);
  if (kapat) { off.add(s); on.delete(s); } else { off.delete(s); on.add(s); }
  st.bayrakOn = [...on]; st.bayrakOff = [...off];
  return kapat ? `⛔ ${s} kapatıldı: Eagle Trader uygulamaz, haftalık kapı ölçmeye devam eder · geri açmak: /kural ${s} ac` : `✅ ${s} onaylandı: haftalık kapıda kanıt sürdükçe canlı (kanıt düşerse kendiliğinden çıkar)`; }
const DA = { canli: "✅", bekliyor: "🔔", kapali: "⛔", dustu: "↩️" };
export const kuralListe = (st, B, kapi, now = new Date()) => ["🚦 CANLI BAYRAKLAR (✅ canlı · 🔔 onayın bekleniyor · ↩️ kapıda kanıt düştü · ⛔ kapalı)",
  ...bayrakDurumlar(B, kapi, st, now).map(x => `${DA[x.durum]} ${x.sen} (${x.bayrak}) · ${KANIT_AD[x.kanit] || x.kanit}${x.zayif ? ` · ℹ kanıt zayıf${ZAYIF[x.sen] ? ": " + ZAYIF[x.sen] : " (kapalı hâli tabanı açıkça kaybetmiyor; kapanmaz, karne izler)"}` : ""}${x.onay ? ` · onay ${x.onay}` : ""}`),
  kapiTaze(kapi, now) ? `kapı ${obj(kapi).d} · commit ${obj(kapi).sha || "?"}` : "kapı sonucu yok ya da eski (21 günden eski): onaylı kurallar canlı kalır"].join("\n");

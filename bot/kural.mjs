// 🚦 CANLI KURAL KAPISI (2026-12-13, abd-bot bot/kural.mjs düzeni)
// Haftalık ölçüm (tools/kapi-olc.mjs, .github/workflows/kapi-research.yml) her canlı bayrağın KAPALI hâlini tabanla (B = bugünkü canlı) kıyaslar.
//   kapalı hâli kapıdan ✓ geçerse (bayrağı kapatmak daha iyi) → kanıt DÜŞTÜ · ✗ (kapatmak kötü) → TUTUYOR · ≈ → BELİRSİZ · sonuç yok → ÖLÇÜLEMEDİ.
// Sonuç ana gist'te eagle_kapi.json. Bot bu dosyaya göre canlı cfg'yi kurar; ölçülemeyen ya da belirsiz kanıt canlı kuralı DÜŞÜRMEZ (yalnız olumlu ters kanıt düşürür).
export const KAPI = { FILE: "eagle_kapi.json", V: 1, ESKI: 21 };   // gün: bundan eski kapı sonucu bilgi sayılmaz (canlı onaylı kalır)
// canlı bayrak (bayraklar.json "sen") → kapalı hâlinin simülatör senaryosu (bot/portfolio-sim.mjs SCEN)
export const TERS = { RR3: "RR0", SKER: "SKER0", KP: "KP0", SOG0: "SOG1", GG0: "GEC0" };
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
  `${KANIT_AD[r.kanit] || r.kanit} · ${s} (${r.bayrak}${r.ters ? `, kapalı hâli ${r.ters}` : ""})${r.sonuc ? `: ${r.sonuc.slice(0, 160)}` : ""}`)].join("\n");

// Yeni trader asistanı, risk/korelasyon ve gölge sinyal yardımcıları (BIST).
// Tüm sinyal/rejim işlevleri saf ve gölge amaçlıdır; canlı alım-satım kararını kendiliğinden değiştirmez.

const retsOf = (rows, win) => {
  const c = (rows || []).filter(b => b?.close > 0).slice(-(win + 1)).map(b => b.close);
  const r = []; for (let i = 1; i < c.length; i++) r.push(c[i] / c[i - 1] - 1);
  return r;
};
const pearson = (a, b) => {
  const n = Math.min(a.length, b.length); if (n < 15) return null;
  const x = a.slice(-n), y = b.slice(-n);
  const mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { const vx = x[i] - mx, vy = y[i] - my; num += vx * vy; dx += vx * vx; dy += vy * vy; }
  return dx > 0 && dy > 0 ? +(num / Math.sqrt(dx * dy)).toFixed(3) : null;
};

// 1) Gece TUR ETF + ABD kapanışı → BIST açılış rejimi (gölge skor)
export function geceRejim({ tur = null, spy = null, vix = null, usdtry = null } = {}) {
  let puan = 0;
  if (tur != null) puan += tur >= 1 ? 2 : tur <= -1 ? -2 : tur > 0 ? 1 : tur < 0 ? -1 : 0;
  if (spy != null) puan += spy >= 0.7 ? 1 : spy <= -0.7 ? -1 : 0;
  if (vix != null) puan += vix >= 25 ? -2 : vix >= 20 ? -1 : vix <= 14 ? 1 : 0;
  if (usdtry != null) puan += usdtry >= 0.8 ? -1 : 0;
  const durum = puan >= 2 ? "pozitif" : puan <= -2 ? "temkin" : "nötr";
  const fmt = (k, v, u = "%") => (v == null ? null : `${k} ${v >= 0 && u === "%" ? "+" : ""}${v.toFixed(2)}${u}`);
  const ozet = [fmt("TUR", tur), fmt("SPY", spy), vix != null ? `VIX ${vix.toFixed(1)}` : null, fmt("USDTRY", usdtry)].filter(Boolean).join(" · ");
  return { puan, durum, ozet: ozet ? `${durum} (${ozet})` : "veri yok" };
}
export async function fetchGeceRejim(f = fetch) {
  const chg = async sym => {
    try {
      const r = await f(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=1d`, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0" } });
      if (!r.ok) return null;
      const c = ((await r.json())?.chart?.result?.[0]?.indicators?.quote?.[0]?.close || []).filter(v => v > 0);
      if (sym === "^VIX") return c.length ? c.at(-1) : null;
      return c.length >= 2 ? (c.at(-1) / c.at(-2) - 1) * 100 : null;
    } catch { return null; }
  };
  const [tur, spy, vix, usdtry] = await Promise.all(["TUR", "SPY", "^VIX", "TRY=X"].map(chg));
  return geceRejim({ tur, spy, vix, usdtry });
}

// 2) Portföy korelasyon freni (gölge/ölçüm)
export function portKorelasyon(symRows, openRowsMap, { win = 60, esik = 0.75 } = {}) {
  const r0 = retsOf(symRows, win); if (r0.length < 15) return null;
  const list = [];
  for (const [sym, rows] of Object.entries(openRowsMap || {})) {
    const c = pearson(r0, retsOf(rows, win));
    if (c != null) list.push({ sym, c });
  }
  if (!list.length) return null;
  list.sort((a, b) => b.c - a.c);
  const ort = +(list.reduce((s, x) => s + x.c, 0) / list.length).toFixed(3);
  return { n: list.length, ort, max: list[0].c, enYakin: list[0].sym, uyari: ort > esik, carpan: ort > esik ? 0.5 : 1 };
}

// 3) RS 52H erken kırılım gölge etiketi (Hisse / XU100)
export function rsZirve52(rows, xuRows, win = 252) {
  const n = Math.min(rows?.length || 0, xuRows?.length || 0); if (n < 60) return null;
  const a = rows.slice(-Math.min(n, win)), b = xuRows.slice(-Math.min(n, win));
  const m = Math.min(a.length, b.length), rs = [];
  for (let i = 0; i < m; i++) if (a[i]?.close > 0 && b[i]?.close > 0) rs.push(a[i].close / b[i].close);
  if (rs.length < 60) return null;
  const rsSon = rs.at(-1), rsMaxOnceki = Math.max(...rs.slice(0, -1));
  const pxSon = a.at(-1).close, pxMaxOnceki = Math.max(...a.slice(0, -1).map(x => x.high || x.close));
  const uzak = +((pxSon / pxMaxOnceki - 1) * 100).toFixed(2);
  return { kirilim: rsSon > rsMaxOnceki && pxSon < pxMaxOnceki, rsYeni: rsSon > rsMaxOnceki, fiyatZirveUzak: uzak };
}

// 4) BIST PEAD gölge etiketi (bilanço/haber boşluğu ≥ %4 + hacim ≥ 3× + yeşil kapanış)
export function bistPead(rows, { minGap = 0.04, minVol = 3 } = {}) {
  if (!Array.isArray(rows) || rows.length < 22) return null;
  const cur = rows.at(-1), prev = rows.at(-2), v20 = rows.slice(-21, -1).reduce((s, x) => s + (x.volume || 0), 0) / 20;
  if (!(prev?.close > 0 && cur?.open > 0 && cur?.close > 0 && v20 > 0)) return null;
  const gap = cur.open / prev.close - 1, volX = (cur.volume || 0) / v20;
  return { pead: gap >= minGap && volX >= minVol && cur.close >= cur.open, gap: +(gap * 100).toFixed(2), volX: +volX.toFixed(2) };
}

// 5) /hesap SEMBOL GİRİŞ STOP [RİSK%] — pozisyon boyutlayıcı
export function hesapKomut(args, equity = 500000, viopSet = new Set()) {
  const [sym0, g0, s0, r0] = String(args || "").trim().split(/\s+/);
  const sym = (sym0 || "").toUpperCase().replace(/\.IS$/, ""), g = +String(g0 || "").replace(",", "."), s = +String(s0 || "").replace(",", ".");
  const riskPct = r0 ? Math.min(5, Math.max(0.1, +String(r0).replace(",", "."))) : 1;
  if (!sym || !(g > 0) || !(s > 0) || s >= g) return "Kullanım: /hesap THYAO 340 325 [risk%]\n(AL için stop < giriş olmalı; varsayılan risk %1)";
  const eq = equity > 0 ? equity : 500000, riskTl = eq * (riskPct / 100), diff = g - s;
  const lot = Math.floor(riskTl / diff), tutar = lot * g, pay = (tutar / eq) * 100;
  const viopN = viopSet?.has?.(sym) ? Math.floor((eq * 0.005) / (diff * 100)) : 0;
  return [
    `🧮 POZİSYON HESABI · ${sym}`,
    `Giriş ${g}₺ · Stop ${s}₺ (mesafe −%${((diff / g) * 100).toFixed(1)})`,
    `Risk %${riskPct} (${Math.round(riskTl).toLocaleString("tr-TR")}₺) → ${lot} lot · ${Math.round(tutar).toLocaleString("tr-TR")}₺ (portföy %${pay.toFixed(1)})`,
    `Hedefler: 2R ${(g + 2 * diff).toFixed(2)}₺ · 3R ${(g + 3 * diff).toFixed(2)}₺` + (viopN > 0 ? `\n📑 VİOP (%0,5 risk): ${viopN} kontrat` : "")
  ].join("\n");
}

// 6) Seviyeye %1 kala ön bildirim
export function yaklasmaUyari(items, pxOf, esik = 0.01) {
  const out = [];
  for (const it of items || []) {
    const px = +pxOf?.(it.sym); if (!(px > 0) || !(it.seviye > 0)) continue;
    const f = Math.abs(px - it.seviye) / it.seviye;
    if (f > 0 && f <= esik) out.push({ sym: it.sym, tip: it.tip || "seviye", seviye: it.seviye, px, uzakPct: +(f * 100).toFixed(2), metin: `🔔 ${it.sym} ${it.tip || "seviye"} (${it.seviye}₺) yaklaştı: ${px}₺ (%${(f * 100).toFixed(2)})` });
  }
  return out;
}

// 7) Kişisel işlem günlüğü & disiplin karnesi
export const ETIKETLER = ["plan", "fomo", "erken", "haber"];
export function gunlukEkle(st, raw, today = new Date().toISOString().slice(0, 10)) {
  const p = String(raw || "").trim().split(/\s+/);
  const sym = (p[0] || "").toUpperCase().replace(/\.IS$/, ""), ret = +String(p[1] || "").replace(",", ".").replace("%", ""), tag = (p[2] || "plan").toLowerCase().replace(/^#/, "");
  if (!sym || !Number.isFinite(ret) || !ETIKETLER.includes(tag)) return `Kullanım: /gunluk ekle THYAO +3.2 plan\nEtiketler: ${ETIKETLER.join(", ")}`;
  st.gunluk = [...(st.gunluk || []), { d: today, sym, ret: +ret.toFixed(2), tag }].slice(-500);
  return `📓 Kaydedildi: ${sym} ${ret >= 0 ? "+" : ""}${ret.toFixed(2)}% (#${tag})`;
}
export function gunlukKarne(st) {
  const L = st?.gunluk || []; if (!L.length) return "📓 Günlük boş. Ekle: /gunluk ekle THYAO +3.2 plan (etiketler: plan, fomo, erken, haber)";
  const by = {}; for (const x of L) { (by[x.tag] ||= []).push(x.ret); }
  const sat = Object.entries(by).map(([k, a]) => {
    const win = Math.round(a.filter(v => v > 0).length / a.length * 100);
    const ort = a.reduce((s, v) => s + v, 0) / a.length;
    return `• #${k}: ${a.length} işlem · isabet %${win} · ort ${ort >= 0 ? "+" : ""}${ort.toFixed(2)}%`;
  });
  return [`📓 İŞLEM GÜNLÜĞÜ (${L.length} kayıt)`, ...sat].join("\n");
}

// 8) Aylık özet (işlem kârı ↔ faiz + otopsi)
export function aylikBirlesikOzet({ ay, islem = 0, faiz = 0, xu = null, otopsi = null } = {}) {
  return [
    `📅 AYLIK ÖZET · ${ay || ""}`,
    `🇹🇷 Eagle Trader: işlem ${islem >= 0 ? "+" : "−"}${Math.abs(Math.round(islem)).toLocaleString("tr-TR")}₺ · nakit faizi +${Math.round(faiz).toLocaleString("tr-TR")}₺` + (xu != null ? ` · XU100 ${xu >= 0 ? "+" : ""}${xu.toFixed(1)}%` : ""),
    otopsi || ""
  ].filter(Boolean).join("\n");
}

// 9) Tek sabah brifingi (09:15 TSİ)
export function sabahBrifing({ rejim, gece, acikRisk, makro, kararlar = [] } = {}) {
  const hazir = kararlar.filter(k => k.hazir);
  return [
    "☀️ SABAH BRİFİNGİ (BIST)",
    rejim ? `🌐 Rejim: ${rejim}` : "",
    gece?.ozet ? `🌙 Gece (TUR/ABD): ${gece.ozet}` : "",
    acikRisk ? `🛡️ Açık pozisyon: ${acikRisk}` : "",
    makro?.length ? `📅 Bugün makro: ${makro.join(" · ")}` : "📅 Bugün kritik makro yok",
    hazir.length ? `🔔 Hazır karar (${hazir.length}): ${hazir.map(k => k.ad).join(" · ")}` : "🗓 Hazır bekleyen karar yok"
  ].filter(Boolean).join("\n");
}

// 10) /karar onayla|beklet kaydı
export function kararAksiyon(st, args, list, today = new Date().toISOString().slice(0, 10)) {
  const [act, id] = String(args || "").trim().split(/\s+/);
  if (!/^(onayla|beklet)$/i.test(act || "") || !id) return null;
  const k = (list || []).find(x => x.id === id); if (!k) return `Karar bulunamadı: ${id}`;
  st.kararDurum = { ...(st.kararDurum || {}), [id]: { durum: act.toLowerCase(), d: today } };
  return `${act.toLowerCase() === "onayla" ? "✅ Onay kaydedildi" : "⏸ Beklemeye alındı"}: ${k.ad} (${today})`;
}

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

// 10) /karar onayla|beklet kaydı + Telegram satır içi butonları
export function kararAksiyon(st, args, list, today = new Date().toISOString().slice(0, 10)) {
  const [act, id] = String(args || "").trim().split(/\s+/);
  if (!/^(onayla|beklet)$/i.test(act || "") || !id) return null;
  const k = (list || []).find(x => x.id === id); if (!k) return `Karar bulunamadı: ${id}`;
  st.kararDurum = { ...(st.kararDurum || {}), [id]: { durum: act.toLowerCase(), d: today } };
  return `${act.toLowerCase() === "onayla" ? "✅ Onay kaydedildi" : "⏸ Beklemeye alındı"}: ${k.ad} (${today})`;
}
export function kararButonlari(list) {
  const hazir = (list || []).filter(k => k.hazir && k.id).slice(0, 4);
  if (!hazir.length) return null;
  return { inline_keyboard: hazir.map(k => [
    { text: `✅ Onayla: ${String(k.ad || k.id).slice(0, 18)}`, callback_data: `karar:onayla:${k.id}`.slice(0, 64) },
    { text: `⏸ Beklet`, callback_data: `karar:beklet:${k.id}`.slice(0, 64) }
  ]) };
}

// 11) USD bazlı BIST 52H zirve + 60g RS (gölge: TL nominal yükselişini kur erimesinden ayırır)
export function usdRsZirve52(rows, usdRows, win = 252) {
  if (!Array.isArray(rows) || !Array.isArray(usdRows) || rows.length < 70 || usdRows.length < 70) return null;
  const um = new Map(usdRows.filter(x => x?.date && x.close > 0).map(x => [x.date, x.close]));
  const ratio = rows.filter(x => x?.date && x.close > 0 && um.has(x.date)).map(x => x.close / um.get(x.date));
  if (ratio.length < 65) return null;
  const sl = ratio.slice(-Math.min(win, ratio.length)), cur = sl.at(-1), prevHi = Math.max(...sl.slice(0, -1));
  const r60 = ratio.length > 60 ? (cur / ratio.at(-61) - 1) * 100 : null;
  return { usdZirve: cur > prevHi, usdRs60: r60 != null ? +r60.toFixed(1) : null, oran: +cur.toFixed(4) };
}

// 12) Hafta sonu BTC 48s şok köprüsü (gölge: Pazartesi açılışı risk-off baskısı)
export function haftaSonuBtcKoprusu(btcRows, esik = -0.06) {
  const c = (btcRows || []).filter(x => (x?.close ?? x?.c) > 0).map(x => x.close ?? x.c);
  if (c.length < 3) return null;
  const chg = c.at(-1) / c.at(-3) - 1;
  return { sok: chg <= esik, degisimPct: +(chg * 100).toFixed(2), metin: chg <= esik ? `⚠️ Hafta sonu BTC şoku (${(chg * 100).toFixed(1)}%) · açılışta temkin (bilgi)` : null };
}

// 13) Volatilite hedefli pozisyon çarpanı (gölge/ölçüm: 20g gerçekleşen portföy oynaklığı)
export function volHedefCarpan(equityLog, hedefVol = 0.18, win = 20) {
  const eq = (equityLog || []).map(x => +(x?.eq ?? x?.[1] ?? x)).filter(v => v > 0);
  if (eq.length < win + 1) return { carpan: 1, gercekVol: null };
  const sl = eq.slice(-(win + 1)), r = [];
  for (let i = 1; i < sl.length; i++) r.push(Math.log(sl[i] / sl[i - 1]));
  const m = r.reduce((s, v) => s + v, 0) / r.length;
  const v = Math.sqrt(r.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, r.length - 1)) * Math.sqrt(252);
  if (!(v > 0)) return { carpan: 1, gercekVol: 0 };
  const carpan = +Math.min(1, Math.max(0.35, hedefVol / v)).toFixed(2);
  return { carpan, gercekVol: +(v * 100).toFixed(1) };
}

// 14) Gerçek kayma (slippage) defteri (bps; pozitif = aleyhte kayma)
export function kaymaKaydet(st, { sym, sinyalPx, dolumPx, yon = 1, tarih = new Date().toISOString().slice(0, 10) } = {}) {
  if (!st || !sym || !(sinyalPx > 0) || !(dolumPx > 0)) return null;
  const bps = +((((dolumPx - sinyalPx) / sinyalPx) * (yon < 0 ? -1 : 1)) * 10000).toFixed(1);
  st.kayma = [...(st.kayma || []), { d: tarih, sym, bps }].slice(-400);
  return { d: tarih, sym, bps };
}
export function kaymaKarne(st, obj = false) {
  const L = st?.kayma || [];
  if (!L.length) return obj ? null : "📉 Kayma defteri boş (henüz kaydedilmiş dolum yok).";
  const ort = L.reduce((s, x) => s + x.bps, 0) / L.length;
  const son = L.slice(-30), ort30 = son.reduce((s, x) => s + x.bps, 0) / son.length;
  const kotu = [...L].sort((a, b) => b.bps - a.bps)[0];
  if (obj) return { n: L.length, ort: +ort.toFixed(1), ort30: +ort30.toFixed(1) };
  return `📉 KAYMA KARNESİ (${L.length} işlem)\nOrt. kayma: ${ort >= 0 ? "+" : ""}${ort.toFixed(1)} bps · son ${son.length}: ${ort30 >= 0 ? "+" : ""}${ort30.toFixed(1)} bps\nEn yüksek kayma: ${kotu.sym} ${kotu.bps >= 0 ? "+" : ""}${kotu.bps} bps (${kotu.d})`;
}

// 15) Kasa mutabakat bekçisi (nakit + hisse + VİOP ↔ equityLog)
export function kasaMutabakat(st, eqHesap, tolPct = 0.025) {
  if (!st || !(eqHesap > 0)) return { ok: true, fark: 0, farkPct: 0, metin: null };
  const sorun = [];
  if (!Number.isFinite(st.cash) || st.cash < -1) sorun.push(`negatif nakit (${Math.round(st.cash || 0)}₺)`);
  for (const [s, p] of Object.entries(st.pos || {})) if (!(p.lot > 0 && p.entry > 0)) sorun.push(`bozuk hisse (${s})`);
  for (const [s, f] of Object.entries(st.fpos || {})) if (!(f.n > 0 && f.margin > 0)) sorun.push(`bozuk VİOP (${s})`);
  const son = (st.equityLog || []).at(-1);
  const fark = son?.eq > 0 ? eqHesap - son.eq : 0, farkPct = son?.eq > 0 ? Math.abs(fark) / son.eq : 0;
  const ok = !sorun.length && farkPct <= tolPct;
  return { ok, fark: Math.round(fark), farkPct: +(farkPct * 100).toFixed(2), metin: ok ? null : `⚠️ Kasa mutabakat farkı: ${sorun.length ? sorun.join(", ") : `${fark >= 0 ? "+" : ""}${Math.round(fark).toLocaleString("tr-TR")}₺ (%${(farkPct * 100).toFixed(1)})`}` };
}

// 16) 3 Bot çapraz kalp atışı (sessiz arıza bekçisi)
export function caprazKalpAtisi(kaynaklar, now = Date.now(), maxSaat = 6) {
  const uyar = [];
  for (const k of kaynaklar || []) {
    if (!k?.ad) continue;
    if (!(k.ts > 0)) { uyar.push({ ad: k.ad, saat: null, metin: `⚠️ ${k.ad} verisi okunamadı` }); continue; }
    const saat = (now - k.ts) / 36e5;
    if (saat > (k.maxSaat || maxSaat)) uyar.push({ ad: k.ad, saat: +saat.toFixed(1), metin: `⚠️ ${k.ad} ${saat.toFixed(1)} saattir güncellenmedi` });
  }
  return uyar;
}

// 17) /kiyas SYM1 SYM2 — iki sembolün getiri, oynaklık ve korelasyon kıyası
export function kiyasKomut(aSym, bSym, rowsA, rowsB, sigA = null, sigB = null) {
  const rA = retsOf(rowsA, 60), rB = retsOf(rowsB, 60);
  if (rA.length < 15 || rB.length < 15) return `Kıyas için yeterli veri yok: ${aSym} / ${bSym}`;
  const stat = (rows, r) => {
    const c = rows.filter(x => x?.close > 0).map(x => x.close);
    const g1 = c.length > 21 ? (c.at(-1) / c.at(-22) - 1) * 100 : null;
    const g3 = c.length > 63 ? (c.at(-1) / c.at(-64) - 1) * 100 : null;
    const m = r.reduce((s, v) => s + v, 0) / r.length;
    const vol = Math.sqrt(r.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, r.length - 1)) * Math.sqrt(252) * 100;
    return { son: c.at(-1), g1, g3, vol };
  };
  const A = stat(rowsA, rA), B = stat(rowsB, rB), corr = pearson(rA, rB);
  const f = v => v == null ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;
  return [
    `⚖️ KIYAS · ${aSym} vs ${bSym}`,
    `• ${aSym}: ${A.son.toFixed(2)}₺ · 1A ${f(A.g1)} · 3A ${f(A.g3)} · oynaklık %${A.vol.toFixed(0)}${sigA?.signal ? ` · ${sigA.signal}` : ""}`,
    `• ${bSym}: ${B.son.toFixed(2)}₺ · 1A ${f(B.g1)} · 3A ${f(B.g3)} · oynaklık %${B.vol.toFixed(0)}${sigB?.signal ? ` · ${sigB.signal}` : ""}`,
    `• 60g korelasyon: ${corr != null ? corr.toFixed(2) : "—"}`
  ].join("\n");
}

// 18) +1R kademeli çıkış (scale-out + başa baş) gölge karşılaştırması
export function scaleOutDeney(trades) {
  const L = (trades || []).filter(t => Number.isFinite(t?.r) && Number.isFinite(t?.mfeR));
  if (!L.length) return null;
  let ham = 0, kad = 0;
  for (const t of L) {
    ham += t.r;
    if (t.mfeR >= 1) kad += 0.5 * 1 + 0.5 * Math.max(0, t.r);
    else kad += t.r;
  }
  return { n: L.length, hamOrtR: +(ham / L.length).toFixed(3), kadOrtR: +(kad / L.length).toFixed(3), farkR: +((kad - ham) / L.length).toFixed(3) };
}

// 19) onay15 (15 dk Hisse Tara onayı) canlı atlama analizi: elenen AL adayları sonra ne yaptı?
export function onay15Analiz(st, pxOf) {
  const raw = (st?.atla || []).filter(x => /Hisse Tara onayı yok/i.test(x?.why || "") && x.e > 0);
  const uniq = new Map(); for (const x of raw) { const k = `${x.d}|${x.sym}`; if (!uniq.has(k)) uniq.set(k, x); }
  const arr = [...uniq.values()].map(x => { const px = +pxOf?.(x.sym); return px > 0 ? { ...x, px, ret: (px / x.e - 1) * 100 } : null; }).filter(Boolean);
  if (!arr.length) return { n: 0, metin: "⏱ onay15 analizi: elenen AL kaydı veya güncel fiyat yok." };
  const win = arr.filter(x => x.ret > 0).length, ort = arr.reduce((s, x) => s + x.ret, 0) / arr.length;
  const s = [...arr].sort((a, b) => b.ret - a.ret);
  const fmt = a => a.map(x => `${x.sym} ${x.ret >= 0 ? "+" : ""}${x.ret.toFixed(1)}%`).join(", ");
  return { n: arr.length, win, winPct: Math.round(win / arr.length * 100), ort: +ort.toFixed(2), metin: `⏱ ONAY15 ELENEN AL ANALİZİ (${arr.length} tekil aday)\n• İsabet: ${win}/${arr.length} (%${Math.round(win / arr.length * 100)}) · ort. getiri: ${ort >= 0 ? "+" : ""}${ort.toFixed(2)}%\n• En iyi: ${fmt(s.slice(0, 3))}\n• En kötü: ${fmt(s.slice(-3))}` };
}

// 20) ONAY kapatma sonrası canlı A/B karşılaştırma (gececek: k15 === AL · elenecek: k15 !== AL)
export function onay15CanliAB(st, { bas = "2027-01-02" } = {}) {
  const L = (st?.trades || []).filter(t => !t.fut && t.open >= bas && t.feat?.k15 != null);
  const oz = arr => {
    if (!arr.length) return { n: 0, winPct: null, ortPct: null, ortR: null };
    const win = arr.filter(t => (t.pnl || 0) > 0).length;
    const ortPct = arr.reduce((s, t) => s + (+t.pnlPct || 0), 0) / arr.length;
    const rArr = arr.filter(t => t.risk > 0).map(t => (t.pnl || 0) / t.risk);
    const ortR = rArr.length ? rArr.reduce((s, v) => s + v, 0) / rArr.length : null;
    return { n: arr.length, winPct: Math.round(win / arr.length * 100), ortPct: +ortPct.toFixed(2), ortR: ortR != null ? +ortR.toFixed(2) : null };
  };
  const gececek = oz(L.filter(t => t.feat.k15 === "AL"));
  const elenecek = oz(L.filter(t => t.feat.k15 !== "AL"));
  const sat = (lab, x) => x.n ? `${lab} ${x.n} işlem (isabet %${x.winPct}, ort ${x.ortPct >= 0 ? "+" : ""}${x.ortPct}%${x.ortR != null ? `, ${x.ortR >= 0 ? "+" : ""}${x.ortR}R` : ""})` : `${lab} 0 işlem`;
  return {
    n: L.length, gececek, elenecek,
    metin: `🧪 ONAY15 KAPATMA SONRASI A/B (${bas}+): ${sat("eski kural geçer", gececek)} · ${sat("eski kural elerdi", elenecek)}`
  };
}

// 21) VİOP kapanan kontrat (ASTOR/VESTL gibi yeni vade açılmayanlar) ön uyarısı ve yeni açılış engeli
function sonIsGunu(ym) {
  const [y, m] = String(ym || "").split("-").map(Number);
  if (!(y > 2000 && m >= 1 && m <= 12)) return null;
  const d = new Date(Date.UTC(y, m, 0));
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
export function viopKapananUyari(viopJson, st, today = new Date().toISOString().slice(0, 10)) {
  const K = viopJson?.kapanan || {}, tNow = Date.parse(today + "T12:00:00Z");
  const uyari = [], engelli = new Set();
  for (const [sym, ym] of Object.entries(K)) {
    const sg = sonIsGunu(ym); if (!sg) continue;
    const kalan = Math.round((Date.parse(sg + "T12:00:00Z") - tNow) / 864e5);
    const acik = !!st?.fpos?.[sym];
    if (kalan <= 10) engelli.add(sym);
    if ((kalan >= 0 && kalan <= 15) || (acik && kalan >= 0 && kalan <= 25)) {
      uyari.push({ sym, sonGun: sg, kalan, acik });
    }
  }
  const metin = uyari.length
    ? `⚠️ VİOP son vade ayı: ${uyari.map(u => `${u.sym} (${u.sonGun}, ${u.kalan} gün${u.acik ? ", açık pozisyon var" : ""})`).join(" · ")}: yeni uzun/kısa açılmaz, açık pozisyonu kapat/çevir`
    : null;
  return { uyari, engelli, metin };
}

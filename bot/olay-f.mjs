// 📅 F21–F23 BIST OLAY ÖLÇÜMÜ (2026-12-13; abd evx.mjs düzeni: olay başı, 3 dönem, plasebo). Saf fonksiyonlar; CLI tools/olay-f.mjs.
// Giriş: olay günü KAPANIŞI (yalnız ≤ j mumları). Çıktı: 1/5/10 gün sonra XU100'e göre fazla getiri, %0,2 maliyet düşülmüş.
// Karar (spek-olc ile aynı): ✓ = 10g fark > 0 + 3 dönemde fark + + plasebo ≥ %95 · ✓ kaçın = tersi (≤ %5) · ≈ = yön var şart eksik · ✗ = yön yok.
// Satış/kısa yok: "kaçın" yalnız AL süzgeci olarak okunur.
export const OF = { TAVAN: 0.095, DONUS: 0.98, BOSLUK: 0.03, COST: 0.2, H: [1, 5, 10], PLASEBO: 500 };
const r1 = (a, j) => a[j].close / a[j - 1].close - 1;
export const tavanKapanis = (a, j) => j > 0 && r1(a, j) >= OF.TAVAN && a[j].close >= a[j].high * 0.999;
export const tavanSeri = (a, j) => { let n = 0; while (j - n > 0 && tavanKapanis(a, j - n)) n++; return n; };
// tavanda kapanışta alış çoğu zaman dolmaz (alış kuyruğu) → bu olaylar ayrıca ERTESİ GÜN AÇILIŞTA girişle ölçülür ("↳ ertesi açılış")
export const ACILIS = new Set(["Tavan 1. gün (tavanda kapanış)", "Tavan 2. gün", "Tavan 3.+ gün"]);
export const OLAYLAR = {
  "Tavan 1. gün (tavanda kapanış)": (a, j) => tavanSeri(a, j) === 1,
  "Tavan 2. gün": (a, j) => tavanSeri(a, j) === 2,
  "Tavan 3.+ gün": (a, j) => tavanSeri(a, j) >= 3,
  "Tavana değip döndü (kapanış tepeden −%2+)": (a, j) => j > 0 && a[j].high / a[j - 1].close - 1 >= OF.TAVAN && a[j].close < a[j].high * OF.DONUS,
  "Tavan kilidi açıldı (dün tavan, bugün tavanda açılıp −%2+)": (a, j) => j > 1 && tavanKapanis(a, j - 1) && a[j].open / a[j - 1].close - 1 >= OF.TAVAN && a[j].close < a[j].open * OF.DONUS,
  "Açılış boşluğu ≥ +%3 (açılış seansı dengesizliği)": (a, j) => j > 0 && a[j].open / a[j - 1].close - 1 >= OF.BOSLUK,
  "Açılış boşluğu ≤ −%3": (a, j) => j > 0 && a[j].open / a[j - 1].close - 1 <= -OF.BOSLUK,
  "Açılış ≥ +%3, kapanış açılışın altında (boşluk satıldı)": (a, j) => j > 0 && a[j].open / a[j - 1].close - 1 >= OF.BOSLUK && a[j].close < a[j].open,
};
// ek olaylar: E = { sym: { bolunme: Set(gün), temettu: Set(gün), kapanisSeansi: Map(gün → kapanış / son saatlik kapanış − 1) } }
export const EK_OLAY = {
  "Bedelsiz / bölünme günü": (e, d) => e?.bolunme?.has(d),
  "Temettü hak kullanım günü": (e, d) => e?.temettu?.has(d),
  "Kapanış seansı ≥ +%1 son işlemin üstünde": (e, d) => e?.kapanisSeansi?.get(d) >= 0.01,
  "Kapanış seansı ≤ −%1 son işlemin altında": (e, d) => e?.kapanisSeansi?.get(d) <= -0.01,
};
const ort = v => v.length ? v.reduce((p, q) => p + q, 0) / v.length : null;
// C = { D: { sym: [bar] }, IDX: [bar] }, gunOf: ts → "YYYY-MM-DD", ek: EK yapısı, bas: başlangıç günü
export function olayOlc(C, gunOf, { ek = {}, bas = "2017-01-01", seed = 7 } = {}) {
  const XM = new Map(C.IDX.map(r => [gunOf(r.ts), r.close])), XD = C.IDX.map(r => gunOf(r.ts)).filter(d => d >= bas), t1 = XD[Math.floor(XD.length / 3)], t2 = XD[Math.floor(XD.length * 2 / 3)];
  const per = d => d < t1 ? 0 : d < t2 ? 1 : 2, fz = (a, j, h) => { const k = j + h; if (k >= a.length) return null; const x0 = XM.get(gunOf(a[j].ts)), x1 = XM.get(gunOf(a[k].ts)); return x0 && x1 ? (a[k].close / a[j].close - x1 / x0) * 100 - OF.COST : null; };
  const fa = (a, j, h) => { const k = j + h; if (k >= a.length || !(a[j + 1]?.open > 0)) return null; const x0 = XM.get(gunOf(a[j].ts)), x1 = XM.get(gunOf(a[k].ts)); return x0 && x1 ? (a[k].close / a[j + 1].open - x1 / x0) * 100 - OF.COST : null; };
  const ad = [...Object.keys(OLAYLAR).flatMap(k => ACILIS.has(k) ? [k, k + " ↳ ertesi açılış"] : [k]), ...Object.keys(EK_OLAY)], EV = Object.fromEntries(ad.map(k => [k, []])), HAM = [[], [], []];
  for (const [s, a] of Object.entries(C.D)) { if (!a || a.length < 60 || /^XU/.test(s)) continue;
    for (let j = 2; j < a.length - 10; j++) { const d = gunOf(a[j].ts); if (d < bas || !(a[j - 1].close > 0)) continue; const x = OF.H.map(h => fz(a, j, h)); if (x[2] == null) continue; HAM[per(d)].push(x[2]);
      for (const [k, f] of Object.entries(OLAYLAR)) if (f(a, j)) { EV[k].push({ d, x }); if (ACILIS.has(k)) { const y = OF.H.map(h => fa(a, j, h)); if (y[2] != null) EV[k + " ↳ ertesi açılış"].push({ d, x: y }); } }
      for (const [k, f] of Object.entries(EK_OLAY)) if (f(ek[s], d)) EV[k].push({ d, x }); } }
  let sd = seed; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648, BZ = HAM.map(ort);
  const out = []; for (const [k, L] of Object.entries(EV)) { if (!L.length) { out.push({ olay: k, n: 0, karar: "· olay/veri yok" }); continue; }
    const m = OF.H.map((_, i) => ort(L.map(e => e.x[i]).filter(v => v != null))), Pn = [0, 1, 2].map(p => L.filter(e => per(e.d) === p).length), P = [0, 1, 2].map(p => ort(L.filter(e => per(e.d) === p).map(e => e.x[2])));
    const M = []; for (let r = 0; r < OF.PLASEBO; r++) { let t = 0; for (let p = 0; p < 3; p++) for (let q = 0; q < Pn[p]; q++) t += HAM[p][Math.floor(rnd() * HAM[p].length)]; M.push(t / L.length); }
    const fk = m[2] - ort(M), D = P.map((v, i) => Pn[i] && v != null ? v - BZ[i] : null), yz = M.filter(v => v < m[2]).length / M.length * 100;
    const art = D.every(v => v != null && v > 0), eks = D.every(v => v != null && v < 0), kr = L.length < 20 ? "· az olay" : fk > 0 ? (art && yz >= 95 ? "✓" : "≈") : (eks && yz <= 5 ? "✓ kaçın" : yz <= 5 ? "≈ kaçın" : "✗");
    out.push({ olay: k, n: L.length, g1: +m[0].toFixed(2), g5: +m[1].toFixed(2), g10: +m[2].toFixed(2), fark10: +fk.toFixed(2), farkDonem: D.map(v => v == null ? null : +v.toFixed(2)), donemN: Pn, plasebo: +yz.toFixed(1), karar: kr }); }
  return { pencere: [XD[0], XD.at(-1)], donem: [t1, t2], hisse: Object.keys(C.D).length, olay: out };
}
/* 💸 TEMETTÜ ÖNCESİ KOŞU (#309, 2026-12-15): hak kullanımdan 16 işlem günü önce kapanışta al, önceki gün kapanışta sat. Hak günü önceden ilan edilir ama ilan tarihi geçmişi yok
   → 15 günden geç ilan edilen olaylar da sayılır (iyimser taraf). Plasebo: aynı dönemden rastgele 15 günlük pencereler. */
export const TO = { ONCE: 16, SAT: 1 };
export function temettuOncesi(C, gunOf, ek, { bas = "2017-01-01", seed = 11, reps = 500 } = {}) {
  const XM = new Map(C.IDX.map(r => [gunOf(r.ts), r.close])), XD = C.IDX.map(r => gunOf(r.ts)).filter(d => d >= bas), t1 = XD[Math.floor(XD.length / 3)], t2 = XD[Math.floor(XD.length * 2 / 3)], per = d => d < t1 ? 0 : d < t2 ? 1 : 2, EV = [], HAM = [[], [], []], S = TO.ONCE - TO.SAT;
  const fz = (a, i, j) => { for (let q = i + 1; q <= j; q++) if (Math.abs(a[q].close / a[q - 1].close - 1) > 0.25) return null; const x0 = XM.get(gunOf(a[i].ts)), x1 = XM.get(gunOf(a[j].ts)); return x0 && x1 && a[i].close > 0 ? (a[j].close / a[i].close - x1 / x0) * 100 - OF.COST : null; };
  for (const [s, a] of Object.entries(C.D)) { if (!a || a.length < 60 || /^XU/.test(s)) continue; const T = ek[s]?.temettu;
    for (let j = TO.ONCE; j < a.length; j++) { const d = gunOf(a[j].ts); if (d < bas) continue; if (j % 5 === 0) { const v = fz(a, j - S, j); if (v != null) HAM[per(d)].push(v); } if (T?.has(d)) { const v = fz(a, j - TO.ONCE, j - TO.SAT); if (v != null) EV.push({ d, v }); } } }
  if (EV.length < 20) return { n: EV.length, karar: "· az olay" }; let sd = seed; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648, P = [0, 1, 2].map(p => EV.filter(e => per(e.d) === p).map(e => e.v)), M = [];
  for (let r = 0; r < reps; r++) { let t = 0; P.forEach((L, p) => { for (let q = 0; q < L.length; q++) t += HAM[p][Math.floor(rnd() * HAM[p].length)]; }); M.push(t / EV.length); }
  const g = ort(EV.map(e => e.v)), D = P.map((L, p) => L.length ? ort(L) - ort(HAM[p]) : null), yz = M.filter(x => x < g).length / reps * 100, fk = g - ort(M), art = D.every(x => x != null && x > 0);
  return { n: EV.length, g: +g.toFixed(2), fark: +fk.toFixed(2), donem: D.map(x => x == null ? null : +x.toFixed(2)), donemN: P.map(x => x.length), isabet: +(EV.filter(e => e.v > 0).length / EV.length * 100).toFixed(0), plasebo: +yz.toFixed(1), karar: fk > 0 ? (art && yz >= 95 ? "✓" : "≈") : "✗" }; }
export const temettuMetni = R => !R.g && R.g !== 0 ? `💸 Temettü öncesi koşu: n ${R.n} ${R.karar}` : `💸 Temettü öncesi koşu (hak gününden 16 gün önce al, bir gün önce sat · XU100'e göre, maliyet sonrası) n ${R.n} · ort. ${f2(R.g)}% · rastgele 15 güne fark ${f2(R.fark)} · dönem ${R.donem.map((v, i) => f2(v) + "(" + R.donemN[i] + ")").join(" | ")} · isabet %${R.isabet} · plasebo %${R.plasebo} · ${R.karar}`;
const f2 = x => x == null ? "-" : (x >= 0 ? "+" : "") + x.toFixed(2);
export const olayMetni = R => [`📅 BIST olay ölçümü (F21–F23) · ${R.hisse} hisse · ${R.pencere.join(" → ")} · dönem sınırları ${R.donem.join(", ")} · kapanışta giriş, XU100'e göre fazla getiri %, maliyet %${OF.COST} düşülmüş`,
  "olay                                                         n     1g      5g     10g   10g FARK   fark dönem (1|2|3)               plasebo  karar",
  ...R.olay.map(o => !o.n ? `${o.olay.padEnd(58)} ${o.karar}` : `${o.olay.padEnd(58)} ${String(o.n).padStart(5)} ${[o.g1, o.g5, o.g10].map(f2).map(v => v.padStart(6)).join("  ")}   ${f2(o.fark10).padStart(6)}   ${o.farkDonem.map((v, i) => f2(v) + "(" + o.donemN[i] + ")").join(" | ").padEnd(30)} %${o.plasebo.toFixed(0).padStart(3)}    ${o.karar}`)].join("\n");

// Kayıp otopsisi (abd-bot bot/otopsi.mjs karşılığı)
// Kapanan zararlı işlemlerin baskın nedenini ayırır: boşluk · piyasa · dar stop · yön · süre/zaman.
export const OTO = { N: 60, XU: 0.02, U: 0.01, AFTER: 10 };
export const OTO_LAB = { bosluk: "boşlukla stop", piyasa: "piyasa ters", dar: "stop dar (sonra döndü)", yon: "yanlış yön", zaman: "zaman/yatay" };
export const OTO_TIP = { bosluk: "gece/haber riski: boyut kontrolü", piyasa: "endeks rejimine bak", dar: "stop mesafesi (ATR katı) ölçülmeli", yon: "sinyal kalitesi: süzgeç adayları", zaman: "tutma süresi veya hedef gözden geçir" };

const at = (r, d) => { let i = -1; for (let k = 0; k < (r || []).length; k++) if (String(r[k].d || r[k].date || "") <= d) i = k; return i; };

export function classify(t, rows, bench) {
  const sg = t.yon < 0 ? -1 : 1, ie = at(rows, t.close || t.cd);
  if (/STOP|Zarar/i.test(t.reason || t.r || "") && ie >= 0 && t.sl > 0 && sg * (rows[ie].open - t.sl) < 0) return "bosluk";
  const a = at(bench, t.open || t.d), b = at(bench, t.close || t.cd);
  if (a >= 0 && b > a && sg * (bench[b].close / bench[a].close - 1) <= -OTO.XU) return "piyasa";
  if (/STOP|Zarar/i.test(t.reason || t.r || "") && ie >= 0 && t.entry > 0 && rows.slice(ie + 1, ie + 1 + OTO.AFTER).some(x => sg * (x.close - t.entry) > 0)) return "dar";
  if (t.entry > 0 && t.exit > 0 && sg * (t.exit / t.entry - 1) <= -OTO.U) return "yon";
  return "zaman";
}

export function otopsi(trades, rowsOf, bench) {
  const L = (trades || []).filter(t => (t.pnl ?? t.R ?? 0) < 0 && (t.close || t.cd)).slice(-OTO.N), C = {};
  for (const t of L) {
    const k = classify(t, rowsOf?.(t.sym) || [], bench || []);
    (C[k] ||= { n: 0, s: 0 }).n++;
    C[k].s += +(t.pnl ?? t.R ?? 0);
  }
  return { n: L.length, cls: Object.entries(C).map(([k, v]) => ({ k, n: v.n, avg: +(v.s / v.n).toFixed(2) })).sort((a, b) => b.n - a.n) };
}

export const fmtOto = O => (O?.n ? `Kayıp otopsisi (son ${O.n}): ${O.cls.map(c => `${OTO_LAB[c.k]} %${Math.round(c.n / O.n * 100)}`).join(" · ")}\nEn çok: ${OTO_LAB[O.cls[0].k]} -> ${OTO_TIP[O.cls[0].k]}` : null);

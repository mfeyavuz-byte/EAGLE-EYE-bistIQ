/* 📜 AÇIK VİOP POZİSYONLARI → SİTE (kullanıcı 2026-12-21): Eagle Trader bölümü yalnız hisseleri gösteriyordu. Yalnız gösterim; giriş ve güncel = kontrat fiyatı, stop ve hedef = pay (spot) fiyatı (motor onları spota göre denetler) */
import { futPx } from "./trader.mjs";
export const fposSite = (st, fiyat = () => 0, now = Date.now()) => Object.values(st?.fpos || {}).map(f => {
  const S = +fiyat(f.sym) || f.last || 0, px = S > 0 ? +futPx(S, f.exp, now).toFixed(2) : f.e;
  return { sym: f.sym, code: f.code, exp: f.exp, side: f.side, n: f.n, e: f.e, px, spot: S || null, sl: f.sl, tp: f.tp, mg: Math.round(f.margin), pl: Math.round(f.side * (px - f.e) * f.n * f.mult), d: f.date }; });

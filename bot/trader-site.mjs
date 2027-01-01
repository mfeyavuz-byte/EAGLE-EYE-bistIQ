/* 🦾 EAGLE TRADER → SİTE (kullanıcı 2026-12-21 "her taramada tazelensin"): tek yerden kurulur; 90 dk raporu, raporsuz tarama ve gün sonu aynı alanı yazar. Yalnız gösterim, karar okumaz. Fiyat yoksa pozisyonun son bilinen fiyatı */
import { fposSite, hesapDeger } from "./fpos-site.mjs";
import { nakitKarsi } from "./nakit.mjs";
import { nedenYok } from "./neden.mjs";
import { paraNerede } from "./param.mjs";
import { suzKarne } from "./suzkarne.mjs";
import { kararlar } from "./karartakvim.mjs";
import { LIVE_FLAGS, setupPauses } from "./trader.mjs";
import { kasaMutabakat, kaymaKarne } from "./yeni-ozellik.mjs";
export function kilitOzet(st, today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10), coolOff = !!LIVE_FLAGS.coolOff) {
  const dur = coolOff ? [] : Object.entries(setupPauses(st?.trades || [], today)).map(([k, v]) => ({ k, bitis: new Date(Date.parse(today) + v.daysLeft * 864e5).toISOString().slice(0, 10) }));
  return { def: !!st?.savunma, dur, tam: !!st?.savunma && dur.some(x => x.k === "dip") };
}
export const traderSite = (st, fiyat = () => 0, now = Date.now()) => {
  if (!st) return null;
  const eq = Math.round(hesapDeger(st, fiyat, now)), mut = kasaMutabakat(st, eq);
  return { t: now, nk: nakitKarsi(st) || undefined, closed: (st.trades || []).slice(0, 15).map(t => ({ sym: t.sym, fut: t.fut || undefined, entry: t.entry, exit: t.exit, pnlPct: t.pnlPct, reason: t.reason, open: t.open, close: t.close, setup: t.setup })), cash: st.cash, eq, start: st.start, kilit: kilitOzet(st), neden: nedenYok(st) || undefined, para: paraNerede(st, fiyat, now) || undefined, stopk: st.stopK || undefined, suz: suzKarne(st), karar: kararlar(st).map(({ id, sessiz, ...k }) => k), fpos: fposSite(st, fiyat, now), mutabakat: !mut.ok ? mut : undefined, kayma: kaymaKarne(st, true) || undefined,
    pos: Object.entries(st.pos || {}).map(([s, p]) => ({ sym: s, lot: p.lot, entry: p.entry, last: +fiyat(s) || p.last || p.entry, sl: p.sl, tp: p.tp, setup: p.setup })) };
};

// ⏪ KAL/KAPAT GERİYE DÖNÜK ÖLÇÜM (2026-12-11, kullanıcı "haftalık özetteki KAL/KAPAT verilerinin genişliğini arttır, gerekirse geriye dönük ölç").
// Canlı karnede kaynak başına sonuç az (çoğu "VERİ AZ"). Bu araç aynı kaynakları geçmişe AYNI KODLA uygular: bot/run.mjs shortCore + kvList
// (kısa vade: giriş kapanış, stop 1×ATR ≤%5, hedef 1,5×ATR ≤%7,5, en çok 3 gün), MA20 limit (ertesi gün MA20'ye dokunursa, 5 gün),
// 52 hafta zirvesi S52 (vLev 20 gün). Sonuç ideasEval ile aynı: aynı mumda stop önce, süre dolunca kapanış. R = (çıkış − giriş) / (giriş − stop).
// Veri: ~/.cache/eagle-sim-2y.json (simülatör önbelleği, ağ yok). Gelecek sızıntısı yok: j günü yalnız ≤ j mumları görür.
// Dahil değil: Elliott (k.ew ayrı tarama), AL/TETİK (puan motoru + takip listesi geçmişe üretilemez; canlı karnede kalır).
// Kullanım: node tools/kv-geri.mjs [--yaz]  → --yaz: bot/kv-geri.json (haftalık özet canlı + geriye dönük birlikte gösterir)
import { readFileSync, writeFileSync } from "node:fs";
for (const k of ["GH_GIST_TOKEN", "GIST_ID", "TG_TOKEN", "TG_CHAT"]) delete process.env[k];
const { shortCore, kvList, vLev, srcVerdict } = await import("../bot/run.mjs");
const C = JSON.parse(readFileSync(process.env.HOME + "/.cache/eagle-sim-2y.json", "utf8")), IDX = C.IDX, D = C.D, P = Object.fromEntries(Object.keys(D).map(s => [s, 0]));
const gun = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10), closed = [];
const sonuc = (a, j, e, s, t, h) => { for (let n = 1; n <= h && j + n < a.length; n++) { const x = a[j + n];
  if (x.low <= s) return { x: s, cd: gun(x.ts) }; if (x.high >= t) return { x: t, cd: gun(x.ts) }; if (n === h) return { x: x.close, cd: gun(x.ts) }; } return null; };
for (let i = 80; i < IDX.length - 1; i++) {
  const T = IDX[i].ts, sl = {}, son = {};
  for (const s in D) { const a = D[s]; while (P[s] + 1 < a.length && a[P[s] + 1].ts <= T + 6 * 3600e3) P[s]++; if (a[P[s]] && gun(a[P[s]].ts) === gun(T) && P[s] >= 80) { sl[s] = a.slice(P[s] - 299 < 0 ? 0 : P[s] - 299, P[s] + 1); son[s] = P[s]; } }
  const k = shortCore(sl, IDX.slice(Math.max(0, i - 260), i + 1)); if (!k) continue; const d = k.day, ekle = (key, sym, e, st, tg, h, j0) => { const a = D[sym], r = e > st && tg > e ? sonuc(a, j0, e, st, tg, h) : null;
    if (r) closed.push({ k: key.k, why: key.why, sym, d, e, s: st, t: tg, cd: r.cd, R: +((r.x - e) / (e - st)).toFixed(2) }); };
  for (const r of kvList(k, true)) ekle({ k: "KV", why: r.why }, r.sym, r.c, r.stop, r.tgt, 3, son[r.sym]);
  for (const r of k.ma20 || []) { const a = D[r.sym], j = son[r.sym], b = a[j + 1]; if (b && b.low <= r.lim) ekle({ k: "MA20" }, r.sym, Math.min(r.lim, b.open), r.stop, r.tgt, 5, j + 1); }
  for (const r of (k.trend || []).filter(r => r.s52)) { const l = vLev(20, r.c, r.atr); ekle({ k: "S52" }, r.sym, r.c, l.stop, l.tgt, 20, son[r.sym]); }
}
const gun0 = closed.reduce((m, x) => x.d < m ? x.d : m, "9"), gun1 = closed.reduce((m, x) => x.cd > m ? x.cd : m, "0");
const V = srcVerdict({ closed }, 9999), out = { tarih: new Date().toISOString().slice(0, 10), pencere: `${gun0} → ${gun1}`, n: closed.length, V };
console.log(`⏪ Geriye dönük (${out.pencere}, ${out.n} sonuç, 438 hisse önbellek):`); for (const x of V) console.log(`  ${x.k.replace(/^KV:/, "")}: ${x.n} · R ${x.m} [${x.lo}…${x.hi}] → ${x.v}`);
if (process.argv.includes("--yaz")) { writeFileSync(new URL("../bot/kv-geri.json", import.meta.url), JSON.stringify(out, null, 1) + "\n"); console.log("→ bot/kv-geri.json"); }

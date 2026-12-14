// 🧮 ÇOKLU DENEME KAPISI (A2, 2026-12-13; abd gate.mjs düzeni): kural defterindeki BÜTÜN sonuçlu denemeler (DENENDI.md listesi) tek havuzda.
//   BH: p'si olan denemeler tek aile (q = 0,10). p'si olmayanlar (olay/yıllık/faktör tablosu) AYRI aile "pYok": BH'ye girmez, kendi kararıyla listelenir
//   (#304, kullanıcı 2026-12-14: 74/133 satırın p'si yoktu → m şişiyordu). DSR deneme sayısı yine havuzun tamamı (temkinli).
//   DSR: günlük fark serisi kayıtlı denemelerde (deney.mjs, 2026-12-13 sonrası) deneme sayısı = havuzun tamamı
//   PBO (CSCV): aynı pencerede serisi olan ≥ 2 deneme → "en iyi seçilen deneme testte medyanın altında" olasılığı
// Canlı bayrak kararını DEĞİŞTİRMEZ; sonuç bot/coklu-kapi.json + ekran. Kullanım: node tools/coklu-kapi.mjs [--json=dosya] [--yazma]
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { bh, Q, pbo, PBO_ESIK, DSR_ESIK } from "../bot/kapi.mjs";
import { farkDSR } from "../bot/qt.mjs";
import { TERS, ONAYLI } from "../bot/kural.mjs";
const R = new URL("../", import.meta.url), arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=");

export function cokluKapi(K, { q = Q } = {}) {
  const son = new Map(); for (const k of K) son.set(k.ad, k);
  const D = [...son.values()].filter(k => (k.sonuc || "").trim()), m = D.length, Dp = D.filter(k => k.p != null), okp = bh(Dp.map(k => k.p), q), ok = D.map(k => k.p != null && okp[Dp.indexOf(k)]);
  const satir = D.map((k, i) => { const sr = k.seri?.d?.length >= 30 ? farkDSR(k.seri.d, k.seri.d.map(() => 0), m) : null;
    return { ad: k.ad, aile: k.p != null ? "p" : "pYok", pencere: k.pencere || null, p: k.p ?? null, bh: ok[i], dsr: sr ? +sr.dsr.toFixed(4) : null, dsrEski: sr ? null : k.dsr ?? null, sonuc: k.sonuc.trim()[0] }; });
  const P = {}; for (const k of D.filter(k => k.seri?.d?.length >= 30 && k.pencere)) (P[k.pencere] ||= []).push(k);
  const pboP = Object.fromEntries(Object.entries(P).filter(([, L]) => L.length >= 2).map(([pen, L]) => { const T = Math.min(...L.map(k => k.seri.d.length)), M = Array.from({ length: T }, (_, t) => L.map(k => k.seri.d[t]));
    return [pen, { n: L.length, gun: T, pbo: pbo(M) }]; }));
  return { tarih: new Date().toISOString().slice(0, 10), m, mP: Dp.length, mPyok: m - Dp.length, q, bhGecen: satir.filter(s => s.bh).map(s => s.ad), seriliDeneme: satir.filter(s => s.dsr != null).length, pbo: pboP, satir };
}

// canlı bayrağın kanıt satırı: kendi denemesi (sim: SEN) + kapalı hâl denemesi (sim: TERS[SEN])
export const canliKanit = (C, sen) => { const a = C.satir.find(s => s.ad === "sim: " + sen), t = TERS[sen] && C.satir.find(s => s.ad === "sim: " + TERS[sen]);
  return { sen, deneme: a || null, kapali: t || null, bh: !!a?.bh, dsr: a?.dsr ?? a?.dsrEski ?? null }; };

if (import.meta.url === `file://${process.argv[1]}`) {
  /* CI deney kayıtları (deney.yml tur=deney, --kayit): bot/deney-ci/deney-*.json, kural defterinden sonra (aynı ad → en yeni) */
  const CI = new URL("bot/deney-ci/", R), ci = existsSync(CI) ? readdirSync(CI).filter(f => /^deney-.*\.json$/.test(f)).sort().flatMap(f => { try { return JSON.parse(readFileSync(new URL(f, CI), "utf8")).kurallar || []; } catch { return []; } }) : [];
  const K = [...JSON.parse(readFileSync(new URL("bot/kural-defteri.json", R), "utf8")).kurallar, ...ci], C = cokluKapi(K);
  if (ci.length) console.log(`(bulut deney kaydı ${ci.length} · bot/deney-ci/)`);
  console.log(`ÇOKLU DENEME KAPISI · ${C.m} sonuçlu deneme (kural defteri, aynı ad → son ölçüm) · BH q=${C.q}`);
  console.log(`  Aileler: p'li ${C.mP} (BH burada) · p'siz ${C.mPyok} (olay/yıllık/faktör tablosu, kendi kararıyla; BH'ye girmez)`);
  console.log(`  BH'den geçen: ${C.bhGecen.length}/${C.mP}${C.bhGecen.length ? " → " + C.bhGecen.join(", ") : " (hiçbiri: tek tek 'iyi' görünenler deneme sayısıyla açıklanabilir)"}`);
  console.log(`  DSR (deneme sayısı ${C.m}): günlük fark serisi kayıtlı ${C.seriliDeneme} deneme${C.seriliDeneme ? "" : " · eski kayıtlarda seri yok → deney yeniden koşunca hesaplanır"}`);
  for (const s of C.satir.filter(s => s.dsr != null)) console.log(`    ${s.ad}: DSR %${(s.dsr * 100).toFixed(1)} ${s.dsr >= DSR_ESIK ? "✓" : "✗"}`);
  const pe = Object.entries(C.pbo); console.log(`  PBO: ${pe.length ? pe.map(([p, v]) => `${p}: ${v.pbo ?? "?"} (${v.n} deneme × ${v.gun} gün) ${v.pbo != null && v.pbo < PBO_ESIK ? "✓" : "✗ seçim şanstan farksız"}`).join(" · ") : "hesaplanamadı (aynı pencerede serisi olan en az 2 deneme yok)"}`);
  console.log(`\nCanlı bayraklar (ONAYLI) bu havuzda:`);
  for (const sen of Object.keys(ONAYLI)) { const c = canliKanit(C, sen); console.log(`  ${sen}: ${c.deneme ? `p=${c.deneme.p ?? "?"} · BH ${c.bh ? "✓" : "✗"} · DSR ${c.dsr != null ? "%" + (c.dsr * 100).toFixed(0) : "?"} · sonuç ${c.deneme.sonuc}` : "deneme kaydı yok (sim: " + sen + ")"}${c.kapali ? ` · kapalı hâl ${TERS[sen]}: ${c.kapali.sonuc}` : TERS[sen] ? ` · kapalı hâl ${TERS[sen]}: ölçülmedi` : ""}`); }
  const J = arg("json") || (process.argv.includes("--yazma") ? "" : new URL("bot/coklu-kapi.json", R).pathname); if (J) writeFileSync(J, JSON.stringify(C, null, 1) + "\n");
  console.log(`\nCanlı ayara dokunulmadı${J ? ` · ${J.split("/").pop()} yazıldı` : ""}.`);
}

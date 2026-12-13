// 🧠 MOTOR SİNYALLERİ 2017 → BUGÜN (2026-12-12, kullanıcı "ema200 ve diğer indikatör ve trade motoru kararlarımızı 2017 yılına kadar geri koşarak test et")
// Canlı motorun AYNISI (bot/engine.mjs getSignals(enrichData(son 300 gün), getHigherTrend(o güne kadar biten haftalar))) her hisse her gün → ~/.cache/eagle-2017-motor.json
// Gelecek sızıntısı yok: j günü için yalnız ≤ j günlük mumlar ve j'den önce biten haftalar. İş parçacığı havuzu (çekirdek − 1). Tek sefer; genis-olc okur.
// Kayıt: s[sym] = { i0, f: "A|S|N|-" dizisi, c: güven[], p: dip kurulumu bitleri (run.mjs isDip = !!dipSignal), m: kurulum kodu (D dip, T trend, K karşı, -) }
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { existsSync } from "node:fs";
const HIZLI = process.argv.includes("--hizli");   /* ⚡ 2026-12-13: ağır tam koşu yalnız CI'da (GitHub Actions, CI=true) ya da bilerek --tam; yerelde --hizli = 25 hisse, ayrı dosya */
if (isMainThread && !HIZLI && !process.argv.includes("--tam") && !process.env.CI) { console.error("⛔ Ağır koşu: yalnız CI'da (GitHub Actions). Yerelde küçük örneklem: --hizli (25 hisse, ayrı dosya) · bilerek tam koşu: --tam"); process.exit(1); }
const H = process.env.HOME + "/.cache/", SRC = H + (HIZLI && existsSync(H + "eagle-2017-hizli.json") ? "eagle-2017-hizli.json" : "eagle-2017.json"), OUT = H + (HIZLI ? "eagle-2017-motor-hizli.json" : "eagle-2017-motor.json");
if (isMainThread) {
  const C = JSON.parse(readFileSync(SRC, "utf8")), syms = Object.keys(C.D).slice(0, HIZLI ? 25 : undefined), N = HIZLI ? 2 : Math.max(2, cpus().length - 1), R = {}; let k = 0, done = 0; const t0 = Date.now();
  await new Promise(res => { const go = () => { if (k >= syms.length) return; const s = syms[k++], w = new Worker(new URL(import.meta.url), { workerData: { s, d: C.D[s], w: C.W[s] || [] } });
      w.on("message", m => { R[s] = m; if (++done % 50 === 0) console.log(`${done}/${syms.length} · ${((Date.now() - t0) / 60e3).toFixed(1)} dk`); if (done === syms.length) res(); else go(); }); w.on("error", e => { console.error(s, e.message); R[s] = null; if (++done === syms.length) res(); else go(); }); };
    for (let i = 0; i < N; i++) go(); });
  writeFileSync(OUT, JSON.stringify(R)); console.log(`✓ motor sinyalleri ${Object.values(R).filter(Boolean).length} hisse · ${((Date.now() - t0) / 60e3).toFixed(1)} dk → ${OUT}`);
} else {
  const { getSignals, enrichData, getHigherTrend } = await import("../bot/engine.mjs"), { d, w } = workerData, i0 = 260, f = [], c = [], p = [], m = []; let wi = 0;
  for (let j = i0; j < d.length; j++) { while (wi < w.length && w[wi].ts + 7 * 864e5 <= d[j].ts + 6 * 3600e3) wi++; const ww = w.slice(0, wi);
    let k = null; try { k = getSignals(enrichData(d.slice(j - 299 < 0 ? 0 : j - 299, j + 1)), getHigherTrend(ww), ww); } catch {}
    f.push(!k ? "-" : k.final === "AL" ? "A" : k.final === "SAT" ? "S" : "N"); c.push(k ? Math.round(k.confidence || 0) : 0); p.push(k?.dipSignal ? 1 : 0); m.push(!k ? "-" : k.dipSignal ? "D" : k.higherTrend === "YUKARI" ? "T" : "K");   /* setupOf ile aynı: dip → trend (HTF YUKARI) → karşı */ }
  parentPort.postMessage({ i0, f: f.join(""), c, p: p.join(""), m: m.join("") });
}

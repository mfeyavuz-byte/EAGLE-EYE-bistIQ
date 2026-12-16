// BACKTEST SONUCUNU GİST'E YAZ (site "Backtest" sekmesi okur). Kullanım: node bot/btsave.mjs /tmp/bt.json — GH_GIST_TOKEN + GIST_ID gerekir.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
/* 2026-12-16: GitHub 403 (yazma sınırı) verince sonuç kayboluyor, iş yeşil kalıyordu → geçici hatada bekle + yeniden dene; yine olmazsa çıkış 1 (iş kırmızı) */
export const gecici = s => s === 0 || s === 403 || s === 429 || s >= 500;   // 0 = ağ/zaman aşımı · 401/404/422 beklemekle düzelmez
export const bekle = (n, retryAfter) => Math.min(300, Math.max(60 * n, +retryAfter || 0)) * 1000;   // GitHub: en az 1 dk, Retry-After varsa o; tavan 5 dk
export async function kaydet(body, { T, G, al = fetch, uyu = ms => new Promise(r => setTimeout(r, ms)), deneme = 4, log = console.log }) {
  for (let n = 1; ; n++) {
    let s = 0, neden = "", ra = null;
    try {
      const r = await al("https://api.github.com/gists/" + G, { method: "PATCH", headers: { Authorization: "Bearer " + T, "Content-Type": "application/json", Accept: "application/vnd.github+json" }, body: JSON.stringify({ files: { "eagle_backtest.json": { content: body } } }), signal: AbortSignal.timeout(30000) });
      if (r.ok) { log("btsave: eagle_backtest.json yazıldı" + (n > 1 ? ` (${n}. deneme)` : "")); return true; }
      s = r.status; ra = r.headers?.get?.("retry-after");
      neden = ` · kalan hak ${r.headers?.get?.("x-ratelimit-remaining") ?? "?"} · ${String((await r.json().catch(() => ({}))).message || "").slice(0, 160)}`;
    } catch (e) { neden = " · " + e.message; }
    const son = n >= deneme || !gecici(s), ms = bekle(n, ra);
    log(`btsave: HTTP ${s || "ağ hatası"}${neden} · deneme ${n}/${deneme}${son ? " → YAZILAMADI" : ` · ${ms / 1000} sn sonra yeniden`}`);
    if (son) return false;
    await uyu(ms);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
const f = process.argv[2], T = process.env.GH_GIST_TOKEN, G = process.env.GIST_ID;
if (!f || !T || !G) { console.log("btsave: dosya/anahtar yok — atlandı"); process.exit(process.env.GITHUB_ACTIONS ? 1 : 0); }
let body; try { body = readFileSync(f, "utf8"); const o = JSON.parse(body); const f2 = process.argv[3]; if (f2) { try { o.src = JSON.parse(readFileSync(f2, "utf8")); body = JSON.stringify(o); } catch {} } } catch (e) { console.log("btsave: JSON okunamadı — atlandı:", e.message); process.exit(process.env.GITHUB_ACTIONS ? 1 : 0); }   // 2. dosya: kaynak bazlı ölçüm (src-backtest.mjs)
if (!(await kaydet(body, { T, G }))) process.exit(1);
}

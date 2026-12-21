// GitHub API yazma bütçe sayacı (abd-bot bot/ghlimit.mjs karşılığı, saf yardımcı)
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
export const GH = { SOFT: 400, HARD: 500 };

export function ghBudget(count, { soft = GH.SOFT, hard = GH.HARD } = {}) {
  const n = Math.max(0, +count || 0);
  const pct = +(n / hard * 100).toFixed(1);
  return { count: n, soft, hard, pct, level: n >= hard ? "hard" : n >= soft ? "soft" : "ok" };
}

export const ghCanWrite = (count, hard = GH.HARD) => (+count || 0) < hard;
export const ghNote = b => (!b ? "" : `GH bütçe: ${b.count}/${b.hard} (%${b.pct}) · ${b.level}`);

/* 🚦 #339 GitHub kotası (2026-12-21: hesap başına 5.000 istek/saat üç kez bitti, bot yalnız "HTTP 403" yazıyordu → neden görülemedi)
   run.mjs doğrudan çalışınca bir kez kurulur (testte kurulmaz): api.github.com yanıtlarını izler (gövdeyi kopyadan okur, çağıran kod değişmez).
   · 403/429 → GitHub mesajı + kalan hak + bekleme yazılır · sınırsa ortak dosya (RUNNER_TEMP) → sonraki süreçler de bilir
   · süre dolana kadar yan gist yazmaları (canlı fiyat, 5/15 dk mum, VİOP, grafik) ağa çıkmaz · ANA gist (defter, site) ve okumalar HEP denenir
   · süreç biterken hesabın kullandığı hak + bu sürecin isteği tek satır: hak hızla erirse hangi dakikada başladığı görünür */
export const GHK = { FILE: join(process.env.RUNNER_TEMP || tmpdir(), "eagle_ghblock.json"), DEF_MS: 10 * 60e3, MIN_MS: 60e3, MAX_MS: 60 * 60e3 };
const API = "https://api.github.com/", hd = (r, k) => r?.headers?.get?.(k) ?? null;
export const ghBlock = (now = Date.now(), file = GHK.FILE) => { try { const j = JSON.parse(readFileSync(file, "utf8")); return j.until > now ? j : null; } catch { return null; } };
export function blockMs(r, now = Date.now()) {   // retry-after → kota yenilenme anı → 10 dk (1–60 dk arası)
  const ra = +hd(r, "retry-after"), rs = +hd(r, "x-ratelimit-reset");
  const ms = ra > 0 ? ra * 1e3 : hd(r, "x-ratelimit-remaining") === "0" && rs > 0 ? rs * 1e3 - now : GHK.DEF_MS;
  return Math.min(GHK.MAX_MS, Math.max(GHK.MIN_MS, ms));
}
export const isLimit = (r, txt = "") => r?.status === 429 || (r?.status === 403 && (hd(r, "x-ratelimit-remaining") === "0" || /rate limit|abuse|secondary/i.test(txt)));
export const yanGist = (url, method, ana) => /^PATCH$/i.test(method || "") && url.startsWith(API + "gists/") && url.slice((API + "gists/").length).split(/[/?]/)[0] !== ana;
const saat = ms => new Date(ms + 3 * 3600e3).toISOString().slice(11, 16);
export const kotaSatir = (k, n) => `GitHub kotası: ${k.used}/${k.limit} kullanıldı (hesap geneli) · yenilenme ${saat(k.reset * 1e3)} · bu süreç ${n} istek`;

export function ghKur({ ana = process.env.GIST_ID, file = GHK.FILE, hedef = globalThis, log = console } = {}) {
  const ag = hedef.fetch, st = { n: 0, kota: null, atlanan: 0 };
  hedef.fetch = async (u, o = {}) => {
    const url = String(u?.url || u); if (!url.startsWith(API)) return ag(u, o);
    const m = o?.method || u?.method || "GET";
    if (yanGist(url, m, ana)) { const b = ghBlock(Date.now(), file); if (b) {
      if (!st.atlanan++) log.error(`[🚦 GitHub sınırı] yan yazmalar ${saat(b.until)}'e kadar bekliyor`);
      return new Response('{"message":"GitHub sınırı: yazma ertelendi"}', { status: 429 }); } }
    st.n++; const r = await ag(u, o);
    try {
      const used = hd(r, "x-ratelimit-used"), res = hd(r, "x-ratelimit-resource");
      if (used != null && (!res || res === "core")) st.kota = { used: +used, limit: +hd(r, "x-ratelimit-limit"), reset: +hd(r, "x-ratelimit-reset") };
      if (r.status === 403 || r.status === 429) {
        let txt = ""; try { txt = (await r.clone().text()).slice(0, 160).replace(/\s+/g, " "); } catch {}
        log.error(`[GitHub] ${m} ${r.status} · kalan ${hd(r, "x-ratelimit-remaining") ?? "?"} · ${txt}`);
        if (isLimit(r, txt)) { const now = Date.now(), until = now + blockMs(r, now); try { writeFileSync(file, JSON.stringify({ until, ts: now, why: `${r.status} ${txt.slice(0, 80)}` })); } catch {}
          log.error(`[🚦 GitHub sınırı] yan yazmalar ${saat(until)}'e kadar bekler`); }
      }
    } catch {}   // izleme hiçbir zaman isteği düşürmez
    return r;
  };
  return st;
}

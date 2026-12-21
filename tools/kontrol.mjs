#!/usr/bin/env node
// 🔎 ZAMANLI KONTROL — TEK SALT OKUR KOMUT (#340): zamanlı oturum birden çok curl/gh komutunda izin penceresine takılıyordu. Yalnız herkese açık adresleri okur, dosya yazmaz.
//   node tools/kontrol.mjs            → canlı durum (tarama, hesap, endeks listesi, koşular, TCMB tablosu)
//   node tools/kontrol.mjs kapi       → haftalık kapı koşusu + eagle_kapi.json
//   node tools/kontrol.mjs hesap [YYYY-MM-DD] → o günden beri Eagle Trader: işlem kârı ↔ faiz, kurulum ve çıkış nedeni dağılımı
import { unseal } from "../bot/seal.mjs";
import { PPK_SONRAKI, TCMB, nakitFaiz } from "../bot/trader.mjs";
import { hesapDeger } from "../bot/fpos-site.mjs";
const G = "https://gist.githubusercontent.com/mfeyavuz-byte/1ed22561b2f2803380f3dfb99cda53e7/raw/", API = "https://api.github.com/repos/mfeyavuz-byte/EAGLE-EYE-bistIQ/actions/";
const al = async u => { try { const r = await fetch(u + (u.includes("?") ? "&" : "?") + "t=" + Date.now(), { signal: AbortSignal.timeout(15e3) }); return r.ok ? unseal(await r.json()) : null; } catch { return null; } };
const once = t => (t ? Math.round((Date.now() - (typeof t === "number" ? t : Date.parse(t))) / 6e4) + " dk önce" : "bilinmiyor"), tl = n => (n >= 0 ? "+" : "−") + Math.abs(Math.round(n)).toLocaleString("tr-TR") + "₺", top = (a, f) => a.reduce((s, x) => s + (f(x) || 0), 0);
export const dagilim = (T, k) => Object.entries(T.reduce((m, t) => { const x = (m[t[k] || "?"] ||= [0, 0]); x[0]++; x[1] += t.pnl || 0; return m; }, {})).sort((a, b) => b[1][1] - a[1][1]).map(([ad, [n, p]]) => `${ad} ${n} (${tl(p)})`).join(" · ");
const kosular = async (yol, n) => { const j = await al(API + yol + "runs?per_page=" + n); return (j?.workflow_runs || []).map(r => `${r.name}: ${r.status === "completed" ? r.conclusion : r.status} · ${Math.round((Date.parse(r.updated_at) - Date.parse(r.run_started_at || r.created_at)) / 6e4)} dk sürdü · ${once(r.updated_at)}`); };
async function main(mod, arg) {
  if (mod === "kapi") { const [k, r] = await Promise.all([al(G + "eagle_kapi.json"), kosular("workflows/kapi-research.yml/", 2)]);
    console.log("🚪 HAFTALIK KAPI\n" + (r.join("\n") || "koşu okunamadı")); if (!k) return console.log("❌ eagle_kapi.json okunamadı"); console.log(`dosya tarihi ${k.d}`);
    for (const [s, x] of Object.entries(k.kurallar || {})) console.log(`${(x.d || k.d) === k.d ? "• bu koşu" : "  eski   "} ${s}: ${x.kanit || "?"} · ${x.d || k.d}${x.sonuc ? " · " + String(x.sonuc).slice(0, 110) : ""}`); return; }
  const p = await al(G + "feybot_paper.json"); if (!p) console.log("❌ kağıt hesap okunamadı");
  if (mod === "hesap") { if (!p) return; const T = (p.trades || []).filter(t => !arg || t.close >= arg), h = T.filter(t => !t.fut), v = T.filter(t => t.fut), log = (p.equityLog || []).filter(e => !arg || e.d >= arg), xu = log.length > 1 && log[0].xu > 0 ? (log.at(-1).xu / log[0].xu - 1) * 100 : null;
    console.log(`🧾 HESAP${arg ? " " + arg + "'den beri" : ""}\nHisse: ${h.length} kapanış ${tl(top(h, t => t.pnl))} · VİOP: ${v.length} kapanış ${tl(top(v, t => t.pnl))}\nToplam nakit faizi (başlangıçtan beri): ${tl(p.intEarned || 0)} · faiz hariç ${tl(hesapDeger(p) - p.start - (p.intEarned || 0))}${xu != null ? ` · XU100 ${xu.toFixed(1)}%` : ""}`);
    if (h.length) console.log(`Kurulum: ${dagilim(h, "setup")}\nÇıkış: ${dagilim(h, "reason")}`); if (v.length) console.log(`VİOP çıkış: ${dagilim(v, "reason")}`); return; }
  const [s, x, r] = await Promise.all([al(G + "eagle_signals.json"), al(G + "eagle_index.json"), kosular("", 5)]);
  console.log(`🛰 CANLI\ntarama ${once(s?.scan?.t ?? s?.scan?.ts ?? s?.ts)} · sürüm ${s?.ver ?? "?"} · Eagle Trader bölümü ${once(s?.trader?.t)}, hesap ${s?.trader?.eq ? Math.round(s.trader.eq).toLocaleString("tr-TR") + "₺" : "?"}`);
  if (p) { const g = (p.atla || []).at(-1)?.d, A = (p.atla || []).filter(a => a.d === g); console.log(`açık: ${Object.keys(p.pos || {}).length} hisse, ${Object.keys(p.fpos || {}).length} VİOP · elenen AL (${g || "—"}): ${Object.entries(A.reduce((m, a) => ((m[a.why] = (m[a.why] || 0) + 1), m), {})).map(([k, n]) => `${k} ${n}`).join(", ") || "yok"}`); }
  console.log(`endeks listesi: ${Object.entries(x?.indices || {}).map(([k, a]) => `${k} ${a?.length ?? 0}`).slice(0, 6).join(", ") || "okunamadı"}\n${r.join("\n")}`);
  const bug = new Date().toISOString().slice(0, 10); console.log(bug > PPK_SONRAKI ? `⚠ TCMB tablosu eski: ${PPK_SONRAKI} PPK kararı bot/trader.mjs TCMB'ye işlenmeli` : `nakit faizi %${+(nakitFaiz(bug) * 100).toFixed(1)} (son değişiklik ${TCMB.at(-1)[0]}, sonraki PPK ${PPK_SONRAKI})`);
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) { await main(process.argv[2] || "canli", process.argv[3]); process.exit(0); }

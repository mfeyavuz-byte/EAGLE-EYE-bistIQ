// CANLI DURUM (canli-durum becerisi): anahtarsız tek komut → gist verisi yaşı · Pages'teki sürüm vs yerel · son Actions koşuları.
// Kullanım: node tools/live.mjs
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { unseal, isSealed } from "../bot/seal.mjs";   // 🔒 yayın şifresi: yerelde PANEL_KEY varsa çözülür, yoksa düz durum dosyası
const G = "https://gist.githubusercontent.com/mfeyavuz-byte/1ed22561b2f2803380f3dfb99cda53e7/raw/", PG = "https://mfeyavuz-byte.github.io/EAGLE-EYE-bistIQ/", REPO = "mfeyavuz-byte/EAGLE-EYE-bistIQ";
const get = (u, txt) => fetch(u + (u.includes("?") ? "&" : "?") + "t=" + Date.now(), { signal: AbortSignal.timeout(8e3) }).then(r => r.ok ? (txt ? r.text() : r.json()) : null).catch(() => null);
const age = ts => { if (!ts) return "?"; const m = Math.round((Date.now() - (ts < 1e12 ? ts * 1e3 : ts)) / 6e4); return m < 120 ? m + " dk" : Math.round(m / 60) + " sa"; };
const cv = s => (String(s || "").match(/CACHE\s*=\s*['"]([^'"]+)/) || [])[1] || "?";
const [sig0, pap0, fund, mcp, bt, sw] = await Promise.all(["eagle_signals.json", "feybot_paper.json", "eagle_fund.json", "eagle_mcp.json", "eagle_backtest.json"].map(f => get(G + f)).concat(get(PG + "sw.js", 1)));
const _enc = isSealed(sig0) || isSealed(pap0), sig = unseal(sig0) || (isSealed(sig0) ? await get(G + "eagle_status.json") : null), pap = unseal(pap0);
if (_enc) console.log("🔒 Yayın şifreli" + (unseal(sig0) ? " (yerel PANEL_KEY ile çözüldü)" : ": ayrıntı için yerelde PANEL_KEY ortam değişkeni (yalnız sağlık/sürüm gösteriliyor)"));
const ts = o => o && (o.ts || o.t || o.scan?.ts || o.u || o.lastRunAt);   // kağıt hesap: lastRunAt
const hp = sig?.health, pl = sig?.pushLast;
/* 🦅 EAGLE TRADER KİLİT DÖKÜMÜ (2026-12-11 Codex denetimi: "hangi kural yeni girişi engelliyor ayrıştırılmalı"): son işlem kaç gün önce + son 10 günde atlanan adayların nedeni */
if (pap?.trades) { const son = pap.trades.map(t => t.close || "").sort().at(-1), gun = son ? Math.round((Date.now() - Date.parse(son)) / 864e5) : null, lim = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10), c = {};
  for (const a of pap.atla || []) if (a.d >= lim) c[a.why] = (c[a.why] || 0) + 1;
  console.log(`EAGLE açık ${Object.keys(pap.pos || {}).length} · son kapanış ${son || "?"}${gun != null ? ` (${gun} gün)` : ""}${pap.savunma ? " · savunma" : ""} · 10 günde atlanan: ${Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + " " + v).join(" · ") || "yok"}${gun > 14 && !Object.keys(pap.pos || {}).length ? " ⚠ uzun süredir işlem yok" : ""}`); }
console.log("BOT   son tarama " + age(hp?.scan) + " · son Telegram komutu " + age(hp?.cmd) + (pl ? " · son bildirim " + age(pl.t) + " (" + (pl.title || "") + ", " + (pl.cihaz ?? pl.ok) + " cihaz" + (pl.err ? ", " + pl.err + " hata" : "") + ")" : ""));
{ const P = await get(G + "eagle_ptr.json"), O = "https://gist.githubusercontent.com/mfeyavuz-byte/", [a, b] = P?.rt?.id ? await Promise.all(["m15.json", "m5.json"].map(f => get(O + P.rt.id + "/raw/" + f))) : [null, null];
  { const { saglikDenetim } = await import("../bot/saglik.mjs"), dk = t => t ? (Date.now() - (t < 1e12 ? t * 1e3 : t)) / 6e4 : null, H = saglikDenetim({ tarama: dk(hp?.scan), m5: dk(b?.ts), m15: dk(a?.ts) }); console.log("SAĞLIK " + (H.seans ? "seans" : "seans dışı") + " · " + (H.uyari.length ? "⚠ " + H.uyari.map(u => `${u.ad} ${u.yas} dk (eşik ${u.esik})`).join(" · ") : "✓ eşik aşımı yok")); }
  console.log("GÜNİÇİ 15 dk " + age(a?.ts) + (a?.d ? ` (${Object.keys(a.d).length} hisse${a.bad?.length ? ", 🔢 bozuk: " + a.bad.slice(0, 5).join(" ") : ""})` : "") + " · 5 dk " + age(b?.ts) + " · 15 dk arşivi " + (P?.m15w?.length || 0) + " hafta" + (P?.rt?.id ? "" : " · (bot ilk seans taramasında açar)")); }
console.log("GIST  sinyal " + age(ts(sig)) + " · kağıt hesap " + age(ts(pap)) + " · F/K " + age(ts(fund)) + " · MCP " + age(ts(mcp)) + " · backtest " + age(ts(bt)));
const loc = cv(readFileSync(new URL("../standalone/sw.js", import.meta.url), "utf8"));
console.log("PAGES canlı " + cv(sw) + " · yerel " + loc + (cv(sw) === loc ? " ✓" : " ✗ (push bekliyor ya da Pages derleniyor)"));
const ah = (() => { try { return execSync("git rev-list --count @{u}..HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return "?"; } })();
console.log("GIT   push bekleyen commit: " + ah);
{ const { tatilUyari } = await import("./tatil-bekci.mjs"), t = tatilUyari(); if (t) console.log("TATİL " + t); }
/* 2026-12-08 (geliştirme 2): iş yeşil ama çıktı yazılmadı mı? Son başarılı Haftalık Backtest'ten sonra eagle_backtest.json yazılmamışsa ya da Hisse Tara ölçümü (src) yoksa uyar (6 Aralık'tan beri 5 koşu sessizce yazamamıştı) */
{ const b = await get(`https://api.github.com/repos/${REPO}/actions/workflows/backtest.yml/runs?per_page=5&status=success`), son = b?.workflow_runs?.[0], bitis = son ? Date.parse(son.updated_at) : 0, yaz = ts(bt) || 0;
  if (son && yaz < bitis - 60 * 60e3) console.log(`⚠ ÇIKTI  Haftalık Backtest ${age(bitis)} önce yeşil bitti ama eagle_backtest.json ${age(yaz)} önce yazılmış → simülasyon/kayıt sessiz düşmüş (github.com/${REPO}/actions/runs/${son.id})`);
  if (bt && !bt.src) console.log("⚠ ÇIKTI  eagle_backtest.json'da Hisse Tara ölçümü (src) yok → site Backtest sekmesi eksik"); }
const ru = await get(`https://api.github.com/repos/${REPO}/actions/runs?per_page=8`);
for (const r of ru?.workflow_runs || []) console.log(`ACT   ${r.name.padEnd(22)} ${r.status === "completed" ? (r.conclusion === "success" ? "✓" : "✗ " + r.conclusion) : "… " + r.status} · ${age(Date.parse(r.updated_at))} önce`);

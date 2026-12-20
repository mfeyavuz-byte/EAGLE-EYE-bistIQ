#!/usr/bin/env node
// 🚦 HAFTALIK CANLI KURAL KAPISI (2026-12-13): her canlı bayrağın kapalı hâlini tools/deney.mjs ile bugünkü canlı tabana karşı ölçer,
// sonucu eagle_kapi.json olarak ana gist'e yazar (bot/kural.mjs okur). Canlı ayara kendisi dokunmaz. Telegram'a gitmez.
// Kullanım: node tools/kapi-olc.mjs [--cache=.simcache/sim.json] [--json=kapi.json]   (CI: .github/workflows/kapi-research.yml, olc-kos ile)
// Çıkış 1: deney hata verdi, hiçbir kural ölçülemedi ya da gist'e yazılamadı (sessiz başarı yok).
import { spawnSync, execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { TERS, KAPI, kapiDosya, kapiMetni, kapiSec, kapiBirles } from "../bot/kural.mjs";
const ROOT = new URL("..", import.meta.url).pathname, arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=").slice(1).join("=");
const B = JSON.parse(readFileSync(ROOT + "bot/bayraklar.json", "utf8")), acik = B.acik || [];
// 🧩 PARÇALI KAPI (#332): önceki sonuç okunur, sonucu en eski KAPI.PARCA kural ölçülür (KAPI_PARCA=0 → hepsi), kalanlar eski sonucuyla korunur
let eski = null; if (process.env.GIST_ID) { const g = await fetch("https://api.github.com/gists/" + process.env.GIST_ID, { headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(30000) }).then(r => r.ok ? r.json() : null).catch(() => null);
  try { eski = JSON.parse(g?.files?.[KAPI.FILE]?.content || "null"); } catch { eski = null; } if (!g) console.log("⚠ önceki kapı sonucu okunamadı: hepsi ilk kez ölçülüyor sayılır"); }
const N = process.env.KAPI_PARCA != null ? +process.env.KAPI_PARCA : KAPI.PARCA, olculen = N > 0 ? kapiSec(acik, eski, N) : acik.filter(b => TERS[b.sen]).map(b => b.sen), sen = olculen.map(s => TERS[s]);
const defter = () => JSON.parse(readFileSync(ROOT + "bot/kural-defteri.json", "utf8")).kurallar;
if (!sen.length) { console.error("❌ ölçülecek canlı bayrak yok"); process.exit(1); }
const n0 = defter().length;
console.log(`🚦 Canlı kural kapısı (parça ${olculen.length}/${acik.filter(b => TERS[b.sen]).length}, sonucu en eski olanlar): ${olculen.join(", ")} → kapalı hâlleri ${sen.join(", ")} ↔ B`);
const r = spawnSync(process.execPath, [ROOT + "tools/deney.mjs", "--sen=" + sen.join(","), ...(arg("cache") ? ["--cache=" + arg("cache")] : [])], { cwd: ROOT, stdio: "inherit" });
const yeni = defter().slice(n0);
let sha = process.env.GITHUB_SHA || ""; try { sha ||= execSync("git rev-parse HEAD", { cwd: ROOT }).toString().trim(); } catch {}
const K = kapiBirles(acik, kapiDosya(acik, yeni, { d: new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }), sha: sha.slice(0, 7) || null, run: process.env.GITHUB_RUN_ID || null }), eski, olculen);
console.log("\n" + kapiMetni(K));
if (arg("json")) writeFileSync(arg("json"), JSON.stringify(K, null, 1));
const olc = olculen.filter(s => K.kurallar[s]?.kanit !== "olculemedi").length;
if (r.status !== 0 || !olc) { console.error(`::error::Kapı ölçümü eksik: deney çıkış ${r.status}, ölçülen ${olc}/${sen.length}; gist'e yazılmadı (bot eski sonuçla devam eder)`); process.exit(1); }
const T = process.env.GH_GIST_TOKEN, G = process.env.GIST_ID;
if (!T || !G) { if (process.env.GITHUB_ACTIONS) { console.error("::error::GIST_ID / GH_GIST_TOKEN yok: kapı sonucu yazılamadı"); process.exit(1); } console.log("(yerel: gist anahtarı yok, yalnız ekrana yazıldı)"); process.exit(0); }
const w = await fetch("https://api.github.com/gists/" + G, { method: "PATCH", headers: { Authorization: "Bearer " + T, "Content-Type": "application/json", Accept: "application/vnd.github+json" },
  body: JSON.stringify({ files: { [KAPI.FILE]: { content: JSON.stringify(K) } } }), signal: AbortSignal.timeout(30000) }).catch(e => ({ ok: false, status: e.message }));
if (!w.ok) { console.error(`::error::${KAPI.FILE} yazılamadı: ${w.status}`); process.exit(1); }
console.log(`🚦 ${KAPI.FILE} yazıldı (${olc}/${sen.length} kural ölçüldü)`);

#!/usr/bin/env node
// 🩺 3 Bot Tek Komut Sağlık Panosu: US IQ + bistIQ + kriptoIQ (git durumu + canlı yayın yaşı + açık pozisyonlar)
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const REPOS = [
  { ad: "US IQ", dir: "/Users/fey/Desktop/abd-bot" },
  { ad: "bistIQ", dir: "/Users/fey/Desktop/bist-bot" },
  { ad: "kriptoIQ", dir: "/Users/fey/Desktop/kriptopara-bot" }
];
const git = (dir, args) => { try { return execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", timeout: 5000 }).trim(); } catch { return "—"; } };
const yas = ts => { if (!(ts > 0)) return "—"; const dk = Math.round((Date.now() - ts) / 6e4); return dk < 60 ? `${dk} dk önce` : dk < 1440 ? `${(dk / 60).toFixed(1)} sa önce` : `${(dk / 1440).toFixed(1)} gün önce`; };
const jget = async u => { try { const r = await fetch(`${u}?t=${Date.now()}`, { signal: AbortSignal.timeout(10000) }); return r.ok ? await r.json() : null; } catch { return null; } };

console.log("🩺 EAGLE EYE · 3 BOT SAĞLIK PANOSU");
console.log("=".repeat(64));
for (const r of REPOS) {
  if (!existsSync(r.dir)) { console.log(`${r.ad.padEnd(10)} | klasör yok`); continue; }
  const head = git(r.dir, ["log", "-1", "--format=%h %cs %s"]).slice(0, 52);
  const st = git(r.dir, ["status", "-sb"]).split("\n");
  const dirty = st.length > 1 ? `${st.length - 1} değişiklik` : "temiz";
  console.log(`${r.ad.padEnd(10)} | ${st[0].replace("## ", "").padEnd(28)} | ${dirty.padEnd(12)} | ${head}`);
}
console.log("-".repeat(64));
const [bp, bs, kp] = await Promise.all([
  jget("https://gist.githubusercontent.com/mfeyavuz-byte/1ed22561b2f2803380f3dfb99cda53e7/raw/feybot_paper.json"),
  jget("https://gist.githubusercontent.com/mfeyavuz-byte/1ed22561b2f2803380f3dfb99cda53e7/raw/eagle_signals.json"),
  jget("https://raw.githubusercontent.com/mfeyavuz-byte/EAGLE-EYE-kripto-IQ/durum/panel.json")
]);
if (bp) {
  const eq = bp.equityLog?.at(-1)?.eq, pN = Object.keys(bp.pos || {}).length, fN = Object.keys(bp.fpos || {}).length;
  console.log(`🇹🇷 bistIQ  | yayın: ${yas(bs?.ts || bp.lastRunAt)} | değer: ${eq ? Math.round(eq).toLocaleString("tr-TR") + "₺" : "—"} | ${pN} hisse · ${fN} VİOP`);
} else console.log("🇹🇷 bistIQ  | canlı veri okunamadı");
if (kp) {
  const eq = kp.defter?.kasa?.egri?.at(-1)?.[1], ac = kp.defter?.acik?.length || 0, pz = kp.defter?.kasa?.poz?.length || 0;
  console.log(`🪙 kriptoIQ | yayın: ${yas(kp.t)} | kasa: ${eq ? "$" + Math.round(eq) : "—"} | ${ac} sinyal · ${pz} poz · ${kp.rej?.durum || "—"}`);
} else console.log("🪙 kriptoIQ | canlı veri okunamadı");
console.log("🇺🇸 US IQ    | site: https://mfeyavuz-byte.github.io/EAGLE-EYE-US-IQ/ (şifreli gist)");

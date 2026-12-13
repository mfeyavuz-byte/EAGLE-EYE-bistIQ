#!/usr/bin/env node
// 🧾 ÖLÇÜM KOŞUCUSU (2026-12-13): herhangi bir ölçüm komutunu koşar, çıktının başına KİMLİK yazar (aralık · evren · mod · bayraklar · commit · run),
// tam metni saklar (bot/btrapor.mjs: CI'da gist, yerelde rapor/). Telegram'a GÖNDERMEZ.
// Kullanım: node tools/olc-kos.mjs --ad "Kırılım ölçümü" [--evren "ilk 200"] [--mod "günlük"] [--aralik 2017-01-02→2026-12-11] -- node tools/kirilim-olc.mjs …
// Çıkış kodu: ölçüm hata verdiyse ya da rapor yazılamadıysa 1 (sessiz başarı yok). --json=dosya: kimlik + sonuç JSON (iş akışı özeti için).
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { kimlik, kimlikMetni, btSave } from "../bot/btrapor.mjs";
const A = process.argv.slice(2), i = A.indexOf("--");
if (i < 0 || !A[i + 1]) { console.error("❌ kullanım: node tools/olc-kos.mjs --ad AD [--evren E] [--mod M] [--aralik A→B] -- komut …"); process.exit(2); }
const O = A.slice(0, i), cmd = A.slice(i + 1), opt = k => { const j = O.indexOf(k); return j >= 0 ? O[j + 1] : (O.find(x => x.startsWith(k + "=")) || "").split("=").slice(1).join("=") || null; };
const [from, to] = (opt("--aralik") || "").split(/→|->|\.\./).map(s => s.trim() || null);
const out = []; const rc = await new Promise(res => { const p = spawn(cmd[0], cmd.slice(1), { stdio: ["ignore", "pipe", "pipe"] });
  p.stdout.on("data", b => { process.stdout.write(b); out.push(b); }); p.stderr.on("data", b => { process.stderr.write(b); out.push(b); });
  p.on("error", e => { out.push(Buffer.from("⚠ komut başlatılamadı: " + e.message + "\n")); res(127); }); p.on("close", c => res(c ?? 1)); });
let txt = Buffer.concat(out).toString("utf8"); if (rc) txt += `\n⚠ ÖLÇÜM HATASI: çıkış kodu ${rc} (rapor eksik olabilir)`;
const k = kimlik({ ad: opt("--ad"), from, to, evren: opt("--evren"), mod: opt("--mod"), txt });
console.log("\n" + kimlikMetni(k));
const r = await btSave(k, txt);
if (opt("--json")) writeFileSync(opt("--json"), JSON.stringify({ kimlik: k, rc, kayit: r.ok ? r.yer : null, hata: r.ok ? null : r.why }, null, 1));
if (!r.ok) { console.error(`::error::Ölçüm raporu saklanamadı: ${r.why}`); process.exit(1); }
console.log(`🧾 rapor saklandı: ${r.yer} · ${r.rep.len} karakter${r.rep.cut ? " · ⚠ KESİLDİ" : ""}`);
process.exit(rc ? 1 : 0);

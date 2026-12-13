// Stop kancası için önbellekli check (2026-12-13): tools/check.mjs yalnız KOD değiştiyse ve o içerik daha önce geçmediyse koşar.
// Kod = bot/ standalone/ tools/ altındaki .mjs .js .html .json + kanca/ayar (.claude/hooks/*.mjs, .claude/settings.json) + .github/workflows/*.yml.
// md, beceri, istek defteri değişikliği check'i tetiklemez (check.mjs'in md kilitleri yine yayinla.sh ve CI'da koşar).
// Önbellek: <git dizini>/check-kanca.json (worktree başına ayrı) — son geçen içerik özeti. Elle: node tools/check-kanca.mjs
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
const R = new URL("..", import.meta.url).pathname, git = a => execFileSync("git", a, { cwd: R, encoding: "utf8" });
const KOD = /^(bot|standalone|tools)\/.*\.(mjs|js|html|json)$|^\.claude\/(hooks\/.*\.mjs|settings\.json)$|^\.github\/workflows\/.*\.ya?ml$/;
const dosyalar = git(["status", "--porcelain", "-z", "--untracked-files=all", "--", "bot", "standalone", "tools", ".claude/hooks", ".claude/settings.json", ".github/workflows"]).split("\0").filter(l => /^.. ./.test(l))   /* -z: yeniden adlandırmada eski yol durum öneksiz gelir → atlanır */
  .map(l => l.slice(3)).filter(f => KOD.test(f)).sort();
if (!dosyalar.length) process.exit(0);
const h = createHash("sha1"); for (const f of dosyalar) { h.update(f + "\0"); h.update(existsSync(R + f) ? readFileSync(R + f) : "silindi"); }
const ozet = h.digest("hex"), ON = resolve(R, git(["rev-parse", "--git-dir"]).trim(), "check-kanca.json");
let eski = null; try { eski = JSON.parse(readFileSync(ON, "utf8")).ozet; } catch {}
if (eski === ozet) process.exit(0);
try { execFileSync(process.execPath, [R + "tools/check.mjs"], { cwd: R, encoding: "utf8", stdio: "pipe" }); }
catch (e) { console.error("KANCA: tools/check.mjs başarısız — bitirmeden önce düzelt:\n" + String(e.stdout || "").split("\n").filter(l => l.includes("✗")).slice(0, 15).join("\n")); process.exit(2); }
writeFileSync(ON, JSON.stringify({ ozet, t: new Date().toISOString(), dosya: dosyalar.length }));

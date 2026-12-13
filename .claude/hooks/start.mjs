// OTURUM BAŞI (SessionStart): canlı durumun tek satır özeti (≤ 4 sn; ayrıntı: node tools/live.mjs) + devir dosyaları hatırlatması.
import { execSync } from "node:child_process";
const sh = c => { try { return execSync(c, { cwd: process.env.CLAUDE_PROJECT_DIR || ".", timeout: 3e3, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return ""; } };
const G = "https://gist.githubusercontent.com/mfeyavuz-byte/1ed22561b2f2803380f3dfb99cda53e7/raw/";
const j = await fetch(`${G}eagle_signals.json?t=${Date.now()}`, { signal: AbortSignal.timeout(4e3) }).then(r => r.json()).catch(() => null);
const ts = j?.ts || j?.scan?.ts || j?.t, age = ts ? Math.round((Date.now() - (ts < 1e12 ? ts * 1e3 : ts)) / 60e3) + " dk" : "?";
const head = sh("git rev-parse --short HEAD"), ahead = sh("git rev-list --count @{u}..HEAD"), dirty = sh("git status --porcelain -- bot standalone tools | wc -l").trim();
import { readFileSync } from "node:fs";
const bek = (() => { try { return readFileSync(new URL("../../BEKLEYEN.md", import.meta.url), "utf8").split("\n").filter(l => l.startsWith("- [ ]")).map(l => l.slice(6).split(" · ")[0]); } catch { return []; } })();
const tat = await import(new URL("../../tools/tatil-bekci.mjs", import.meta.url)).then(m => m.tatilUyari()).catch(() => "");
console.log(`Canlı: sinyal ${age} önce · yerel ${head}${+ahead ? ` · ${ahead} commit push bekliyor (kullanıcı: git push)` : ""}${+dirty ? ` · ${dirty} dosya commit edilmedi` : ""} · Önce oku: .claude/skills/proje-hafizasi/HARITA.md (≤ 5 KB), FEY-BOT-3-DEVIR.md, .claude/skills/oneri/ISTEKLER.md, IS-LISTESI.md yalnız açıklar (grep -n '^- \\[ \\]')`);
/* 📋 İstek zinciri (2026-12-08): bağlanmamış mesaj + onay bekleyen teslim */
try { const { execSync } = await import("node:child_process"), R = new URL("../../", import.meta.url).pathname, o = execSync("node tools/istek.mjs denetim zincir 2>/dev/null | head -1; true", { cwd: R, timeout: 4000 }).toString().trim(), D = readFileSync(R + ".claude/istek/defter.jsonl", "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)), t = D.filter(x => x.durum === "teslim"), a = D.filter(x => x.durum === "acik");
  console.log(`${/[1-9]\d* BAĞLANMAMIŞ/.test(o) ? "🔴 COMMIT ATILAMAZ: bağlanmamış mesaj var → node tools/istek.mjs denetim zincir\n" : ""}📋 İstek zinciri: ${o.replace(/^📋 /, "")} · ${a.length} yapılıyor · ${t.length} teslim (onayın bekleniyor${t.length ? ": " + t.slice(0, 6).map(x => "#" + x.id).join(" ") : ""}) → node tools/istek.mjs rapor`); } catch {}
if (bek.length) console.log(`⏳ ${bek.length} karar bekliyor (BEKLEYEN.md): ${bek.join(" · ")}`);
if (tat) console.log(tat);
/* 2026-12-08: tarihli hatırlatma — BEKLEYEN satırı "12 ARALIK HATIRLAT" 2026-12-12 ve sonrasında öne çıkar (kullanıcı: "12 aralıkta hatırlat") */
if (new Date().toISOString().slice(0, 10) >= "2026-12-12" && bek.some(l => l.includes("12 ARALIK HATIRLAT"))) console.log("🔔 BUGÜN SOR: 12 Aralık hatırlatması → ORB + TTM yeniden ölçüm (4c) (run.mjs bölme 4d 2026-12-13 yapıldı)");

// 🔀 paralel oturum kilidi testi (#246): gerçek geçici git deposu + worktree üzerinde .claude/hooks/kilit.mjs kararları
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os"; import { join } from "node:path";
const H = new URL("../.claude/hooks/kilit.mjs", import.meta.url).pathname, R = mkdtempSync(join(tmpdir(), "kp-")), g = (...a) => execFileSync("git", ["-C", R, ...a], { stdio: "ignore" });
g("init", "-q", "-b", "main"); g("config", "user.email", "t@t"); g("config", "user.name", "t"); writeFileSync(join(R, "a.txt"), "1"); g("add", "."); g("commit", "-qm", "i"); g("branch", "yan");
const W = join(R, ".claude/worktrees/w"); g("worktree", "add", "-q", W, "yan");
const karar = (command, cwd = R) => { const o = spawnSync("node", [H], { input: JSON.stringify({ tool_name: "Bash", tool_input: { command }, cwd }), encoding: "utf8" }).stdout; return /"ask"/.test(o) ? "sor" : /"deny"/.test(o) ? "yasak" : "serbest"; };
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
ok(karar(`git -C ${R} merge yan`) === "serbest", "temiz ana klasörde birleştirme serbest");
writeFileSync(join(R, "a.txt"), "2");   /* commit edilmemiş iş */
for (const c of [`git -C ${R} merge yan`, `cd ${R} && git pull`, `git -C ${R} rebase yan`, `git -C ${R} switch yan`, `git -C ${R} checkout yan`, `git -C ${R} reset --hard HEAD`, `git -C ${R} stash`, `git -C ${R} cherry-pick abc`])
  ok(karar(c) === "sor", `paralel oturum: açık iş varken sorar → ${c.replace(R, "ANA")}`);
for (const c of [`git -C ${R} checkout -- a.txt`, `git -C ${R} commit -am x`, `git -C ${R} status`, `git -C ${R} diff`, `git -C ${R} stash list`, `git -C ${R} log --oneline -3`, `ISTEK=1 bash tools/yayinla.sh "m"`])
  ok(karar(c) === "serbest", `açık işte serbest → ${c.replace(R, "ANA")}`);
ok(karar(`git -C ${W} merge main`) === "serbest" && karar("git merge main", W) === "serbest", "oturumun kendi dalında (worktree) birleştirme serbest");
ok(karar("git merge yan") === "sor", "komutta klasör yoksa oturum klasörü (cwd) esas alınır");
rmSync(R, { recursive: true, force: true });
console.log(fail ? `✗ ${fail} hata` : "✓ paralel oturum kilidi testleri geçti"); process.exitCode = fail ? 1 : 0;

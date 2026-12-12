// 🔒 KİLİT KANCASI (PreToolUse: Edit · Write · MultiEdit · NotebookEdit · Bash): kullanıcının "ben demeden değiştirme" dedikleri.
//   yazı tipi (The New Money: Mona Sans 15px/1.45) · uygulama simgesi/logo · robot emojisi (yasak, 🦾) · standalone-yedek-v7.3 (dokunulmaz).
//   🛡 Dış kod kilidi ayrı dosyada: .claude/hooks/dis-kod.mjs (abd-bot ve kriptopara-bot ile birebir aynı).
import { readFileSync } from "node:fs";
let inp = {}; try { inp = JSON.parse(readFileSync(0, "utf8")); } catch { process.exit(0); }
const t = inp.tool_name || "", x = inp.tool_input || {}, path = String(x.file_path || x.notebook_path || ""), cmd = String(x.command || "");
const out = (d, r) => { console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: d, permissionDecisionReason: r } })); process.exit(0); };
const newTxt = [x.new_string, x.content, x.new_source, ...(x.edits || []).map(e => e.new_string)].filter(Boolean).join("\n");
const oldTxt = [x.old_string, ...(x.edits || []).map(e => e.old_string)].filter(Boolean).join("\n");
if ((newTxt + cmd).includes("\u{1F916}")) out("deny", "🔒 Robot emojisi kullanıcı tarafından yasaklandı: yerine 🦾 kullan.");
if (/standalone-yedek-v7\.3/.test(path) || (/standalone-yedek-v7\.3/.test(cmd) && !/^\s*(ls|cat|grep|git (diff|log|status))\b/.test(cmd))) out("deny", "🔒 standalone-yedek-v7.3 klasörüne asla dokunulmaz (kullanıcı kuralı).");
const ICON = /standalone\/(apple-touch-icon|icon-\d+|eagle-logo|bist-logo|favicon[\w-]*)\.(png|ico)/;
const FONT = /Mona Sans|font-family:'Mona|fonts\/|15px\/1\.45/;
if (["Edit", "Write", "MultiEdit", "NotebookEdit"].includes(t)) {
  if (ICON.test(path)) out("ask", "🔒 Simge kilidi: uygulama simgesi/logo değişecek. Kullanıcı AÇIKÇA istedi mi?");
  if (/standalone\/(index|bot)\.html$/.test(path) && t !== "Write" && FONT.test(oldTxt)) out("ask", "🔒 Yazı tipi kilidi (The New Money · Mona Sans): kullanıcı istemeden değişmez. Onaylıyor musun?");
}
if (t === "Bash" && ICON.test(cmd) && /\b(cp|mv|rm|sips|convert|magick)\b|>/.test(cmd)) out("ask", "🔒 Simge kilidi: komut simge/logo dosyalarına dokunuyor. Kullanıcı AÇIKÇA istedi mi?");
/* 🔀 PARALEL OTURUM KİLİDİ (2026-12-12 #246, kullanıcı "b kısımlarını yap"): başka oturum ana klasöre değil kendi dalına yazar.
   Ana klasörde (worktree değil) commit edilmemiş iş varken birleştirme / çekme / yeniden temellendirme / dal değiştirme / sert sıfırlama / stash → kullanıcıya sorulur.
   Serbest: commit, `git checkout -- dosya`, diff/log/status, yayinla.sh. */
if (t === "Bash" && /\bgit\b/.test(cmd)) {
  const GIT = /\bgit\s+(-C\s+\S+\s+)?(merge|pull|rebase|cherry-pick|am|switch|stash(?!\s+(list|show)\b)|reset\s+(--hard|--merge|--keep)|checkout\s+(?!--\s)(-[bB]\s+)?[\w./-]+\s*($|[;&|]))/;
  if (GIT.test(cmd)) {
    const { execFileSync } = await import("node:child_process");
    const m = cmd.match(/\bgit\s+-C\s+("[^"]+"|'[^']+'|\S+)/) || cmd.match(/\bcd\s+("[^"]+"|'[^']+'|[^\s;&|]+)/), home = process.env.HOME || "";
    const dir = (m ? m[1].replace(/^["']|["']$/g, "").replace(/^~(?=\/|$)/, home).replace(/^\$HOME(?=\/|$)/, home) : inp.cwd) || process.cwd();
    try {
      const top = execFileSync("git", ["-C", dir, "rev-parse", "--show-toplevel"], { encoding: "utf8", timeout: 4000 }).trim();
      const gd = execFileSync("git", ["-C", dir, "rev-parse", "--git-dir"], { encoding: "utf8", timeout: 4000 }).trim();
      const ana = !/\/worktrees\//.test(gd), kirli = execFileSync("git", ["-C", top, "status", "--porcelain", "--untracked-files=no"], { encoding: "utf8", timeout: 8000 }).trim();
      if (ana && kirli) out("ask", `🔀 Paralel oturum kilidi: ana klasörde (${top.split("/").pop()}) commit edilmemiş ${kirli.split("\n").length} dosya var; birleştirme/dal değiştirme/sıfırlama başka bir oturumun açık işini bozabilir. Başka oturum kendi dalına yazar, birleştirmeyi bu klasörün sahibi yapar. Kullanıcı onayladı mı?`);
    } catch {}
  }
}
process.exit(0);

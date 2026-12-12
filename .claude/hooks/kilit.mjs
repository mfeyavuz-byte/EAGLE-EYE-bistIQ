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
process.exit(0);

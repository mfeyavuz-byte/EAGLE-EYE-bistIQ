// 🧪 kuru.yml (#291): bulutta kuru koşu — yalnız okuma izni, Telegram/gist yazımı yok, okumalar dışarı çıkmaz
import { readFileSync } from "node:fs";
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const Y = readFileSync(new URL("../.github/workflows/kuru.yml", import.meta.url), "utf8"), C = readFileSync(new URL("../tools/kuru-ci.sh", import.meta.url), "utf8"), K = readFileSync(new URL("../tools/kuru.mjs", import.meta.url), "utf8");
ok(/permissions:\n  contents: read\n/.test(Y) && !/write/.test(Y), "kuru.yml: yalnız contents: read, yazma izni yok");
ok(!/upload-artifact|actions\/cache/.test(Y), "kuru.yml: okumalar runner dışına çıkmaz (artifact/önbellek yok)");
ok(/TG_TOKEN=kuru TG_CHAT=0/.test(C) && /GH_GIST_TOKEN=kuru/.test(C) && /--import \.\/tools\/kuru\.mjs bot\/run\.mjs/.test(C), "kuru-ci: bot sahte Telegram/gist anahtarıyla, kuru.mjs altında koşar");
ok(/api\\\.telegram\\\.org/.test(K) && /h\.delete\("authorization"\)/.test(K), "kuru.mjs: Telegram çağrısı yakalanır, gist anahtarı yalnız okumada");
ok(/matrix:\n\s+mod: \[summary, preopen, portfolio, data, live, cmd, poll, manual, komut\]/.test(Y), "kuru.yml: 9 bot modu (komut: 32 Telegram komutu)");
console.log(fail ? `✗ ${fail} hata` : "✓ kuru.yml testleri geçti"); process.exit(fail ? 1 : 0);

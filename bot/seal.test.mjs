// 🔒 YAYIN ŞİFRESİ TESTİ (2026-12-10) — ağsız. Çalıştır: node bot/seal.test.mjs
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
const { seal, unseal, sealOn, sealFiles, isSealed, SEAL } = await import("./seal.mjs");
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const P = "deneme-anahtari-123", st = { cash: 100000, pos: { THYAO: { lot: 10 } }, trades: [{ sym: "ASELS", pnl: 50 }] };
const S = seal(st, P);
ok(isSealed(S) && !JSON.stringify(S).includes("THYAO") && !JSON.stringify(S).includes("cash"), "şifreli dosyada pozisyon/nakit okunmuyor");
ok(JSON.stringify(unseal(S, P)) === JSON.stringify(st), "doğru anahtarla birebir geri gelir");
ok(unseal(S, "yanlis-anahtar-99") === null && unseal(S, undefined) === null, "yanlış ya da eksik anahtar → null (bot bunu READ_FAILED sayar, sıfırlamaz)");
ok(unseal(st, P) === st && unseal(null, P) === null, "düz veri olduğu gibi döner (geçiş kırılmaz)");
ok(!sealOn(undefined) && !sealOn("kisa") && sealOn(P), "PANEL_KEY yok/kısa → şifre kapalı");
const F = { "feybot_paper.json": { content: JSON.stringify(st) }, "eagle_signals.json": { content: JSON.stringify({ ts: 5, ver: "abc", scan: { t: 4 }, al: ["X"] }) }, "eagle_ptr.json": { content: "{\"a\":1}" } };
ok(sealFiles(F, undefined) === F, "anahtar yoksa dosyalar düz gider (bugünkü davranış)");
const G = sealFiles(F, P);
ok(isSealed(JSON.parse(G["feybot_paper.json"].content)) && isSealed(JSON.parse(G["eagle_signals.json"].content)) && G["eagle_ptr.json"].content === "{\"a\":1}", "yalnız kağıt hesap + site/sinyal dosyası şifrelenir, öteki dosyalar düz");
const T = JSON.parse(G["eagle_status.json"].content); ok(T.ts === 5 && T.ver === "abc" && T.scanT === 4 && !("al" in T), "düz durum dosyası: yalnız zaman/sürüm/sağlık (sinyal yok)");
const R = botKaynak();
ok(/if \(isSealed\(o\)\) \{ const u = unseal\(o\); if \(u == null\) \{[^}]*return READ_FAILED; \}/.test(R) && /body: JSON\.stringify\(\{ files: sealFiles\(files\) \}\)/.test(R), "bot: okumada çözülemeyen şifre READ_FAILED, yazmada şifre");
const A = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8"), B = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
ok(A.includes(`"${SEAL.SALT}"`) && A.includes(String(SEAL.ITER)) && B.includes(`"${SEAL.SALT}"`) && B.includes(String(SEAL.ITER)), "uygulama + site aynı tuz ve tur sayısıyla çözer");
ok(/<meta name="robots" content="noindex/.test(A) && /<meta name="robots" content="noindex/.test(B), "arama motorları dizinlemez (noindex)");
for (const w of ["trade.yml", "backtest.yml"]) ok(/PANEL_KEY: \$\{\{ secrets\.PANEL_KEY \}\}/.test(readFileSync(new URL("../.github/workflows/" + w, import.meta.url), "utf8")), `iş akışı ${w}: PANEL_KEY ortamda (secret yoksa boş → düz yayın)`);
console.log(fail ? `✗ ${fail} hata` : "✓ yayın şifresi testleri geçti"); process.exit(fail ? 1 : 0);

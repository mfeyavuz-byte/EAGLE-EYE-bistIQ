// 🌅 AÇILIŞ ÖNCESİ RAPOR testi (2026-12-08): açılış yönü tahmini ölçümle aynı kuralı mı kullanıyor, iş akışı 09:45'te tek sefer mi çağırıyor.
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
import { acilisTahmin } from "./run.mjs";
import { olc } from "./acilis-olc.mjs";
let fail = 0;
const ok = (c, m) => { if (c) console.log("  ✓ " + m); else { console.log("  ✗ " + m); fail++; } };
const H = 3600e3, t0 = Date.parse("2026-12-07T00:00:00Z"), es = (k15, k6, kSon) => [
  { ts: t0 + 13 * H, close: 6000 }, { ts: t0 + 14 * H, close: k15 },            // 14:00 mumu 15:00 UTC'de kapanır = BIST kapanış referansı
  { ts: t0 + 20 * H, close: 6010 }, { ts: t0 + 29 * H, close: k6 },             // ertesi gün 05:00 mumu (06:00 UTC kapanır)
  { ts: t0 + 30 * H, close: kSon }];                                             // 06:00 mumu henüz kapanmadı (06:45'te) → kullanılmaz
const now = Date.parse("2026-12-08T06:45:00Z");
const A = acilisTahmin(es(6000, 5970, 1), "2026-12-07", now);
ok(A?.k === "asagi" && Math.abs(A.ch + 0.005) < 1e-9, "−%0,5 gece → AŞAĞI (kapanmamış mum yok sayılır)");
ok(/AŞAĞI/.test(A.line) && /normalde %\d+/.test(A.line), "aşağı satırı ölçüm tabanını yazıyor");
ok(acilisTahmin(es(6000, 6030, 1), "2026-12-07", now)?.k === "yukari", "+%0,5 → YUKARI");
ok(acilisTahmin(es(6000, 6010, 1), "2026-12-07", now)?.k === "notr", "+%0,17 → belirgin değil");
ok(acilisTahmin(es(6000, 5982, 1), "2026-12-07", now)?.k === "asagi", "tam −%0,3 eşik → AŞAĞI (ölçümle aynı ≤)");
ok(acilisTahmin([{ ts: now - H, close: 6000 }], "2026-12-07", now) === null, "BIST kapanışı öncesi mum yoksa tahmin yok");
const J = JSON.parse(readFileSync(new URL("./acilis-olc.json", import.meta.url)));
ok(J.P2_ES_gece_03?.gecti === true && J.P2_ES_gece_03.plasebo >= 95, "kullanılan ölçüm geçmiş (3 dönem + plasebo ≥ %95)");
const R = olc([...Array(90)].map((_, i) => ({ d: "2026-01-" + i, p: i % 2 ? 0.01 : -0.01, g: i % 2 ? 0.004 : -0.004 })));
ok(R.gecti && R.asagi.asagiAcilis === 1, "olc: kusursuz tahminci geçer");
const Z = olc([...Array(90)].map((_, i) => ({ d: "x" + i, p: i % 2 ? 0.01 : -0.01, g: 0.004 })));
ok(!Z.gecti, "olc: hep yukarı açılan piyasada tahminci geçmez (taban tuzağı)");
const Y = readFileSync(new URL("../.github/workflows/trade.yml", import.meta.url), "utf8");
ok(/-ge 0945 \]; then PO=1; EAGLE_MODE=preopen/.test(Y), "trade.yml: açılış beklerken 09:45'te bir kez preopen");
const S = botKaynak();
ok(/st\.preDay === d\)/.test(S) && /=== "preopen"\) return runPreopenMode/.test(S), "bot: günde 1 kez (st.preDay) + mod bağlı");
ok(/st === READ_FAILED[^\n]*Açılış öncesi: gist okunamadı/.test(S), "gist okunamazsa gönderilmez (READ_FAILED korunur)");
ok(/aday\.map\(x => scanOne/.test(S) && !/rk\(x\) < 150\)\.map\(x => scanOne/.test(S) && !/S\.slice\(0, 15\)\.map\(sigLine/.test(S), "Yeni AL: hacim/puan süzgeci yok, AL olan hepsi yazılır (kullanıcı 2026-12-08)");
console.log(fail ? `✗ ${fail} hata` : "✓ açılış öncesi testleri geçti"); process.exit(fail ? 1 : 0);

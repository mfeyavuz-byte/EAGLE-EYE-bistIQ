// 🧊 EAGLE TRADER KİLİDİ testi (2026-12-10, kullanıcı "görünür yap"): soğuma elemesi atlanan kaydına girer ama karar aynı kalır; site kilidi bitiş tarihiyle gösterir.
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
import { kilitOzet, setupPauses } from "./run.mjs";
let fail = 0;
const ok = (c, m) => { if (c) console.log("  ✓ " + m); else { console.log("  ✗ " + m); fail++; } };
const T = [...Array(10)].map((_, i) => ({ sym: "X" + i, setup: "dip", pnl: -100, close: i === 9 ? "2026-11-23" : "2026-08-0" + (i % 9 + 1) }));
const K = kilitOzet({ trades: T, savunma: true }, "2026-12-08", false);
ok(K.tam && K.dur[0].k === "dip" && K.dur[0].bitis === "2026-12-23", "savunma + dip soğumada → tam kilit, bitiş 23 Aralık");
ok(K.dur[0].bitis === new Date(Date.parse("2026-12-08") + setupPauses(T, "2026-12-08").dip.daysLeft * 864e5).toISOString().slice(0, 10), "bitiş tarihi karar kuralıyla (setupPauses) aynı hesaptan");
ok(!kilitOzet({ trades: T, savunma: false }, "2026-12-08").tam, "savunma yoksa tam kilit değil (yalnız soğuma)");
ok(!kilitOzet({ trades: T, savunma: true }, "2026-12-24").tam && kilitOzet({ trades: T }, "2026-12-24").dur.length === 0, "30 gün dolunca soğuma kalkar");
ok(kilitOzet(null).dur.length === 0, "durum yoksa hata vermez");
const R = botKaynak() + readFileSync(new URL("./trader-site.mjs", import.meta.url), "utf8");
ok(/let candidates = signals\.filter\(s => s\.signal === "AL" && !st\.pos\[s\.sym\] && !s\.blackout && !s\.weakFund\);/.test(R) && /candidates = candidates\.filter\(f\); \};\n  _atla\("soğuma", s => !disabled\.has\(setupOf\(s\)\)\);/.test(R), "soğuma elemesi rejimden ÖNCE, atlanan kaydına 'soğuma' ile (aday listesi eskisiyle aynı)");
ok(/kilit: kilitOzet\(st\)/.test(R), "siteye kilit özeti gidiyor");
const B = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
ok(/Savunma: dip soğumada \(.*öteki kurulumlar açık \(en fazla 2 pozisyon, yarım risk\)/.test(B) && /"aaaaaaaaeeaa"\[m\]/.test(B), "site: kilit satırı, doğru ek (Aralık'a, Eylül'e)");
ok(/buzYok: true,/.test(R) && /const _buz = defensive && cfg\.buzYok && disabled\.has\("dip"\);/.test(R) && /if \(defensive && !_buz\) _atla\("rejim"/.test(R) && /_atla\("soğuma", s => !disabled\.has\(setupOf\(s\)\)\);/.test(R), "buz tutmasın: savunmada dip soğumadaysa öteki kurulumlar girer, dip soğuması kalır (kullanıcı 2026-12-10)");
console.log(fail ? `✗ ${fail} hata` : "✓ soğuma görünürlük testleri geçti · buz tutmasın testleri geçti"); process.exit(fail ? 1 : 0);
{ const B = JSON.parse((await import("node:fs")).readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8")), b = (B.acik || []).find(x => x.bayrak === "coolOff");
  const ok = b && b.deger === true && b.geriAl && b.geriAl.n === 20 && typeof b.geriAl.avgR === "number";
  console.log(ok ? "✓ soğuma canlıda kapalı (coolOff bayrağı, geri alma eşiği önceden yazılı)" : "✗ soğuma kapatma bayrağı eksik"); if (!ok) process.exitCode = 1; }

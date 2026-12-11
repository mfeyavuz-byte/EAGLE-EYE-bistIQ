// ⏫ Yapışkan AL (#198) · endeks gerisi (#202) · dağıtım günü (#203) · teslim karnesi (#204)
import { readFileSync } from "node:fs";
const B = readFileSync(new URL("./run.mjs", import.meta.url), "utf8"), SITE = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
{ const i = B.indexOf("const _PX = {};"), j = B.indexOf("const siteRow = s =>"); const code = B.slice(i, j);
  const { gecAL, gecLine, _PX } = new Function(code + "; return { gecAL, gecLine, _PX };")();
  _PX.THYAO = 329; _PX.ARMGD = 44.2; _PX.HUNER = 3.9;
  const st = { alIlk: { d: "2026-12-11", m: { THYAO: { h: "10:41", e: 319.75, t: 350, s: 300 }, ARMGD: { h: "10:05", e: 45, t: 52, s: 41 }, HUNER: { h: "10:20", e: 3.87, t: 4.49, s: 3.56 }, SASA: { h: "11:00", e: 3, t: 3.3, s: 2.8 } } } };
  _PX.SASA = 2.9;
  const sig = [{ sym: "HUNER", signal: "AL" }, { sym: "SASA", signal: "SAT" }], G = gecAL(st, sig);
  ok(!G.find(g => g.sym === "HUNER"), "hâlâ AL olan hisse 'geç kalan' bölümünde tekrar edilmez");
  const T = G.find(g => g.sym === "THYAO"); ok(T && T.ch === 2.9 && T.neden === "geç kaldı, kovalama", "yapışkan AL: THYAO yükselince listede kalır, etiket 'geç kaldı, kovalama' (+%2,9)");
  ok(G.find(g => g.sym === "ARMGD").neden === "teyit zayıfladı, bekle" && G.find(g => g.sym === "SASA").neden === "şimdi SAT", "yapışkan AL: düşen hisse 'teyit zayıfladı', ters dönen 'şimdi SAT'");
  ok(G[0].sym === "THYAO" && /⏫ THYAO · AL 10:41 · 319\.75₺ → 329₺ \(\+%2\.9\) · geç kaldı, kovalama/.test(gecLine(T)), "yapışkan AL satırı: saat · ilk fiyat → şimdi (fark) · etiket");
  ok(gecAL({}, sig).length === 0, "kayıt yoksa boş"); }
ok(/st\.alIlk = \{ d: istDay, m: \{\} \}/.test(B) && /if \(!st\.alIlk\.m\[s\.sym\]\)/.test(B), "ilk AL saati/fiyatı gün boyu korunur (ilk kayıt üzerine yazılmaz)");
ok(/gec: gecAL\(st, signals\) \}/.test(B) && /buildScanMsg\(signals, gistErr, newSet, false, gecAL\(st, signals\)\)/.test(B), "site (scan.gec) ve Telegram tarama mesajında gösterilir");
ok(!/alIlk/.test(B.slice(B.indexOf("async function runPaper"), B.indexOf("async function runPaper") + 20000)) && !/\bgec\b/.test(SITE.slice(0, SITE.indexOf("sc.gec"))) , "yalnız gösterim: Eagle Trader alIlk/gec kullanmaz");
ok(/sc\.gec&&sc\.gec\.length/.test(SITE) && /Bugün AL verildi, şimdi listede değil/.test(SITE), "site AL listesinin altında 'Bugün AL verildi, şimdi listede değil'");
console.log(fail ? `✗ ${fail} hata` : "✓ yapışkan AL testleri geçti");
process.exit(fail ? 1 : 0);

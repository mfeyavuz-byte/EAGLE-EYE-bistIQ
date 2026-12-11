// ⏫ Yapışkan AL (#198) · endeks gerisi (#202) · dağıtım günü (#203) · teslim karnesi (#204)
import { readFileSync } from "node:fs";
import { endeksGeri } from "./run.mjs";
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
ok(/gec: gecAL\(st, signals\),/.test(B) && /buildScanMsg\(signals, gistErr, newSet, false, gecAL\(st, signals\)\)/.test(B), "site (scan.gec) ve Telegram tarama mesajında gösterilir");
ok(!/alIlk/.test(B.slice(B.indexOf("async function runPaper"), B.indexOf("async function runPaper") + 20000)) && !/\bgec\b/.test(SITE.slice(0, SITE.indexOf("sc.gec"))) , "yalnız gösterim: Eagle Trader alIlk/gec kullanmaz");
ok(/sc\.gec&&sc\.gec\.length/.test(SITE) && /Bugün AL verildi, şimdi listede değil/.test(SITE), "site AL listesinin altında 'Bugün AL verildi, şimdi listede değil'");
{ const now = Date.parse("2026-12-11T12:00:00Z"), ts = d => Date.parse(d + "T15:00:00Z") - 3 * 3600e3, xu = [{ ts: ts("2026-11-01"), close: 100 }, { ts: ts("2026-11-20"), close: 110 }, { ts: ts("2026-12-05"), close: 121 }];
  const mk = (n, r) => Array.from({ length: n }, () => ({ k: "AL", d: "2026-11-01", cd: "2026-11-20", e: 10, x: 10 * (1 + r) }));
  const z = endeksGeri(mk(12, 0.05), xu, now); ok(z.zayif && z.n === 12 && z.fark === -5, "endeks gerisi: AL'ler +%5, XU100 +%10 → %5 geride, zayıf");
  ok(!endeksGeri(mk(12, 0.15), xu, now).zayif, "endeks gerisi: endeksi geçen AL'ler zayıf değil");
  ok(!endeksGeri(mk(9, 0.0), xu, now).zayif, "endeks gerisi: 10 sonuç birikmeden gösterilmez");
  ok(endeksGeri([...mk(12, 0.0)].map(x => ({ ...x, cd: "2026-09-01" })), xu, now).n === 0, "endeks gerisi: yalnız son 8 hafta");
  ok(/\(AL\.length && _egNote \? "\\n" \+ _egNote : ""\)/.test(B) && /eg: _eg\?\.zayif \? _eg : undefined/.test(B) && /sc\.eg&&sc\.eg\.zayif/.test(SITE), "endeks gerisi bilgisi Telegram + sitede, karar etkisiz"); }
{ const A = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8"), SW = readFileSync(new URL("../standalone/sw.js", import.meta.url), "utf8");
  const i = A.indexOf("function _teslim("), j = A.indexOf("function InboxSettings("), _teslim = new Function(A.slice(i, j) + "; return _teslim;")();
  const now = Date.parse("2026-12-11T12:00:00Z"), T = h => now - h * 3600e3;
  const log = [{ p: "a", t: T(30), ti: "eski", ok: 1 }, { p: "b", t: T(20), ti: "Yeni AL", ok: 1 }, { p: "c", t: T(10), ti: "Stop", ok: 1 }, { p: "d", t: T(5), ti: "Gün sonu", ok: 1 }, { p: "e", t: T(1), ti: "hiç gitmedi", ok: 0 }];
  const inb = [{ pid: "b", ts: T(20), t: T(20) + 30e3 }, { pid: "d", ts: T(5), t: T(5) + 90e3 }, { title: "kimliksiz" }];
  const k = _teslim(log, inb, now);
  ok(k && k.g === 3 && k.u === 2 && k.pct === 67, "teslim karnesi: kimlikli ilk bildirimden sonra 3 gönderilen, 2 ulaşan (%67); öncesi ve 0 cihazlık sayılmaz");
  ok(k.gec === 90 || k.gec === 30, "teslim karnesi: ortanca gecikme saniye") ; ok(k.kac.length === 1 && k.kac[0].ti === "Stop", "teslim karnesi: kaçan bildirim adıyla");
  ok(_teslim(log, [{ title: "x" }], now) === null, "teslim karnesi: kimlikli bildirim gelmeden gösterilmez");
  ok(/pid: d\.pid \|\| '', ts: d\.ts \|\| 0/.test(SW) && /sendPush\(sub, \{ title, body: String\(body\)\.slice\(0, 300\), tag, url: "\.\/", pid, ts \}\)/.test(B) && /pushLog: \(st\.pushLog \|\| \[\]\)\.filter\(x => x\.ok > 0\)/.test(B), "teslim karnesi: bot kimlik gönderir + yayınlar, telefon kaydeder");
  ok(!/gistPut|api\.github\.com\/gists\/"\+gid,\{method:"PATCH"/.test(A.slice(i, j)), "teslim karnesi: uygulama gist'e yazmaz"); }
{ const G = readFileSync(new URL("../tools/dagitim.mjs", import.meta.url), "utf8"), O = readFileSync(new URL("./dagitim-olc.md", import.meta.url), "utf8");
  ok(/b\.c <= B\[i - 1\]\.c \* 0\.998 && b\.v > B\[i - 1\]\.v/.test(G) && /!\(cnt\[i - 1\] >= N\)/.test(G) && /k \/ 10 >= 95/.test(G) && /kenar yok/.test(O), "dağıtım günü aracı: IBD tanımı, alarm başlangıcı (üst üste sayılmaz), plasebo ≥ %95; sonuç kayıtlı"); }
ok(/istek: istekOzet\(\) \|\| undefined, \.\.\.\(st\?\.health \? \{ health: st\.health \} : \{\}\), scan: \{/.test(B), "sağlık bilgisi her raporda siteye yazılır (son tarama seans içinde bayat görünmez)");
console.log(fail ? `✗ ${fail} hata` : "✓ yapışkan AL testleri geçti · endeks gerisi · teslim karnesi · dağıtım günü");
process.exit(fail ? 1 : 0);

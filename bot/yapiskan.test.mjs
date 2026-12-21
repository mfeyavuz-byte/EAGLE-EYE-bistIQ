// ⏫ Yapışkan AL (#198) · endeks gerisi (#202) · dağıtım günü (#203) · teslim karnesi (#204)
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
import { endeksGeri } from "./run.mjs";
const B = botKaynak(), SITE = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
{ const tanim = t => { const r = B.slice(B.indexOf(t)), k = r.slice(1).search(/\n(?:export |const |let |function |async function |\/\/|\/\*)/); return r.slice(0, k < 0 ? undefined : k + 1); };   // run.mjs bölündü: tanımlar ayrı modüllerde olabilir
  const code = ["const _PX = {}, _BOS = {}, _Z52 = {};", "function gecAL(", "const gecLine = g =>"].map(tanim).join("\n");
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
ok(/gec: \(_g => \{[^\n]*\}\)\(gecAL\(st, signals\)\),/.test(B) && /buildScanMsg\(signals, gistErr, newSet, false, gecAL\(st, signals\)\)/.test(B), "site (scan.gec) ve Telegram tarama mesajında gösterilir");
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
{ const O = readFileSync(new URL("../tools/bildirim-olc.mjs", import.meta.url), "utf8"), S = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8"), I = readFileSync(new URL("../tools/istek.mjs", import.meta.url), "utf8");
  ok(/st\.gecLog = \[\.\.\.\(st\.gecLog \|\| \[\]\), \.\.\.st\.gecSon\.r\]/.test(B) && /v\.n\+\+; v\.l = hh;/.test(B) && /📒 Etiket karnesi/.test(O) && /🔁 Dönme sayacı/.test(O), "etiket karnesi + dönme sayacı: bot günlük arşivler, bildirim-olc ölçer (karar etkisiz)");
  ok(/if \(!io\.opts && daily\.length > 51\)/.test(B) && /t\.open !== p\.close && gp <= -2 && gp >= -9\.5 && p\.close > ort\(50\) && ort\(20\) > ort\(50\) && tl >= 20e6/.test(B) && /bos: Object\.values\(_BOS\)/.test(B) && /sc\.bos&&sc\.bos\.length/.test(S), "boşluk adayları: ölçülen tanımla (−%2…−%9,5, trend, 20 M₺), yalnız canlı tarama, sitede bilgi kartı");
  ok(/🔐 kilit önceden uyarır/.test(I) && /hassasSozOk\(m\.tam, kat, AY\)/.test(I), "kilit önceden uyarır: istek ekle anında söz ↔ hassas bölge"); }
{ const { nakitKarsi } = await import("./nakit.mjs"), n = nakitKarsi({ start: 500000, startDate: "2026-01-01", equityLog: [{ eq: 600000 }] }, Date.parse("2027-01-01"), 0.39);
  ok(n && n.gun === 365 && Math.abs(n.nakit - 500000 * Math.pow(1 + 0.39 / 365, 365)) < 1 && n.fark === 600000 - n.nakit && nakitKarsi({}) === null && /nakitLine\(nakitKarsi\(st\)\)/.test(B) && /nk: nakitKarsi\(st\)/.test(readFileSync(new URL("./trader-site.mjs", import.meta.url), "utf8")), "nakde karşı: yalnız faizle bileşik getiri, fark = işlemlerin katkısı (haftalık özet + site)"); }
{ const X = readFileSync(new URL("../tools/xu30-olc.mjs", import.meta.url), "utf8"), Dn = readFileSync(new URL("../tools/denendi.mjs", import.meta.url), "utf8"), Ag = readFileSync(new URL("../AGENTS.md", import.meta.url), "utf8");
  ok(/getSignals\(enrichData\(a\), getHigherTrend\(weeklyAsOf\(W, D, i\)\), weeklyAsOf\(W, D, i\)\)/.test(X) && /Ölçüm \(XU030 4 yıl, tools\/xu30-olc\.mjs\): bu yön önerisinin kenarı yok/.test(B), "VİOP yön ölçümü: botla aynı motor, haftalık o güne kadar (gelecek sızmaz); sonuç mesajda");
  ok(/## Denendi, kenar yok/.test(Dn) && /istek\.mjs paket/.test(Ag) && /DENENDI\.md/.test(Ag), "denendi listesi + dış denetim yönergesi (AGENTS.md)"); }
{ const Fk = readFileSync(new URL("../tools/faktor.mjs", import.meta.url), "utf8"), Xo = readFileSync(new URL("../tools/xu30-olc.mjs", import.meta.url), "utf8");
  ok(/if \(r < 0\.78 \|\| r > 1\.25\) for \(let j = 0; j < i; j\+\+\)/.test(Fk) && /p\.c\[t - 21\] \/ p\.c\[t - 252\]/.test(Fk) && /pl\.filter\(e => e < R\.eq\)/.test(Fk) && /const ayrik = \(I, h\)/.test(Xo), "faktör portföyleri: bedelsiz düzeltmesi, 12-1 ay (son ay hariç), plasebo rastgele 10 hisse · XU030 ayrık pencere"); }
{ const { z52Olcu, z52Sec, z52Tick } = await import("./zirve52.mjs"), mk = (f, v = 1e6) => Array.from({ length: 260 }, (_, i) => ({ close: f(i), volume: v }));
  const bed = z52Olcu(mk(i => i < 200 ? 100 : 50)), olc = {}; for (let k = 0; k < 120; k++) olc["S" + k] = z52Olcu(mk(i => 100 + (i === 259 ? k : 0) - (i > 250 ? 30 : 0) + k / 10));
  const S = z52Sec(olc), st = {}, px = Object.fromEntries(Object.keys(olc).map(k => [k, olc[k].c * 1.1]));
  const t1 = z52Tick(st, olc, {}, 10000, "2026-12-15", true), h1 = st.z52.h.map(h => h.sym).join(), t2 = z52Tick(st, olc, px, 11000, "2026-12-20", true), t3 = z52Tick(st, olc, px, 11000, "2027-01-04", true);
  ok(bed && bed.yak === 1 && S.ilk.length === 10 && S.kacin.length === 10 && S.ilk[0].yak >= S.ilk[9].yak && t1.h.length === 10 && st.z52.h.map(h => h.sym).join() !== "" && h1 === t2.h.map(h => h.sym).join() && Math.abs(t2.r - 10) < 0.01 && t2.rx === 10 && t3.gecmis.length === 1 && Math.abs(t3.gecmis[0].r - 10) < 0.01 && !("model" in st) && /z52: st \? z52Tick\(/.test(B),
    "52H Zirve 10: bedelsiz düzeltmesi, en likit içinden zirveye en yakın 10 + en uzak 10, ay içinde liste sabit, ay dönünce eski kapanır (getiri + XU100), ayrı durum st.z52 (model portföye dokunmaz)"); }
console.log(fail ? `✗ ${fail} hata` : "✓ yapışkan AL testleri geçti · endeks gerisi · teslim karnesi · dağıtım günü");
process.exit(fail ? 1 : 0);

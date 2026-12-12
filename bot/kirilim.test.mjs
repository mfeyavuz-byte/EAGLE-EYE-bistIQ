// 🧱🌊 KIRILIM + SWING TESTLERİ (2026-12-12) — ağsız, yapay mumlarla. Çalıştır: node bot/kirilim.test.mjs
import { kirilimTara, hmaOlay, fibSeviye, kesisim, bolge } from "./kirilim.mjs";
import { xuPanik, swingAlan, swingCikis } from "./swing.mjs";
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const B = (c, o = {}) => ({ ts: 0, open: o.o ?? c, high: o.h ?? c + 1, low: o.l ?? c - 1, close: c, volume: o.v ?? 1000 });
/* taban: 95 civarı yatay, 40/80/120. günlerde 100'e tepe (yatay direnç, 3 dokunuş) */
const taban = () => Array.from({ length: 150 }, (_, i) => [40, 80, 120].includes(i) ? B(99, { h: 100, l: 97 }) : B(95));
{ const a = taban(); a.push(B(102, { h: 102.5, l: 99, v: 3000 }), B(102.5, { h: 103, l: 101.5, v: 900 }), B(101.2, { o: 102, h: 102, l: 100.8, v: 500 }), B(103, { o: 101, h: 103.5, l: 100.9, v: 1500 }));
  const z = bolge(a, 149, 2), r = kirilimTara(a), T = r.ev.map(e => e.t), on = r.ev.find(e => e.t === "ONAY");
  ok(z && z.n === 3 && z.hi === 100 && Math.abs(z.base - 94) < 1e-9, "yatay direnç: 3 onaylı tepe tek bölge (100), taban 94");
  ok(T.join() === "KIRILIM,RETEST,ONAY" && on.j === 153 && on.stop < 100.8 && on.hedef === 106 && on.e === 103, `kırılım → retest → destek dönüşümü onayı (${T.join()} · stop ${on?.stop} · hedef ${on?.hedef})`); }
{ const a = taban(); a.push(B(102, { h: 102.5, l: 99, v: 3000 }), B(101, { v: 2000 }), B(99, { v: 2000 }), B(98.5, { v: 2000 }));
  const T = kirilimTara(a).ev.map(e => e.t); ok(T.join() === "KIRILIM,BASARISIZ", `sahte kırılım: bölge altında 2 kapanış → BAŞARISIZ (${T.join()})`); }
{ const a = taban(); a.push(B(100.6, { h: 101, l: 99, v: 3000 }), B(98, { v: 800 }));
  ok(!kirilimTara(a).ev.length, "taşma %1,5 altı + ikinci kapanış bölge altında → kırılım sayılmaz"); }
{ const a = taban(); a.push(B(102, { h: 102.5, l: 99, v: 1200 })); ok(!kirilimTara(a).ev.length, "hacim 1,5 kat altı → kırılım sayılmaz"); }
{ const w = Array.from({ length: 200 }, () => ({ close: 50 })), d = [...Array.from({ length: 30 }, () => B(48)), B(49), B(51, { o: 49, h: 51.5, l: 48.8 })], x = hmaOlay(d, w);
  ok(x && x.t === "GERI" && x.hma === 50 && x.stop < 48.8 && Math.abs((x.hedef - x.e) / (x.e - x.stop) - 3) < 0.01, "200 HMA geri kazanımı: dün altında, bugün üstünde → GERİ, hedef 3R");
  ok(!hmaOlay(d, w.slice(0, 150)), "200 hafta veri yoksa olay yok"); }
{ const a = Array.from({ length: 300 }, (_, i) => B(i < 100 ? 50 : i <= 200 ? 50 + (i - 100) / 2 : 100 - (i - 200) / 4, { h: (i < 100 ? 50 : i <= 200 ? 50 + (i - 100) / 2 : 100 - (i - 200) / 4) + 0.5, l: (i < 100 ? 50 : i <= 200 ? 50 + (i - 100) / 2 : 100 - (i - 200) / 4) - 0.5 }));
  const f = fibSeviye(a, 299); ok(f && f[1] === 75 && f.length === 4, `Fibonacci 0,382/0,5/0,618/0,786 (${f})`);
  ok(kesisim(75.2, 1, { fib: f, sma200: 75.5 }) === 2 && kesisim(75.2, 1, { fib: f, sma200: 75.5, hma: 74.8, bolge: [75, 76] }) === 4 && kesisim(90, 1, { fib: f, sma200: 75.5 }) === 0, "kesişim puanı: ±1 ATR içinde çakışan referans sayısı"); }
/* swing (2026-12-12: ✗ çıkan süzgeçler silindi, kalan: kademeli çıkış + XU100 panik) */
{ const yuk = Array.from({ length: 80 }, (_, i) => ({ close: 100 + i })), dus = [...yuk, ...Array.from({ length: 10 }, (_, i) => ({ close: 179 - i * 4 }))], az = [...yuk, { close: 150 }];
  ok(!xuPanik(yuk) && xuPanik(dus) && !xuPanik(az) && !xuPanik(yuk.slice(0, 40)), "XU100 panik: son 61 kapanışın zirvesinden ≥ %20 aşağı (%16 düşüş panik değil, kısa veri panik değil)"); }
{ const d = Array.from({ length: 260 }, (_, i) => B(50 + i * 0.4, { h: 50 + i * 0.4 + 1, l: 50 + i * 0.4 - 1 })), w = swingAlan(d);
  ok(w.e8 > w.e21 && "e8" in w && "e21" in w, `swing alanı EMA8/EMA21 (${Object.keys(w).join()})`); }
{ const { utAl } = await import("./swing.mjs"), B = (c, o = c) => ({ open: o, high: Math.max(o, c) + 0.2, low: Math.min(o, c) - 0.2, close: c });
  const dus = Array.from({ length: 40 }, (_, i) => B(100 - i * 0.5, 100 - i * 0.5 + 0.3)), don = [...dus, B(84, 80.4), B(88, 84)], duz = Array.from({ length: 40 }, () => B(100, 100));
  const ilk = [...don.slice(0, -1)], sonra = [...don, B(90, 88)];
  ok(!utAl(dus) && (utAl(ilk) || utAl(don)) && !utAl(sonra) && !utAl(duz) && !utAl(dus.slice(0, 8)), "UT Bot AL (1, 10, HA): düşüşte yok, sert dönüş mumunda AL (tek mum, kesişim), sonraki mumda tekrar yok, yatayda ve kısa seride yok"); }
{ const { swingAlan } = await import("./swing.mjs"), mk = (n, f, vol = () => 1e6) => Array.from({ length: n }, (_, i) => ({ close: f(i), volume: vol(i) }));
  const yuk = swingAlan(mk(300, i => 100 + i * 0.2)), dus = swingAlan(mk(300, i => 200 - i * 0.3)), kisa = swingAlan(mk(150, i => 100 + i));
  const mom = swingAlan(mk(300, i => i < 299 ? 100 + Math.sin(i) : 104.5 + Math.sin(298), i => i < 299 ? 1e6 : 3e6)), tav = swingAlan(mk(300, i => i < 299 ? 100 : 109, i => i < 299 ? 1e6 : 3e6));
  ok(yuk.u200 === true && dus.u200 === false && kisa.u200 === undefined && yuk.z52 === true && dus.z52 === false && yuk.rsi === 100 && dus.rsi === 0 && mom.momG === true && tav.momG === false && yuk.momG === false,
    `deney alanları: 200 EMA üstü/altı (${yuk.u200}/${dus.u200}), 52H zirve (${yuk.z52}/${dus.z52}), RSI (${yuk.rsi}/${dus.rsi}), hacimli +%2…7,5 günü (${mom.momG}), +%9 tavana yakın gün sayılmaz (${tav.momG}), kısa seride alan yok`); }
{ const ps = { entry: 100, lot: 100, sl: 95 }, cfg = { kad: "e8" };
  const r1 = swingCikis(ps, 105.6, {}, cfg, false), r2 = swingCikis(ps, 112.5, {}, cfg, false), r3 = swingCikis(ps, 111, { e8: 112 }, cfg, false), r4 = swingCikis(ps, 111, { e8: 112 }, cfg, true);
  ok(r1?.sat === 25 && ps.sl === 100 && r2?.sat === 25 && !r3 && r4?.kapat && !swingCikis({ entry: 100, lot: 10 }, 101, { e8: 120 }, cfg, true), "kademeli çıkış: +%5,5'te %25 + stop girişe, +%12'de %25, kalan EMA8 altı GÜNLÜK KAPANIŞTA (gün içi değil), ilk kademeden önce EMA çıkışı yok"); }
/* spek ölçümü: bot/spek-olc.json üreticisi node tools/spek-olc.mjs (2 yıllık önbellek) */
{ const { readFileSync } = await import("node:fs"), J = JSON.parse(readFileSync(new URL("./spek-olc.json", import.meta.url), "utf8")), M = readFileSync(new URL("../arsiv/oneriler/ONERILER-SPEK.md", import.meta.url), "utf8");
  ok(J.olay.length >= 9 && J.olay.every(o => o.n > 0 && /^(✓|≈|✗)/.test(o.karar) && o.farkDonem.length === 3) && J.olay.every(o => M.includes("| " + o.n + " | " + (o.fark10 > 0 ? "+" : o.fark10 < 0 ? "−" : "") + Math.abs(o.fark10).toFixed(2).replace(".", ",") + " |")), "spek ölçüm kaydı: her olay karar + 3 dönem, öneri tablosundaki fark rakamları ölçüm dosyasıyla aynı"); }
console.log(fail ? `✗ ${fail} hata` : "✓ kırılım + swing testleri geçti"); process.exit(fail ? 1 : 0);

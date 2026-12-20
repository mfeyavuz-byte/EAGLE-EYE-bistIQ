// 📐 ABC tespiti testi (#330): canlı tarama → scan.abc → Eagle Sinyalleri bölümü. Ağ yok.
import { readFileSync } from "node:fs";
import { _ABC, abcListe, abcSon, abcYaz } from "./abc.mjs"; import { paCore } from "./analiz.mjs";
let n = 0; const ok = (c, m) => { if (!c) { console.error("  ✗ " + m); process.exit(1); } console.log("  ✓ " + m); n++; };
const B = (c, i) => ({ ts: Date.UTC(2026, 0, 1, 7) + i * 864e5, open: c, close: c, high: c * 1.005, low: c * 0.995, volume: 1e6 });
const seg = (L, k) => { const o = []; for (let i = 1; i < L.length; i++) for (let q = 1; q <= k; q++) o.push(L[i - 1] + (L[i] - L[i - 1]) * q / k); return o; };
const yol = [...Array.from({ length: 140 }, (_, i) => 60 + i * 0.65), ...seg([151, 120, 138, 115], 5), 120, 126, 132, 139.5], a = yol.map(B), x = abcSon(a);
ok(x && x.yas === 0 && x.s === "acik" && x.e === 139.5 && x.stop < x.e && x.tgt > x.e, "ABC tespiti: B tepesi kırıldığı gün bulunur");
const k = paCore(a).al.find(q => q.k === "ABC"); ok(k && k.stop === x.stop && k.tgt === x.tgt, "ABC tespiti: seviyeler canlı formasyon koduyla aynı");
ok(abcSon(a.slice(0, -1)) === null && abcSon(a.slice(0, 100)) === null && abcSon(null) === null, "ABC tespiti: kırılmadan önce ve kısa geçmişte yok");
const ek = f => [...a, ...f.map((c, i) => B(c, a.length + i))];
const s3 = abcSon(ek([140, 141, 140])); ok(s3.yas === 3 && s3.e === 139.5 && s3.px === 140 && s3.s === "acik", "ABC tespiti: 3 gün sonra giriş aynı, güncel fiyat yeni");
ok(abcSon(ek([x.stop * 0.99])).s === "stop" && abcSon(ek([x.tgt * 1.01])).s === "hedef", "ABC tespiti: stop ve hedef görülünce durum değişir");
ok(abcSon(ek(Array(10).fill(140))) === null, "ABC tespiti: 10 işlem günü geçince listeden düşer");
abcYaz("AAA", ek([141])); abcYaz("BBB", a); abcYaz("CCC", ek([x.stop * 0.99])); ok(abcListe().map(r => r.sym).join() === "BBB,AAA,CCC", "ABC tespiti: açık ve yeni olan önce"); abcYaz("AAA", a.slice(0, 100)); ok(!("AAA" in _ABC), "ABC tespiti: formasyon kalkınca silinir");
const R = f => readFileSync(new URL(f, import.meta.url), "utf8"), T = R("./tara.mjs"), M = R("./run.mjs"), S = R("../standalone/bot.html");
ok(/if \(!io\.opts\) abcYaz\(sym, /.test(T) && /abc: abcListe\(\)/.test(M) && /add\("abc","ABC formasyonu"/.test(S), "ABC tespiti: tarama → site verisi → Eagle Sinyalleri bağlı");
ok(!/abc\.mjs|scan\.abc/.test(R("./trader.mjs")) , "ABC tespiti: Eagle Trader bu listeyi okumaz");
console.log(`✓ ABC tespiti: ${n} kontrol`);

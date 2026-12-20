// 📐 ABC ölçümü testi (tools/abc-olc.mjs): tanımlar, stop/hedef, plasebo ve karar eşikleri. Ağ yok.
import { AB, abcOlc, abcMetni, abdOlay, bistOlay, stopHedef, bh, atrSeri, zigzagAtr } from "../tools/abc-olc.mjs";
import { paCore } from "./analiz.mjs";
let n = 0; const ok = (c, m) => { if (!c) { console.error("✗ " + m); process.exit(1); } n++; };
const B = (c, i = 0) => ({ ts: Date.UTC(2017, 0, 2) + i * 864e5, open: c, close: c, high: c * 1.002, low: c * 0.998, volume: 1e6 });
const seg = (L, k) => { const o = [L[0]]; for (let i = 1; i < L.length; i++) for (let q = 1; q <= k; q++) o.push(L[i - 1] + (L[i] - L[i - 1]) * q / k); return o; };
const up = Array.from({ length: 140 }, (_, i) => 60 + i * 0.65), yol = [...up, ...seg([151, 120, 138, 115, 145, 160], 5), ...Array(30).fill(160)], a = yol.map(B);
const X = bistOlay(a);
ok(X.al.length >= 1 && a[X.al[0].j].close > 138 && a[X.al[0].j - 1].close <= 138 * 1.002, "ABC ölçümü: BIST tanımı B tepesi kırılınca tetiklenir");
ok(paCore(a.slice(0, X.al[0].j + 1)).al.some(x => x.k === "ABC"), "ABC ölçümü: BIST olayı canlı paCore ile aynı gün");
{ const m = paCore(a.slice(0, X.al[0].j + 1)).al.find(x => x.k === "ABC").m; ok(/\+%0\.7/.test(m) && /2017/.test(m) && !/%1\.3|%2\.5/.test(m), "ABC mesajı: yeni ölçüm yazılı, eski oran yok"); }
const al2 = bistOlay(a.slice(0, X.al[0].j + 1)).al; ok(al2.length >= 1 && al2[0].j === X.al[0].j, "ABC ölçümü: BIST olayı gelecek mumu kullanmaz");
const tam = abdOlay(a); ok(tam.length >= 1 && tam.every(e => e.stop < a[e.j].close), "ABC ölçümü: ABD tanımı olay bulur, stop altta");
ok(tam.every(e => abdOlay(a.slice(0, e.j + 1)).some(y => y.j === e.j && Math.abs(y.stop - e.stop) < 1e-9)), "ABC ölçümü: ABD olayı gelecek mumu kullanmaz");
ok(zigzagAtr(a, atrSeri(a)).every(p => p.c > p.i), "ABC ölçümü: dönüş sonradan teyit edilir");
const d = [100, 100, 100].concat(Array(25).fill(100)).map(B); d[2] = { ...d[2], high: 112, low: 94 };
ok(Math.abs(stopHedef(d, 1, 95, 110).n + 5.2) < 1e-9, "ABC ölçümü: aynı gün ikisi → stop, maliyet düşer");
d[2] = { ...d[2], open: 90, low: 89 }; ok(Math.abs(stopHedef(d, 1, 95, 110).n + 10.2) < 1e-9, "ABC ölçümü: boşlukta açılış fiyatı");
ok(stopHedef(d, 1, 101, 110) === null && bh([0.04, 0.2]).join() === "false,false" && bh([0.04, 0.045]).join() === "true,true", "ABC ölçümü: geçersiz stop ve BH");
// uçtan uca: 60 hisse, rastgele yürüyüş → kenar yok, "GEÇTİ" çıkmamalı
let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, G = 900, D = {}, IDX = Array.from({ length: G }, (_, i) => B(1000, i));
for (let h = 0; h < 60; h++) { let c = 50; D["H" + h] = Array.from({ length: G }, (_, i) => { c *= 1 + (r() + r() + r() - 1.5) * 0.05; return { ...B(c, i), high: c * (1 + r() * 0.015), low: c * (1 - r() * 0.015) }; }); }
const R = abcOlc({ D, IDX }, t => new Date(t).toISOString().slice(0, 10), { evren: 40, plasebo: 200 });
ok(R.sonuc.ABD.n > 20 && ["BIST", "ABD"].every(k => !/GEÇTİ/.test(R.sonuc[k].karar)), "ABC ölçümü: rastgele seride geçmez"); ok(/rastgele|olay yok/.test(abcMetni(R)), "ABC ölçümü: metin");
// gömülü kenar: her ABD olayından sonra +%12 → plasebo bunu yakalamalı
for (const k of Object.keys(D)) { const L = abdOlay(D[k]).map(e => e.j); let cr = 1; D[k] = D[k].map((b, i) => { if (L.some(j => i > j && i <= j + 8)) cr *= 1.015; return { ...b, open: b.open * cr, close: b.close * cr, high: b.high * cr, low: b.low * cr }; }); }
const K = abcOlc({ D, IDX }, t => new Date(t).toISOString().slice(0, 10), { evren: 40, plasebo: 200 }).sonuc.ABD; ok(K.plasebo >= 95 && K.g10 > R.sonuc.ABD.g10, "ABC ölçümü: gömülü kenarı yakalar");
console.log(`✅ ABC ölçümü: ${n} kontrol · rastgele ${R.sonuc.ABD.n} olay ${R.sonuc.ABD.g10.toFixed(2)} (plasebo ${R.sonuc.ABD.plasebo}) · gömülü ${K.g10.toFixed(2)}`);

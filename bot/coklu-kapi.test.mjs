// node bot/coklu-kapi.test.mjs — A2: bütün denemeler tek havuzda BH + DSR + PBO
import { pbo } from "./kapi.mjs";
import { cokluKapi, canliKanit } from "../tools/coklu-kapi.mjs";
let bad = 0; const ok = (c, m) => { console.log(`  ${c ? "✓" : "✗"} ${m}`); if (!c) bad++; };
let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = () => (r() + r() + r() - 1.5) * 0.01;

{ const a = +(Array.from({ length: 8 }, () => pbo(Array.from({ length: 240 }, () => Array.from({ length: 10 }, g)))).reduce((x, y) => x + y, 0) / 8).toFixed(2);   // 10 eşit (kenarsız) deneme, 8 örnek ortalaması
  const M2 = Array.from({ length: 240 }, () => Array.from({ length: 10 }, (_, j) => g() + (j === 3 ? 0.004 : 0)));   // biri gerçekten iyi
  const b = pbo(M2);
  ok(a >= 0.35 && a <= 0.65 && b < 0.1 && pbo([[1, 2]]) === null, `PBO: kenarsız denemelerde seçim şansa yakın (${a}), gerçek kenarda düşük (${b}), kısa matris → null`); }

{ const seri = k => ({ g0: "2026-01-02", d: Array.from({ length: 120 }, () => g() + k) });
  const K = [{ ad: "sim: A", sonuc: "✓ x", p: 0.001, pencere: "P", seri: seri(0.003) }, { ad: "sim: B", sonuc: "✗ x", p: 0.6, pencere: "P", seri: seri(0) },
    ...Array.from({ length: 20 }, (_, i) => ({ ad: "eski " + i, sonuc: "≈ y" })), { ad: "sim: A", sonuc: "✓ yeni", p: 0.002, pencere: "P", seri: seri(0.003) }, { ad: "sonuçsuz" }];
  const C = cokluKapi(K);
  ok(C.m === 22 && C.mP === 2 && C.mPyok === 20 && C.satir.find(x => x.ad === "eski 0").aile === "pYok" && C.bhGecen.join() === "sim: A" && C.seriliDeneme === 2 && C.pbo.P?.n === 2 && C.satir.find(x => x.ad === "sim: A").sonuc === "✓", "havuz: aynı ad → son ölçüm, sonuçsuz hariç, p'si olmayan ayrı aile (BH'ye girmez, DSR m'sine girer), BH p'li ailede, serili denemeler PBO'ya");
  const c = canliKanit({ satir: [{ ad: "sim: KP", p: 0.3, bh: false, dsr: null, dsrEski: 0.1, sonuc: "≈" }, { ad: "sim: KP0", sonuc: "✗" }] }, "KP");
  ok(c.deneme && !c.bh && c.dsr === 0.1 && c.kapali.sonuc === "✗", "canlı bayrak kanıtı: kendi denemesi + kapalı hâl denemesi"); }

console.log(bad ? `✗ ${bad} hata` : "✓ çoklu deneme kapısı testleri geçti"); process.exit(bad ? 1 : 0);

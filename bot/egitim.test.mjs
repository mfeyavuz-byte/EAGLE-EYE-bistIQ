// node bot/egitim.test.mjs — C9–C11 giriş anı etiketleri, kesit faktörleri, eğitim/doğrulama/son test karnesi
import { readFileSync } from "node:fs";
import { girisEtiket, kesitFaktor, egitimKarne, egitimMetni, EGITIM } from "./egitim.mjs";
let bad = 0; const ok = (c, m) => { console.log(`  ${c ? "✓" : "✗"} ${m}`); if (!c) bad++; };
const gun = i => new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10), bar = (i, c, v = 1000) => ({ ts: Date.UTC(2020, 0, 1 + i), open: c, high: c * 1.01, low: c * 0.99, close: c, volume: v });

{ const A = Array.from({ length: 260 }, (_, i) => bar(i, 100 * 1.004 ** i, i > 254 ? 5000 : 1000)), E = girisEtiket(A, 259);
  ok(E.emaDizilim === true && E.hacimPatlama === true && E.hacimKuru === false && E.dagitim === null, "düzenli yükseliş: tam EMA dizilimi, son gün hacim patlaması, XU100 yokken dağıtım bilinmez (null)");
  const B = A.map((x, i) => i >= 254 ? { ...x, close: x.close * (1 + (i - 253) * 0.03) } : x), F = girisEtiket(B, 259);
  ok(F.uzama === true && F.gecGiris === true, "son 5 günde sert kopuş: EMA21'den > 3 ATR uzak ve geç giriş");
  ok(girisEtiket(A, 50) === null, "60 günden az geçmiş → etiket yok"); }
{ const X = Array.from({ length: 40 }, (_, i) => bar(i, 1000 - (i % 5 === 0 ? i : 0), 1000 + i * 10)), A = Array.from({ length: 80 }, (_, i) => bar(i, 100));
  ok(girisEtiket(A, 79, { X, xi: 39 }).dagitim === true, "XU100'de 25 günde ≥ 4 hacimli düşüş günü → dağıtım etiketi"); }
{ const seri = s => Array.from({ length: 260 }, (_, i) => 100 * (1 + (+s.slice(1)) / 1000) ** i), U = Array.from({ length: 30 }, (_, k) => "H" + k);
  const k = kesitFaktor(U, "g", seri);
  ok(k.n === 30 && k.mom.has("H29") && !k.mom.has("H0") && k.mom.size === 3 && k.zirve.size === 10, "kesit: momentum 12-1 evrenin ilk %10'u, 52 hafta zirve yakınlığı ilk 10"); }
{ let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const S = Array.from({ length: 300 }, (_, i) => { const kotu = i % 3 === 0, sans = r() < 0.5; return { t: gun(i), R: (kotu ? -0.6 : 0.4) + (r() - 0.5) * 0.4, feat: { er: r() }, E: { uzama: kotu, gurultu: sans, seyrek: i < 10 } }; });
  const K = egitimKarne(S);
  ok(K.parca.join() === "180,60,60" && K.etiket.uzama.karar === "✗ kaçın" && K.etiket.uzama.fark.every(f => f < 0) && K.etiket.uzama.iki === true, "üç parçada da kötü etiket → ✗ kaçın (eğitim/doğrulama/son test aynı yön)");
  ok(K.etiket.gurultu.karar === "≈ bilgi" && K.etiket.seyrek.karar === "· az işlem", "rastgele etiket ≈ bilgi, 20'den az etiketli işlem karar almaz");
  ok("metaYuksek" in K.etiket && S.slice(0, 180).every(x => x.E.metaYuksek == null) && /GİRİŞ ANI ETİKETLERİ/.test(egitimMetni(K)), "meta: yalnız eğitimde öğrenilir, eğitim parçasında etiketlenmez (ileriye bakış yok)"); }
{ const P = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8"), Y = readFileSync(new URL("../.github/workflows/deney.yml", import.meta.url), "utf8");
  ok(/--egitim=/.test(P) && /girisEtiket\(D\[m\.sym\], i0 - 1/.test(P) && /--egitim=out\/\$ID-egitim\.json/.test(Y), "simülatör etiketi giriş gününden ÖNCEKİ kapanışla hesaplar; bulut islem türü karneyi yazar"); }
console.log(bad ? `✗ ${bad} hata` : "✓ eğitim kuralı çerçevesi testleri geçti"); process.exit(bad ? 1 : 0);

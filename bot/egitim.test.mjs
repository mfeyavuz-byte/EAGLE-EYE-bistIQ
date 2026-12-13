// node bot/egitim.test.mjs — C9–C11 giriş anı etiketleri, kesit faktörleri, eğitim/doğrulama/son test karnesi
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
import { girisEtiket, kesitFaktor, egitimKarne, egitimMetni, EGITIM, dagitimIBD, takipGunu, hmmEtiket, usd20, ppkHafta, piyasaRozet, piyasaRozetSatir } from "./egitim.mjs";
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
  ok(/"--egitim="\)\) \|\| ""\)\.slice\(9\)/.test(P) && /girisEtiket\(D\[m\.sym\], i0 - 1/.test(P) && /--egitim=out\/\$ID-egitim\.json/.test(Y), "simülatör etiketi giriş gününden ÖNCEKİ kapanışla hesaplar; bulut islem türü karneyi yazar"); }
{ const X = Array.from({ length: 40 }, (_, i) => bar(i, 1000, 1000 + i)); X[20] = { ...X[20], close: 990 }; X[25] = { ...X[25], close: 980 };
  ok(dagitimIBD(X, 39).n === 2, "IBD: hacimli ≥ %0,2 düşüş = dağıtım günü");
  const Y = X.map((x, i) => i > 30 ? { ...x, close: 1035 } : x); ok(dagitimIBD(Y, 39).n === 1 && dagitimIBD(Y, 39).gunler[0] === 20, "IBD: endeks günün kapanışının %5 üstüne çıkınca o gün silinir (980 → 1035 ≥ 1029 silinir; 990 → 1039,5 kalır)");
  ok(dagitimIBD(X.map(x => ({ ...x, volume: 0 })), 39) === null, "hacim yoksa dağıtım bilinmez (null)"); }
{ const X = Array.from({ length: 40 }, (_, i) => bar(i, i < 20 ? 1000 - i * 10 : 810 + (i - 19) * 2, 1000 + i)); X[26] = { ...X[26], close: X[25].close * 1.02 };
  for (let i = 27; i < 40; i++) X[i] = { ...X[i], close: X[26].close + (i - 26) };
  ok(takipGunu(X, 39) === 26 && takipGunu(X.slice(0, 26), 25) === null, "takip günü: dipten ≥ 4. gün, ≥ %1,25 hacimli yükseliş");
  const R = piyasaRozet(X, x => gun(Math.round((x - Date.UTC(2020, 0, 1)) / 864e5))); ok(R && R.takip && /IBD dağıtım günü/.test(piyasaRozetSatir(R)), "bilgi rozeti satırı: dağıtım sayısı + son takip günü"); }
{ let s2 = 5; const r = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647, z = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  let c = 1000; const X = Array.from({ length: 700 }, (_, i) => { c *= Math.exp(z() * (Math.floor(i / 100) % 2 ? 0.03 : 0.006)); return bar(i, c); });
  const H = hmmEtiket(X, gun(500), x => gun(Math.round((x - Date.UTC(2020, 0, 1)) / 864e5)));
  ok(H && H.egitimGun === 499 && H.gun.get(gun(550)) > 0.5 && H.gun.get(gun(650)) < 0.5, "HMM: yalnız kesimden önceki 499 getiriyle uydurulur, sonrası nedensel süzgeç (çalkantı ↔ sakin ayrılır)");
  ok(hmmEtiket(X, gun(100), x => gun(Math.round((x - Date.UTC(2020, 0, 1)) / 864e5))) === null, "HMM: eğitimde < 250 gün → etiket yok"); }
{ const U = Array.from({ length: 30 }, (_, i) => bar(i, 30 * (1 + 0.002 * i)));
  ok(Math.abs(usd20(U, 29) - (1.058 / 1.018 - 1)) < 1e-9 && usd20(U, 10) === null, "USDTRY 20 gün değişimi");
  ok(ppkHafta("2026-12-09", ["2026-12-10"]) === true && ppkHafta("2026-12-16", ["2026-12-10"]) === false && ppkHafta("2019-05-01", ["2026-12-10"]) === null, "PPK haftası: aynı hafta ✓, takvimi olmayan yıl null (uydurma tarih yok)"); }
{ const R = botKaynak(), H = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8"), P = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8");
  ok(/piyasaRozet\(await fetchDaily\("XU100"\), istDay\)/.test(R) && /var IB=d\.ibd/.test(H) && /hmmEtiket\(IDX0, T\[Math\.floor\(T\.length \* 0\.6\)\]/.test(P), "canlı özet + site rozeti; simülatörde HMM kesimi eğitim parçasının sonu"); }
{ const P = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8");
  ok(/if \(!TA\.has\(k\)\) TA\.set\(k, t\)/.test(P) && /if \(TA\.size > st\.trades\.length\) st\.trades = /.test(P) && /EA\.set\(e\.d, e\)/.test(P), "simülatör tüm işlemleri ve özsermaye günlerini biriktirir (canlı Eagle 300 / 260 keser; 9 yıllık koşu yalnız son 300 işlemi görüyordu)");
  ok(/fetchRange\("USDTRY", "1d", "10y"\)/.test(P), "USDTRY günlük 10 yıl (range=max aylık döner)"); }
console.log(bad ? `✗ ${bad} hata` : "✓ eğitim kuralı çerçevesi testleri geçti"); process.exit(bad ? 1 : 0);

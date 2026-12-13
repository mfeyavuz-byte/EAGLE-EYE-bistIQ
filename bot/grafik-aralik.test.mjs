// 🕐 GRAFİK ARALIK TESTİ (2026-12-10, kullanıcı "1 haftalık grafikler … 1 saatlik mumlarla detaylandır") — ağsız. Çalıştır: node bot/grafik-aralik.test.mjs
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
const { saatlik } = await import("./run.mjs");
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const T = (g, s) => Date.parse(`2026-12-03T${s}:00+03:00`) + g * 864e5, bar = (g, s, o, h, l, c) => ({ ts: T(g, s), open: o, high: h, low: l, close: c });
const R = [bar(0, "09:45", 100, 100, 100, 100), bar(0, "10:00", 100, 102, 99, 101), bar(0, "10:15", 101, 103, 100, 102), bar(0, "10:45", 102, 102, 98, 99),
  bar(0, "11:00", 99, 100, 97, 98), bar(0, "17:45", 98, 99, 97, 99), bar(0, "18:00", 99, 104, 99, 103), bar(1, "10:00", 103, 105, 102, 104)];
const H = saatlik([...R].reverse()), f = h => new Date(h.ts + 3 * 3600e3).toISOString().slice(11, 16);
ok(H.length === 4 && H.map(f).join(",") === "10:00,11:00,17:00,10:00", "saat başı mumlar: açılış seansı 10:00'a, kapanış seansı 17:00'a katılır (" + H.map(f).join(",") + ")");
ok(H[0].open === 100 && H[0].high === 103 && H[0].low === 98 && H[0].close === 99, "10:00 mumu: açılış ilk 15 dk, kapanış son 15 dk, en yüksek/en düşük doğru");
ok(H[2].close === 103 && H[2].high === 104, "17:00 mumu kapanış seansını (18:00–18:10) içerir");
ok(saatlik([{ ts: T(0, "10:00"), close: 50 }])[0].open === 50 && saatlik(null).length === 0, "yalnız kapanışlı mum ve boş girdi hata vermez");
const B = botKaynak();
ok(/const hh = mrg\(mk\(o, "h"\), saatlik\(\[\.\.\.\(A15\[s\] \|\| \[\]\), \.\.\.q\.filter\(r => r\.open > 0\)\]\), t => t\)\.filter\(r => r\.ts >= Date\.now\(\) - 92 \* 864e5\);/.test(B), "bot: saatlik seri eski kayıt + 15 dk mumlardan, son 92 gün");
ok(/list\.some\(s => old\[s\] && !old\[s\]\.hb\)\) for \(const w of ptr\.m15w\.slice\(-14\)\)/.test(B) && /h: hh\.length \? pkO\(hh\) : undefined, hb: o\?\.hb \|\| hbOk \? 1 : undefined/.test(B), "bot: 15 dk arşivi yalnız hb olmayan dosya varken bir kez okunur");
ok((B.match(/fetchIntra\(s\)/g) || []).length === 2 && !/fetchRange\(s, "(60m|1h)"/.test(B), "bot: Yahoo'ya ek istek yok (saatlik veri zaten çekilen 15 dk mumlardan)");
const A = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8");
ok(/const _HR=\{"1H":\[7,1\],"1A":\[31,1\],"3A":\[92,2\]\}/.test(A), "uygulama: 1H = 1 sa (7 gün) · 1A = 1 sa (31 gün) · 3A = 2 sa (92 gün)");
ok(/if\(H1P&&H1P\.length>5\)\{_hr=!0;return toP\(H1P\)\}\n    if\(rg==="1H"\)/.test(A), "uygulama: saatlik veri varsa 1H'nin eski 15 dk yolundan ÖNCE kullanılır");
ok(/\[h1,setH1\]=useState\(null\)/.test(A) && /,xd,h1\]\);/.test(A) && /timeVisible:!!intra\|\|_hr/.test(A), "uygulama: veri gelince grafik yeniden çizilir, eksende saat görünür");
ok(/if \(\(!o\?\.d5b \|\| !fresh\) && B5\.n < 150\) \{ B5\.n\+\+; const f = await fetchRange\(s, "1d", "5y"\)/.test(B) && /d5: d5\.length > 300 \? pk\(d5\) : undefined/.test(B), "bot: 5 yıllık günlük kapanış bir kez çekilir (turda en çok 150 hisse), sonra günlük birleşir");
ok(/_histGet\(sy,"d5"\)\.then\(h=>h&&h\.length>400\?h:_histGet\(sy,"w"\)\)/.test(A) && /\(rg==="5Y"&&!_D5\?\[10,40\]:\[50,200\]\)/.test(A), "uygulama: 5Y günlük (yoksa haftalık), günlükte Ort. 50/200");
ok(/async function m5Save\(ptr\) \{ const L = \[\.\.\.new Set\(\[\.\.\.ALLSYMS, \.\.\.syms, "XU100"/.test(B), "bot: 5 dk mum canlı dosyadaki tüm hisseler için (1G her hissede 5 dk)");
ok(/async function _m5Rows\(t\)\{const o=await _rtLoad\("m5\.json"\);if\(!_rtFresh\(o,35\)\)return null;/.test(A) && /pc:x\[2\]\|\|0,ts:o\.ts\}\}/.test(A), "uygulama: 5 dk dosyası 35 dk'ya kadar gecikse de 1G 15 dk'ya düşmez");
ok(/tm=setTimeout\(go,ts\?Math\.min\(33e4,Math\.max\(6e4,ts\+33e4-Date\.now\(\)\)\):6e4\)/.test(A), "1G: yeni 5 dk dosyası yazıldıktan ~30 sn sonra yenilenir (5 dk'da bir)");
ok(/setInterval\(\(\)=>\{document\.visibilityState==="visible"&&_t5F\(\)\},3e5\)/.test(A) && (A.match(/const t5=_useT5\(\)/g) || []).length === 5 && /\},\[t,t5\]\);/.test(A), "uygulama: sinyal ve Eagle Trader verileri 5 dk'da bir yenilenir (5 ekran)");
ok(/setInterval\(function\(\)\{document\.visibilityState==="visible"&&load\(\)\},6e4\)/.test(readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8")), "site: dakikada bir yeniler (5 dk içinde kalır)");
ok(/if\(rg==="1G"&&_in&&pts\.length>1\)\{const dL=/.test(A) && /pts\.unshift\(\{time:t_,value:pc0,d:"Önceki kapanış"\}\)/.test(A) && A.indexOf('d:"Önceki kapanış"') > A.indexOf("pts.splice(0,pts.length,...f)}"), "1G önceki kapanıştan başlar (seans kırpmasından sonra, taban yoksa günlük veriden)");
ok(/if\(rg==="1G"&&_in&&_bs>0\)se\.createPriceLine\(\{price:_bs,color:"#A3A0A1",lineWidth:1,lineStyle:2/.test(A), "1G önceki kapanış çizgisi (kesikli, ince)");
{ const S = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
  ok(/günlük grafikleri 5 dk mumların sonucuna göre yaz[\s\S]{0,400}_rtLoad\("m5\.json"\)[\s\S]{0,900}x\.c\[j\]=cl/.test(A), "günlük grafikte bugünün mumu 5 dk mumlarından (kapanış son 5 dk, uçlar gün içi)");
  ok(/tüm grafiklerde 5 dk mumların sonucu[\s\S]{0,300}const L5=m5&&m5\.rows/.test(A) && /useEffect\(\(\)=>\{if\(!sy\)return;let x=!1;setM5\(null\)/.test(A), "çizgi grafiklerde her aralığın son noktası son 5 dk mumu (5 dk verisi her aralıkta yüklenir)");
  ok(!/KORUYUCU TRAILING STOP|trailingStop\.seviye1/.test(A) && !/POZ\\u0130SYON B\\xDCY|G\\u0130R\\u0130\\u015E ZAMANI/.test(A), "hisse kartında trailing stop, pozisyon büyüklüğü ve giriş zamanı kartı yok");
  ok(/@media \(min-width:721px\)\{\.has-bottom-nav\{padding-bottom:0\}\}/.test(A) && /className:"desk-only",style:\{width:72[\s\S]{0,300}?position:"sticky"/.test(A), "sol menü sabit: masaüstünde alt menü boşluğu yok (sayfa sonunda yukarı itilmez)");
  ok(!/,ago=function/.test(S) && /agoH=function/.test(S), "site: ago çakışması yok (ago is not a function hatası)");
  const tabs = (S.match(/TABS=\[(.*?)\],TMAP/) || [])[1] || "", oi = S.indexOf('$("out").innerHTML=out.join'), ki = S.indexOf('add("kaynak"'), ni = S.indexOf('$("nav").innerHTML');
  ok((tabs.match(/\["/g) || []).length === 7 && !/"all"/.test(tabs) && oi > ki && oi < ni && /GRP=\{uzak:\["kacin"/.test(S) && /if\(mc\.ok\|\|an\.length\)add\("mcp"/.test(S) && /var KB=\{z52:"✓"/.test(S),
    "site sadeleştirme: 7 sekme, birleşik bölümler (kaçın, sektörler, takvim, ölçüm), kenar rozeti, MCP kapalıyken gizli, kaynak/ölçümler bölümü çizilir"); }
/* 🧱 2026-12-12: uygulamadaki kırılım kodu bot/kirilim.mjs ile birebir aynı + aynı sonuç; durum satırı ve Kırılım düğmesi */
{ const K = readFileSync(new URL("./kirilim.mjs", import.meta.url), "utf8"), core = K.slice(K.indexOf("export const KP"), K.indexOf("/* 200 HMA")).replace(/export /g, ""), hm = K.match(/export function hma200\(w\) \{[^\n]*\n/)[0].replace("export ", "");
  const i0 = A.indexOf("const _KIR=(()=>{"), blk = A.slice(i0 + 17, A.indexOf("return{KP,kirilimTara,hma200}})()", i0));
  ok(i0 > 0 && blk === core + hm, "uygulama kırılım kodu = bot/kirilim.mjs (birebir)");
  const M = await import("./kirilim.mjs"), F = new Function(blk + "return{KP,kirilimTara,hma200}")(), b = (c, o = {}) => ({ ts: 0, open: o.o ?? c, high: o.h ?? c + 1, low: o.l ?? c - 1, close: c, volume: o.v ?? 1000 });
  const d = Array.from({ length: 150 }, (_, i) => [40, 80, 120].includes(i) ? b(99, { h: 100, l: 97 }) : b(95)); d.push(b(102, { h: 102.5, l: 99, v: 3000 }), b(102.5, { h: 103, l: 101.5, v: 900 }));
  ok(JSON.stringify(F.kirilimTara(d, F.KP, d.length - 60)) === JSON.stringify(M.kirilimTara(d, M.KP, d.length - 60)) && F.kirilimTara(d, F.KP, d.length - 60).son?.faz === "KIRILIM", "uygulama ve bot aynı durumu verir (KIRILIM, retest bekleniyor)");
  ok(/KD=_kirDur\(daily,lg\["5Y"\]\)/.test(A) && /KD&&KD\.txt\?React\.createElement/.test(A) && /\["kr","Kırılım"\]/.test(A) && /ov\.kr&&KD&&!_in/.test(A) && /bilgi, kanıtlı kenar yok/.test(A), "hisse grafiği: kırılım durum satırı + Kırılım düğmesiyle direnç / 200 HMA kesikli çizgileri (bilgi)"); }
ok((A.match(/crosshairMarkerRadius:3,crosshairMarkerBorderWidth:0,/g) || []).length === 2 && !/crosshairMarkerRadius:5/.test(A), "grafik işaretçisi düz nokta (3 px, halkasız)");
{ const A2 = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8");
  ok((A2.match(/minBarSpacing:\.01/g) || []).length >= 4, "5Y grafik tüm noktaları sığdırır (minBarSpacing .01: 1250 gün 375 px'e sığar)"); }
{ const S2 = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8"), A3 = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8");
  ok(/\["swing","SWING TRADE"\],\["uzun","Uzun"\],\["model","Model Portföy"\],\["hma","200 Haftalık"\],\["piyasa","Piyasa"\],\["genel","Takip Listesi"\]/.test(S2) && /wma:"hma",/.test(S2) && /model:"model",/.test(S2), "site sekmeleri: SWING TRADE, Model Portföy, 200 Haftalık, Takip Listesi");
  ok(/\["hafta","📆 HAFTALIK ÖZET","bt"\]/.test(S2) && /burada görünür\.<\/div>'\)\),"karne"\);\}/.test(S2) && /SUBT=\[\["bt","Backtest"\],\["karne","Canlı Karne"\]\]/.test(S2) && /GOM&&\/\^\(bt\|karne\)\$\//.test(S2), "haftalık özet + canlı karne yalnız Backtest'te (Canlı Karne alt sekmesi)");
  ok(/body\[data-t=genel\] #out section\{border:1px solid/.test(S2), "Takip Listesi: VİOP gibi kutulu başlık");
  ok(/flex:"1 1 0",minWidth:0,whiteSpace:"nowrap"/.test(A3) && /\/\* 📏 2026-12-14 #296/.test(A3), "grafik aralık düğmeleri (1G…Tümü) tek satır, göstergeler alt satırda"); }
{ const A4 = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8"), S4 = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
  ok(/function VfCard\(/.test(A4) && /React\.createElement\(VfCard,\{root:"XU030D"/.test(A4) && /React\.createElement\(VfCard,\{root:cs,/.test(A4) && /React\.createElement\(VfCard,\{root:M_\[0\]/.test(A4) && !/name:"BIST 30: VİOP endeks dayanağı"/.test(A4), "VİOP grafikleri kontratın kendi fiyatı (pay · XU030D · metaller)");
  ok(/MT&&MT\.length&&!GOM\)add\("metal"/.test(S4) && /a\.news\.map\(\(h,i\)=>/.test(A4), "değerli metaller Eagle Sinyalleri'nden VİOP'a taşındı, haberler metalin altında"); }
{ const S5 = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8"), O5 = readFileSync(new URL("./ozet.mjs", import.meta.url), "utf8"), K5 = readFileSync(new URL("./kayit.mjs", import.meta.url), "utf8"), { SEKTOR } = await import("./analiz.mjs");
  ok(SEKTOR.length >= 22 && /for \(const \[k\] of SEKTOR\) if \(!list\.includes\(k\)\) list\.push\(k\)/.test(K5) && /for \(const \[k\] of SEKTOR\) \{ const a = await assetSig\(k\)/.test(O5) && /sektor: _site\.sektor \|\| null/.test(O5) && /window\.__SEK=d\.sektor\|\|null/.test(S5), "sektör endeksleri: 24 endeks grafik dosyası + teknik motor + sitede (yalnız XBANK değil)");
  ok(/all: THEMES_\[t\.n\] \|\| t\.mem/.test(O5) && /\(t\.all\|\|t\.mem\|\|\[\]\)\.map/.test(S5) && /d\.themeMiss&&d\.themeMiss\.length/.test(S5), "temalar: tam üye listesi + sıralama dışı tema görünür"); }
console.log(fail ? `✗ ${fail} hata` : "✓ grafik aralık testleri geçti · 5Y günlük testleri geçti · 1G 5 dk mum ve 5 dk yenileme · 1G önceki kapanıştan başlar"); process.exit(fail ? 1 : 0);

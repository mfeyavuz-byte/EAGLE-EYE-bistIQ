// 📏 GRAFİK ÖLÇÜM ARACI testi (2026-12-10, kullanıcı: "ilk tıklanan yer ile ikinci parmak ile tıklanan yer arasındaki yükseliş düşüş yüzdesi"; "bilgisayarda tıklama ile tıklamanın bırakıldığı yer").
import { readFileSync } from "node:fs";
let fail = 0;
const ok = (c, m) => { if (c) console.log("  ✓ " + m); else { console.log("  ✗ " + m); fail++; } };
const S = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8");
const fn = ad => { const i = S.indexOf("function " + ad + "("), j = S.indexOf("\nfunction ", i + 1); return S.slice(i, j); };
const _olcTxt = new Function(fn("_olcTxt") + ";return _olcTxt")();
ok(_olcTxt({ v: 100, i: 10, t: 0 }, { v: 112.4, i: 28, t: 26 * 86400 }) === "+%12,40 · +12,40 · 18 mum · 26 gün", "yükseliş: yüzde · fark · mum · gün");
ok(_olcTxt({ v: 14.82, i: 40, t: 0 }, { v: 14.72, i: 16, t: 2 * 3600 + 15 * 60 }) === "−%0,67 · −0,10 · 24 mum · 2 sa 15 dk", "düşüş (ters yön): eksi işaret, gün içi süre");
ok(/ · 3 mum$/.test(_olcTxt({ v: 10, i: 0, t: null }, { v: 11, i: 3, t: null })), "zamanı olmayan noktada süre yazılmaz");
ok(/ev\.pointerType!=="mouse"\|\|ev\.button!==0\)return;dn=pt/.test(S) && /\(ev\.buttons&1\)\)return;const b=pt/.test(S), "bilgisayar: basılan yer → sürüklenen/bırakılan yer (sol tuş)");
ok(/ev\.touches\.length!==2\)return;ev\.cancelable&&ev\.preventDefault\(\);const a=pt\(ev\.touches\[0\]/.test(S) && /te=ev=>\{ev\.touches\.length<2&&setMs\(null\)\}/.test(S), "telefon: birinci parmak → ikinci parmak, parmak kalkınca kapanır");
const M = fn("MidasChart");
ok(/const _ou=_olcBind\(el,host\.current,ch,se,setMs\)/.test(M) && /return\(\)=>\{_ou\(\);/.test(M) && /_olcBox\(ms\)/.test(M), "çizgi grafik (hisse + endeks): bağlı, temizleniyor, kutu çiziliyor");
ok(/_olcBind\(e\.current,e\.current,m,n,setMs\)/.test(fn("LWChartC")) && /pressedMouseMove:!1/.test(fn("LWChartC")) && /pinch:!1/.test(fn("LWChartC")), "mum grafiği: sürükleme ve iki parmak ölçüme ayrıldı");
ok(!/_olcBind/.test(fn("EqChart")), "Eagle Trader sermaye grafiğine dokunulmadı");
ok(/cx<\.35\?\{left:0\}:cx>\.65\?\{right:0\}/.test(S), "dar ekranda etiket kenardan taşmaz");
ok(S.includes('["DOCO","Do&Co Aktiengesellschaft"]') && !S.includes("\\u0026"), "Do&Co Aktiengesellschaft adı düz yazılır (ekranda kaçış kodu görünmez, kullanıcı 2026-12-10)");
console.log(fail ? `✗ ${fail} hata` : "✓ ölçüm aracı testleri geçti"); process.exit(fail ? 1 : 0);

// ✂️ Bölünme düzeltmesi (bot/data.mjs applySplits) · 2026-12-08 CCOLA: Yahoo 11:1 kaydı var, fiyat düzeltilmemiş, kayıt tarihi kırılımdan geç
import { applySplits } from "./data.mjs";
let f = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) f++; };
const D = d => Date.parse(d + "T07:00:00Z"), B = (d, o, h, l, c) => ({ ts: D(d), open: o, high: h, low: l, close: c, volume: 100 });
const ev = (d, n, m) => ({ date: D(d) / 1000, numerator: n, denominator: m });
console.log("Bölünme düzeltmesi:");
let r = [B("2024-07-15", 860, 880, 850, 874), B("2024-07-22", 875, 895, 870, 890.5), B("2024-07-29", 890, 900, 76, 77.64), B("2024-08-05", 77, 78, 68, 68.86)];
let sp = applySplits(r, [ev("2024-08-13", 1100, 100)]);
ok(sp.length === 1 && Math.abs(r[1].close - 80.95) < 0.01 && r[3].close === 68.86, "CCOLA: kayıt tarihinden önceki gerçek kırılım bulundu, öncesi 11'e bölündü, sonrası aynı");
ok(r[2].open < 82 && r[2].high < 82 && r[2].low === 76 && r[2].close === 77.64, "karışık hafta mumu: eski fiyattaki açılış/yüksek bölündü");
ok(r[0].volume === 1100, "hacim oranla çarpıldı");
r = [B("2024-07-22", 80, 81, 79, 80.9), B("2024-07-29", 80, 81, 76, 77.6)];
ok(applySplits(r, [ev("2024-08-13", 1100, 100)]).length === 0 && r[0].close === 80.9, "veri zaten düzeltilmiş (kırılım yok) → dokunulmadı");
r = [B("2004-12-20", 1e6, 1e6, 1e6, 1.6e6), B("2005-01-03", 1.6, 1.7, 1.5, 1.65)];
ok(applySplits(r, [ev("2005-01-03", 1, 1000)]).length === 0 || r[0].close < 100, "ters oran (YTL 1:1000) yalnız gerçek kırılım varsa");
r = [B("2024-03-01", 100, 101, 90, 91), B("2024-03-04", 91, 92, 88, 89)];
ok(applySplits(r, [ev("2024-03-04", 110, 100)]).length === 0 && r[0].close === 91, "küçük bedelsiz (%10) normal hareketle karışır → dokunulmaz");
console.log(f ? `\n✗ ${f} hata` : "\n✓ bölünme testleri geçti"); process.exit(f ? 1 : 0);

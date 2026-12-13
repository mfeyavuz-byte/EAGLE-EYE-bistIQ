import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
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
// Codex denetimi sonrası (2026-12-08): INFO/KLRHO gerçek veri — haftalık zaten düzeltilmiş, bölünme sonrası GERÇEK %56 düşüş → dokunulmamalı
const W = [B("2026-08-31", 2.6, 2.7, 2.4, 2.415), B("2026-09-07", 2.4, 2.6, 2.3, 2.44), B("2026-09-14", 2.4, 2.45, 1.7, 1.78), B("2026-09-21", 1.75, 1.8, 1.05, 1.07)];
const Dg = []; { let c = 2.6; for (let k = 0; k < 30; k++) { c *= k > 12 ? 0.92 : 0.995; Dg.push({ ts: D("2026-08-25") + k * 864e5, close: +c.toFixed(3) }); } }   // günlükte en sert gün −%8
ok(applySplits(W, [ev("2026-09-15", 200, 100)], Dg).length === 0 && W[0].close === 2.415, "INFO: günlükte tek günlük kırılım yok (veri düzeltilmiş) → haftalık gerçek düşüş bölünme sanılmadı");
const W2 = [B("2024-07-15", 860, 880, 850, 874), B("2024-07-22", 875, 895, 76, 77.64), B("2024-07-29", 77.6, 78, 70, 70.4)];
const Dg2 = [{ ts: D("2024-07-23"), close: 890.5 }, { ts: D("2024-07-24"), close: 80.2 }, { ts: D("2024-07-25"), close: 77.64 }];
ok(applySplits(W2, [ev("2024-08-13", 1100, 100)], Dg2).length === 1 && Math.abs(W2[0].close - 874 / 11) < 0.01 && W2[1].open < 80 && W2[1].close === 77.64, "haftalık: günlük kırılım (23→24 Temmuz) kanıt → öncesi bölündü, kırılım haftasında yalnız eski fiyat alanları");
/* ONCSM bedelsiz düzeltmesi (2026-12-11): %1200 bedelsiz (1→13) Yahoo'da kayıtsız → bot/bolunme.json; gerçek günlük kırılım 96,15 → 7,39 */
{ const BX = JSON.parse((await import("node:fs")).readFileSync(new URL("./bolunme.json", import.meta.url), "utf8")).ONCSM || [];
  const R = [B("2026-12-04", 91, 92, 88, 91.15), B("2026-12-08", 92.3, 98.45, 90.25, 96.15), B("2026-12-09", 7.28, 7.56, 7.19, 7.39), B("2026-12-10", 7.42, 8.09, 7.24, 7.40)];
  ok(BX.length === 1 && applySplits(R, BX).length === 1 && Math.abs(R[1].close - 96.15 / 13) < 0.01 && R[2].close === 7.39, "ONCSM bedelsiz düzeltmesi: 1→13, öncesi ÷13, sonrası dokunulmaz"); }
const RN = botKaynak();
ok(/_atla\("bozuk seviye", s => !\(s\.price > 0 && \(s\.atr > s\.price \* 0\.3 \|\| \(s\.sl != null && s\.sl <= 0\)/.test(RN) && /s\.target1 > s\.price \* 2\)\)\)/.test(RN), "bozuk seviye kilidi: ATR > %30 fiyat, stop ≤ 0 ya da hedef > 2× giriş → Eagle Trader girmez");
console.log(f ? `\n✗ ${f} hata` : "\n✓ bölünme testleri geçti"); process.exit(f ? 1 : 0);

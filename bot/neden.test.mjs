// 🔎 neden işlem yok satırı: sayılar gerçek karar kaydından (st.atla), işlem açılan gün yazılmaz, yalnız bilgi
import { test } from "node:test";
import { equal, ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nedenYok } from "./neden.mjs";
const oku = f => readFileSync(new URL(f, import.meta.url), "utf8"), T = h => Date.parse(`2026-12-17T${h}:00+03:00`), a = (why, n, d = "2026-12-17") => Array.from({ length: n }, (_, i) => ({ sym: why + i, d, why }));
const S = { lastScan: { t: T("17:45") }, atla: [...a("rejim", 6), ...a("RR<3", 3), ...a("soğuma", 4, "2026-12-11")] };
test("neden işlem yok: günün elenen adaylarını nedenine göre sayar, eski gün karışmaz", () => {
  equal(nedenYok(S, T("18:10")), "Bugün işlem yok: 6 aday dip alımı değil (savunmada yalnız dip alınır) · 3 adayda kazanç/risk düşük (en az 3 olmalı)");
  ok(nedenYok(S, T("18:10") + 864e5).startsWith("Son seans (17.12) işlem yok: 6 aday")); });
test("neden işlem yok: işlem açılan gün, boş durum, erken saat, aday yok", () => {
  equal(nedenYok({ ...S, pos: { X: { date: "2026-12-17" } } }, T("18:10")), null); equal(nedenYok({ ...S, trades: [{ open: "2026-12-17" }] }, T("18:10")), null); equal(nedenYok(null), null); equal(nedenYok({}), null);
  equal(nedenYok({ lastScan: { t: T("11:00") } }, T("11:05")), "Bugün şimdiye kadar işlem yok: uygun AL adayı çıkmadı · yeni giriş yalnız 17:30 sonrası");
  ok(nedenYok({ ...S, aday: { "2026-12-17": [["A", 1]] } }, T("18:10")).includes("1 aday süzgeçleri geçti ama")); });
test("neden işlem yok: siteye gider ve kaçışlı yazılır; trader okumaz", () => {
  ok(oku("./trader-site.mjs").includes("neden: nedenYok(st) || undefined")); ok(oku("../standalone/bot.html").includes("esc(t.neden)")); ok(!/nedenYok/.test(oku("./trader.mjs"))); });

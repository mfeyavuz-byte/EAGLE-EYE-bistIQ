// 📋 Kodu olmayan istek kayıtlarının kanıtı: rapor ve temizlik notu depoda duruyor mu (#182, #274; kullanıcı 2026-12-20 "bunları da kapat")
import { test } from "node:test";
import { ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
const oku = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
test("öneri raporu 2026-12-10 arşivde", () => ok(oku("arsiv/oneriler/ONERILER-2026-12-10.md").length > 1000));
test("priceless-wing temizlik kaydı duruyor", () => ok(/git worktree list \| grep priceless` → yok/.test(oku("tools/TEMIZLIK-2026-12-13.md"))));

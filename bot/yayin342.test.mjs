import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
test("yayın aracı #342: bot ve tools altındaki tüm testler koşar", () => { assert.match(readFileSync(new URL("../tools/yayinla.sh", import.meta.url), "utf8"), /^node --test .*bot\/\*\.test\.mjs tools\/\*\.test\.mjs /m); });

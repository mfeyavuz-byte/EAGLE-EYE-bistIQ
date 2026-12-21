// 🚦 #339 GitHub kotası: 403 nedeni kaydı, yan yazmaların beklemesi, ana gist'in hep denenmesi
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { blockMs, ghBlock, ghKur, isLimit, kotaSatir, yanGist } from "./ghlimit.mjs";

const G = "https://api.github.com/gists/", yeni = () => join(mkdtempSync(join(tmpdir(), "ghk-")), "b.json");
const R = (status, h = {}, body = "{}") => new Response(body, { status, headers: h });
const kur = (yanit, file = yeni()) => { const gelen = [], satir = [], hedef = { fetch: async (u, o = {}) => { gelen.push((o.method || "GET") + " " + u); return yanit(u, o); } };
  return { gelen, satir, hedef, file, st: ghKur({ ana: "ANA", file, hedef, log: { error: s => satir.push(s) } }) }; };

test("github kotası: 403 nedeni yazılır, yan yazma bekler, ana gist ve okuma hep denenir", async () => {
  const reset = Math.floor(Date.now() / 1000) + 600, k = kur(() => R(403, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(reset) }, '{"message":"API rate limit exceeded"}'));
  const r = await k.hedef.fetch(G + "CANLI", { method: "PATCH" });
  assert.equal(r.status, 403); assert.match(await r.text(), /rate limit/, "gövde çağırana bozulmadan gider");
  assert.match(k.satir[0], /403 · kalan 0 · .*rate limit exceeded/);
  const b = ghBlock(Date.now(), k.file); assert.ok(Math.abs(b.until - reset * 1e3) < 2000);
  assert.equal((await k.hedef.fetch(G + "CANLI", { method: "PATCH" })).status, 429); assert.equal(k.gelen.length, 1, "yan yazma ağa çıkmadı");
  await k.hedef.fetch(G + "ANA", { method: "PATCH" }); await k.hedef.fetch(G + "CANLI"); assert.equal(k.gelen.length, 3);
});
test("github kotası: süre dolunca yazma yeniden başlar", async () => {
  const file = yeni(); writeFileSync(file, JSON.stringify({ until: Date.now() - 1 })); const k = kur(() => R(200), file);
  assert.equal((await k.hedef.fetch(G + "CANLI", { method: "PATCH" })).status, 200);
});
test("github kotası: yetki 403'ü sınır sayılmaz, bekletme yok", async () => {
  const k = kur(() => R(403, { "x-ratelimit-remaining": "4000" }, '{"message":"Resource not accessible"}')); await k.hedef.fetch(G + "CANLI", { method: "PATCH" });
  assert.match(k.satir[0], /not accessible/); assert.equal(ghBlock(Date.now(), k.file), null);
});
test("github kotası: kullanım satırı, GitHub dışı istekler sayılmaz, bekleme 1–60 dk", async () => {
  const k = kur(() => R(200, { "x-ratelimit-used": "89", "x-ratelimit-limit": "5000", "x-ratelimit-reset": "1797875144", "x-ratelimit-resource": "core" }));
  await k.hedef.fetch("https://example.com/x"); await k.hedef.fetch(G + "ANA"); assert.equal(k.st.n, 1);
  assert.equal(kotaSatir(k.st.kota, k.st.n), "GitHub kotası: 89/5000 kullanıldı (hesap geneli) · yenilenme 20:45 · bu süreç 1 istek");
  assert.equal(blockMs(R(429, { "retry-after": "5" })), 60e3); assert.equal(blockMs(R(429, { "retry-after": "99999" })), 3600e3); assert.equal(blockMs(R(403)), 600e3);
  assert.equal(isLimit(R(200, { "x-ratelimit-remaining": "0" })), false); assert.equal(yanGist(G + "ANA", "PATCH", "ANA"), false); assert.equal(yanGist(G + "X", "GET", "ANA"), false);
});
test("github kotası: kancalar run.mjs giriş bloğunda kurulur", async () => {
  const { readFileSync } = await import("node:fs"), s = readFileSync(new URL("./run.mjs", import.meta.url), "utf8"); assert.match(s, /ghKur\(\)/); assert.match(s, /kotaSatir\(/);
});

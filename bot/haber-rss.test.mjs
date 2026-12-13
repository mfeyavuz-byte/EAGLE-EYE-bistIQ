// 📰 #297 RSS ayrıştırma: başlık ve bağlantı aynı haberden (Yahoo'da <link> önce gelir)
import test from "node:test";
import assert from "node:assert/strict";
import { rssItems } from "./data.mjs";
test("RSS: başlık + bağlantı aynı item'dan, metal süzgeci", () => {
  const x = `<rss><channel><image><link>http://x</link><title>Kanal</title></image><item><description>gold bars</description><link>https://a/1</link><title>Texas buys gold</title></item><item><description>loans</description><link>https://a/2</link><title>Portable mortgages</title></item><item><link>https://a/3</link><title>Silver &amp; gold rally</title></item></channel></rss>`;
  assert.deepEqual(rssItems(x, 3), [{ t: "Texas buys gold", l: "https://a/1" }, { t: "Portable mortgages", l: "https://a/2" }, { t: "Silver & gold rally", l: "https://a/3" }]);
  assert.deepEqual(rssItems(x, 3, /gold/i).map(o => o.l), ["https://a/1", "https://a/3"]);
});

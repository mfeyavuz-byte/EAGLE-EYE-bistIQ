// 🧪 DENEY (deney becerisi, 2026-12-06): bir trade değişikliğini tek komutla taban (B) ile iki yolda kıyaslar ve karar tablosu basar.
// Taban + aday, normal ve ters gün içi yol → 4 süreç paralel (önbellekten). Ölçütler sabit: toplam getiri · test %40 · max DD · faiz engeli sonrası ₺/poz
// + EŞLİ BOOTSTRAP: günlük getiri farkı (aday − B), 10 günlük bloklar, 2000 tekrar → "aday B'yi geçiyor" olasılığı (gürültü mü, gerçek mi).
// Canlı bayrağa ASLA dokunmaz; sonucu bot/kural-defteri.json'a yazar (kural sayımı eksik kalmasın).
// Kullanım: node tools/deney.mjs --sen=WH[,NS] [--from=2025-12-08|12ay] [--cache=~/.cache/eagle-sim.json] [--yenile] [--kok=/baska/kopya] [--kaydetme]
//   --kok: aday senaryolar başka bir kod kopyasından koşar (ör. motor değişikliği: kopyada B = yeni motor; ad "B@kok" olur)
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, statSync, unlinkSync, mkdtempSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
const arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=").slice(1).join("="), has = k => process.argv.includes("--" + k);
const ROOT = new URL("..", import.meta.url).pathname, KOK = arg("kok"), SEN = (arg("sen") || (KOK ? "B" : "")).split(",").filter(Boolean);
if (!SEN.length) { console.log("Kullanım: node tools/deney.mjs --sen=WH  (senaryo adları bot/portfolio-sim.mjs SCEN listesinde)"); process.exit(1); }
const FROM = arg("from") || "12ay", CACHE = (arg("cache") || join(homedir(), ".cache/eagle-sim.json")).replace(/^~/, homedir()), TMP = mkdtempSync(join(tmpdir(), "deney-"));
if (has("yenile") && existsSync(CACHE)) unlinkSync(CACHE);
if (existsSync(CACHE)) { const g = (Date.now() - statSync(CACHE).mtimeMs) / 864e5; if (g > 7) console.log(`⚠ önbellek ${g.toFixed(0)} günlük: son günler eksik. Tazelemek için --yenile (veri yeniden çekilir, ~15 dk)`); }
const run = (dir, sen, rev, out) => new Promise((ok, no) => {
  const a = [join(dir, "bot/portfolio-sim.mjs"), FROM, "--saatlik", "--sen=" + sen, "--cache=" + CACHE, "--deney=" + out, ...(rev ? ["--ters-yol"] : [])];
  const p = spawn(process.execPath, a, { cwd: dir, stdio: ["ignore", "ignore", "pipe"] }); let e = ""; p.stderr.on("data", d => e += d);
  p.on("close", c => c ? no(new Error(`${sen}${rev ? " (ters)" : ""}: çıkış ${c}\n${e.slice(-600)}`)) : ok(JSON.parse(readFileSync(out, "utf8"))));
});
const t0 = Date.now(), J = [[ROOT, "B", 0], [ROOT, "B", 1], [KOK || ROOT, SEN.join(","), 0], [KOK || ROOT, SEN.join(","), 1]].map((x, i) => [...x, join(TMP, i + ".json")]);
let R; if (!existsSync(CACHE)) { console.log("Önbellek yok: önce taban veriyi çekip yazar, sonra kalan 3 koşu paralel…"); const f = await run(...J[0]); R = [f, ...await Promise.all(J.slice(1).map(j => run(...j)))]; }
else { console.log(`4 koşu paralel (taban + ${SEN.join(", ")} · normal + ters yol)…`); R = await Promise.all(J.map(j => run(...j))); }
const pick = (r, id) => r.sen.find(s => s.id === id);
const M = log => { const v = log.map(x => x[1]), k = Math.floor(v.length * 0.6); let pk = -1, dd = 0; for (const x of v) { pk = Math.max(pk, x); dd = Math.max(dd, (pk - x) / pk); } return { g: (v.at(-1) / R[0].start - 1) * 100, t: (v.at(-1) / v[k] - 1) * 100, dd: dd * 100, k }; };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function boot(a, b, from = 0) {   // eşli blok bootstrap: P(ortalama günlük fark > 0)
  const B = new Map(b.map(x => [x[0], x[1]])), d = []; for (let i = Math.max(1, from); i < a.length; i++) { const p0 = B.get(a[i - 1][0]), p1 = B.get(a[i][0]); if (p0 && p1) d.push(a[i][1] / a[i - 1][1] - p1 / p0); }
  if (d.length < 20) return null; const L = 10, n = d.length; let w = 0;
  for (let r = 0; r < 2000; r++) { let s = 0, c = 0; while (c < n) { const st = Math.floor(rnd() * (n - L)); for (let j = 0; j < L && c < n; j++, c++) s += d[st + j]; } if (s > 0) w++; }
  return Math.round(w / 20); }
const f = n => (n >= 0 ? "+" : "") + n.toFixed(2), tl = n => (n >= 0 ? "+" : "−") + Math.abs(Math.round(n)).toLocaleString("tr-TR") + "₺";
console.log(`\nDENEY · ${R[0].from} → ${R[0].to} · evren ${R[0].evren} · ${((Date.now() - t0) / 60e3).toFixed(1)} dk\n`);
const L = JSON.parse(readFileSync(join(ROOT, "bot/kural-defteri.json"), "utf8")), sonuc = [];
/* taban kimliği (Gemini denetimi 2026-12-07): hangi canlı bayraklar + hangi commit üzerinde ölçüldü (RR3 sonrası taban değişti) */
const { execSync: _ex } = await import("node:child_process");
const TABAN = (() => { let sha = "?"; try { sha = _ex("git rev-parse --short HEAD", { cwd: ROOT }).toString().trim(); } catch {} return { sha, bayrak: (JSON.parse(readFileSync(join(ROOT, "bot/bayraklar.json"), "utf8")).acik || []).map(b => b.bayrak + "=" + (b.deger ?? true)) }; })();
for (const id of SEN) {
  const ad = KOK ? id + "@kok" : id, satir = [], krit = [];
  for (const yol of [0, 1]) {
    const b = pick(R[yol], "B"), x = pick(R[yol + 2], id); if (!x) { console.log(`✗ ${id} senaryosu bulunamadı (portfolio-sim SCEN)`); process.exit(1); }
    const mb = M(b.log), mx = M(x.log), nb = b.engel?.net ?? 0, nx = x.engel?.net ?? 0, pAll = boot(x.log, b.log), pT = boot(x.log, b.log, mx.k);
    const c = { g: mx.g > mb.g, t: mx.t > mb.t, dd: mx.dd <= mb.dd + 1, n: nx > nb }; krit.push(c);
    satir.push(`${yol ? "ters  " : "normal"} │ getiri ${f(mx.g)}% (B ${f(mb.g)}) ${c.g ? "✓" : "✗"} │ test %40 ${f(mx.t)}% (B ${f(mb.t)}) ${c.t ? "✓" : "✗"} │ DD %${mx.dd.toFixed(1)} (B %${mb.dd.toFixed(1)}) ${c.dd ? "✓" : "✗"} │ net ${tl(nx)}/poz (B ${tl(nb)}) ${c.n ? "✓" : "✗"} │ B'yi geçme olasılığı: tüm %${pAll ?? "?"} · test %${pT ?? "?"} │ plasebo ${x.plasebo?.pct ?? "?"}. yüzdelik`);
  }
  const gec = krit.every(c => c.g && c.t && c.dd && c.n), kis = !gec && krit.every(c => c.g && c.dd);
  console.log(`${ad}: ${pick(R[2], id)?.label || ""}`); satir.forEach(s => console.log("  " + s));
  console.log(`  KARAR: ${gec ? "✓ iki yolda dört ölçütü de geçti → canlıya alma kullanıcıya sorulur (canliya-al)" : kis ? "≈ toplamda geçiyor, test/net ölçütünde eksik → kapalı kalır; olasılıklara bakıp kullanıcıya sor" : "✗ tabanı geçmedi → kapalı kalır"}\n`);
  sonuc.push([ad, gec ? "✓" : kis ? "≈" : "✗", satir]);
  if (!has("kaydetme")) L.kurallar.push({ ad: "sim: " + ad, kaynak: "tools/deney.mjs", tarih: new Date().toISOString().slice(0, 10), taban: TABAN, sonuc: (gec ? "✓ " : kis ? "≈ " : "✗ ") + satir.map(s => s.split("│").slice(0, 3).join("·").replace(/\s+/g, " ")).join(" | ") });
}
if (!has("kaydetme")) writeFileSync(join(ROOT, "bot/kural-defteri.json"), JSON.stringify(L, null, 1));
console.log(`Ölçütler: iki yolda getiri > B, test %40 > B, max DD ≤ B + 1 puan, faiz engeli sonrası ₺/poz > B. Olasılık %90 altıysa fark gürültüden ayırt edilemez.`);
console.log(`Kural defteri: ${L.kurallar.length} kayıt${has("kaydetme") ? " (bu deney yazılmadı)" : " (bu deney eklendi)"}. Canlı ayara dokunulmadı.`);

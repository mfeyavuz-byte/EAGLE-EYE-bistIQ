// 🧪 DENEY (deney becerisi, 2026-12-06): bir trade değişikliğini tek komutla taban (B) ile iki yolda kıyaslar ve karar tablosu basar.
// Taban + aday, normal ve ters gün içi yol → 4 süreç paralel (önbellekten). Ölçütler sabit: faiz hariç işlem kârı (#340) · test %40 · max DD · faiz engeli sonrası ₺/poz
// + EŞLİ BOOTSTRAP: günlük getiri farkı (aday − B), 10 günlük bloklar, 2000 tekrar → "aday B'yi geçiyor" olasılığı (gürültü mü, gerçek mi).
// Canlı bayrağa ASLA dokunmaz; sonucu bot/kural-defteri.json'a yazar (kural sayımı eksik kalmasın).
// Kullanım: node tools/deney.mjs --sen=WH[,NS] [--from=2025-12-08|12ay] [--cache=~/.cache/eagle-sim.json] [--yenile] [--kok=/baska/kopya] [--kaydetme] [--kayit=dosya.json]
//   --kok: aday senaryolar başka bir kod kopyasından koşar (ör. motor değişikliği: kopyada B = yeni motor; ad "B@kok" olur)
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, statSync, unlinkSync, mkdtempSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { pDeger, bh, Q, ikiOlcum, kararlilik, kapiKarar, DSR_ESIK } from "../bot/kapi.mjs";
import { farkDSR } from "../bot/qt.mjs";
import { eslestir, islemKanit, islemMetni } from "../bot/eslesme.mjs";   /* 🔗 işlem bazında eşleştirilmiş fark + değişen işlem sayacı (A1/A5, 2026-12-13) */   /* 📐 deflated Sharpe (qtmath, #241) */   /* 🚪 ortak ölçüm kapısı (2026-12-08, #171) */
const arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=").slice(1).join("="), has = k => process.argv.includes("--" + k);
const ROOT = new URL("..", import.meta.url).pathname, KOK = arg("kok"), SEN = (arg("sen") || (KOK ? "B" : "")).split(",").filter(Boolean);
if (!SEN.length) { console.log("Kullanım: node tools/deney.mjs --sen=WH  (senaryo adları bot/portfolio-sim.mjs SCEN listesinde)"); process.exit(1); }
if (!process.env.CI && !process.argv.includes("--tam")) { console.error("⛔ Ağır ölçüm: GitHub Actions deney.yml'de koşar (bot/deney-baslat.json düzenle + push). Mac'te zorla: --tam"); process.exit(1); }   // 💻 2026-12-13 Mac enerjisi: ağır ölçüm yalnız CI
const FROM = arg("from") || "12ay", CACHE = (arg("cache") || join(homedir(), ".cache/eagle-sim.json")).replace(/^~/, homedir()), TMP = mkdtempSync(join(tmpdir(), "deney-"));
if (has("yenile") && existsSync(CACHE)) unlinkSync(CACHE);
if (existsSync(CACHE)) { const g = (Date.now() - statSync(CACHE).mtimeMs) / 864e5; if (g > 7) console.log(`⚠ önbellek ${g.toFixed(0)} günlük: son günler eksik. Tazelemek için --yenile (veri yeniden çekilir, ~15 dk)`); }
/* 🔒 KAPALI DÖNEM (2026-12-07, Codex/Gemini denetimi): son 3 ay hiçbir deneyde görülmez; kural seçildikten sonra --kapali-ac ile BİR KEZ sınanır.
   ⏱ GÜN İÇİ: varsayılan --gunici (canlı gibi gün içinde giriş); eski kapanış davranışı --kapanis. */
const KAPALI = +(arg("kapali") || 3),   /* arg() yoksa "" döner ("" ?? 3 = "" → 0 idi: kapalı dönem hiç devreye girmiyordu) */ HO = KAPALI > 0 ? new Date(Date.now() - KAPALI * 30.4 * 864e5).toISOString().slice(0, 10) : "", ACIK = has("kapali-ac"), GI = !has("kapanis");
const run = (dir, sen, rev, out, tam = false) => new Promise((ok, no) => {
  const a = [join(dir, "bot/portfolio-sim.mjs"), FROM, "--saatlik", "--sen=" + sen, "--cache=" + CACHE, "--deney=" + out, ...(rev ? ["--ters-yol"] : []), ...(GI ? ["--gunici"] : []), ...(HO && !tam ? ["--bitis=" + HO] : [])];
  const p = spawn(process.execPath, a, { cwd: dir, stdio: ["ignore", "pipe", "pipe"] }); let e = "", o = ""; p.stderr.on("data", d => e += d); p.stdout.on("data", d => { o = (o + d).slice(-20000); });   /* stdout kuyruğu: çıkış≠0 iken nedeni görünsün (GEC0 boş hata, #285) */
  p.on("close", c => c ? no(new Error(`${sen}${rev ? " (ters)" : ""}: çıkış ${c}\n${e.slice(-1500)}\n--- stdout son 40 satır ---\n${o.split("\n").slice(-40).join("\n")}`)) : ok(JSON.parse(readFileSync(out, "utf8"))));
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
let KR = null; if (ACIK && HO) { console.log(`🔓 Kapalı dönem açılıyor (${HO} sonrası, yalnız normal yol)…`); const o = [join(TMP, "k0.json"), join(TMP, "k1.json")]; KR = await Promise.all([run(ROOT, "B", 0, o[0], true), run(KOK || ROOT, SEN.join(","), 0, o[1], true)]); }
const hoRet = log => { const i = log.findIndex(x => x[0] > HO); return i < 1 ? null : (log.at(-1)[1] / log[i - 1][1] - 1) * 100; };
/* 💵 #340 ANA ÖLÇÜT: faiz hariç işlem kârı (% başlangıç). %39 nakit faizi az işlem yapan kuralı iyi gösteriyordu; faizli toplam getiri yalnız bilgi. Eski çıktı dosyasında faiz alanı yoksa toplam getiriye düşer */
const islK = (s, start) => (s && s.faiz != null && s.eq > 0 ? (s.eq - start - s.faiz) / start * 100 : null);
const f = n => (n >= 0 ? "+" : "") + n.toFixed(2), tl = n => (n >= 0 ? "+" : "−") + Math.abs(Math.round(n)).toLocaleString("tr-TR") + "₺";
const PEN = `${R[0].from}→${R[0].to}${GI ? " gün içi" : " kapanış"}`, DEN = JSON.parse(readFileSync(join(ROOT, "bot/kural-defteri.json"), "utf8")).kurallar.filter(x => x.pencere === PEN).length;
const { pencereAd } = await import("../bot/olcum-meta.mjs"), PAD = pencereAd(R[0].from, R[0].to);
console.log(`\nDENEY · ${PAD} · "12 ay" penceresinin son ${KAPALI} ayı kapalı dönem (holdout)`);
console.log(`  ${R[0].from} → ${R[0].to}${HO ? ` (kapalı dönem ${HO} sonrası görülmedi)` : ""} · ${GI ? "gün içi giriş" : "kapanışta giriş"} · evren ${R[0].evren} (bugünkü 607 hisse havuzu, borsadan çıkanlar yok) · ${((Date.now() - t0) / 60e3).toFixed(1)} dk`);
console.log(`Bu pencerede daha önce ${DEN} deneme yapıldı: çok deneme = şans eseri "iyi" çıkan kural riski artar.\n`);
const L = JSON.parse(readFileSync(join(ROOT, "bot/kural-defteri.json"), "utf8")), sonuc = [], YENI = [];   /* YENI: bu koşunun kayıtları (--kayit=dosya: CI defteri değiştirmeden bot/deney-ci altına yazar, tools/coklu-kapi.mjs okur) */
/* taban kimliği (Gemini denetimi 2026-12-07): hangi canlı bayraklar + hangi commit üzerinde ölçüldü (RR3 sonrası taban değişti) */
const { execSync: _ex } = await import("node:child_process");
const TABAN = (() => { let sha = "?"; try { sha = _ex("git rev-parse --short HEAD", { cwd: ROOT }).toString().trim(); } catch {} return { sha, bayrak: (JSON.parse(readFileSync(join(ROOT, "bot/bayraklar.json"), "utf8")).acik || []).map(b => b.bayrak + "=" + (b.deger ?? true)) }; })();
for (const id of SEN) {
  const ad = KOK ? id + "@" + (KOK.replace(/\/+$/, "").split("/").pop() || "kok") : id,   /* kök klasör adı: farklı kök deneyleri aynı adla karışmasın (iki ölçüm / kararlılık) */ satir = [], krit = []; let P0 = null, E0 = null;
  for (const yol of [0, 1]) {
    const b = pick(R[yol], "B"), x = pick(R[yol + 2], id); if (!x) { console.log(`✗ ${id} senaryosu bulunamadı (portfolio-sim SCEN)`); process.exit(1); }
    const mb = M(b.log), mx = M(x.log), nb = b.engel?.net ?? 0, nx = x.engel?.net ?? 0, pAll = boot(x.log, b.log), pT = boot(x.log, b.log, mx.k), es = eslestir(b.isl, x.isl); if (!yol) { P0 = pAll; E0 = es; }
    const ib = islK(b, R[yol].start), ix = islK(x, R[yol + 2].start), fz = ib != null && ix != null;
    const c = { g: fz ? ix > ib : mx.g > mb.g, t: mx.t > mb.t, dd: mx.dd <= mb.dd + 1, n: nx > nb }; krit.push(c);
    satir.push(`${yol ? "ters  " : "normal"} │ ${fz ? `işlem kârı (faizsiz) ${f(ix)}% (B ${f(ib)}) ${c.g ? "✓" : "✗"} │ getiri ${f(mx.g)}% (B ${f(mb.g)}) ℹ` : `getiri ${f(mx.g)}% (B ${f(mb.g)}) ${c.g ? "✓" : "✗"}`} │ test %40 ${f(mx.t)}% (B ${f(mb.t)}) ${c.t ? "✓" : "✗"} │ DD %${mx.dd.toFixed(1)} (B %${mb.dd.toFixed(1)}) ${c.dd ? "✓" : "✗"} │ net ${tl(nx)}/poz (B ${tl(nb)}) ${c.n ? "✓" : "✗"} │ B'yi geçme olasılığı: tüm %${pAll ?? "?"} · test %${pT ?? "?"} │ plasebo ${x.plasebo?.pct ?? "?"}. yüzdelik · dairesel ${x.daire?.pct ?? "?"}. (B ${b.daire?.pct ?? "?"}.)`, `${yol ? "ters  " : "normal"} │ ${islemMetni(es)}`);
  }
  const GZ = !!E0?.gecersiz,   /* A5: bayrak hiçbir işlemi değiştirmediyse sonuç geçersiz (✓/✗ yazılmaz, kapıda "ölçülemedi") */
    gec0 = !GZ && krit.every(c => c.g && c.t && c.dd && c.n), kis0 = !GZ && !gec0 && krit.every(c => c.g && c.dd);
  /* 🚪 KAPI: p (normal yol bootstrap) · BH: bu penceredeki TÜM denemeler (p'si olmayan eski kayıt p=1) · iki ölçüm: aynı kuralın önceki kaydıyla yön · kararlılık: son 5 */
  const p = pDeger(P0), once = L.kurallar.filter(k => k.ad === "sim: " + ad), Pp = [...L.kurallar.filter(k => k.pencere === PEN).map(k => k.p ?? null), p], bhOk = bh(Pp).at(-1), yon = GZ ? 0 : gec0 || kis0 ? 1 : -1, iki = ikiOlcum(once.at(-1), yon);
  /* 📐 DSR: normal yol, ortak günlerin günlük getirisi (senaryo − taban); deneme = bugüne kadarki tüm deney kayıtları + bu */
  const DS = (() => { const g = l => new Map((l || []).map(([d, e]) => [d, e])), mb = g(pick(R[0], "B").log), mx = g(pick(R[2], id).log), G = [...mx.keys()].filter(d => mb.has(d)).sort(), rb = [], rx = [];
    for (let i = 1; i < G.length; i++) { rb.push(mb.get(G[i]) / mb.get(G[i - 1]) - 1); rx.push(mx.get(G[i]) / mx.get(G[i - 1]) - 1); } const r = farkDSR(rx, rb, L.kurallar.filter(k => k.kaynak === "tools/deney.mjs").length + 1); return r && { ...r, g0: G[1], d: rx.map((x, i) => +(x - rb[i]).toFixed(6)) }; })();   /* d: günlük fark serisi → kural defterinde, tools/coklu-kapi.mjs PBO/DSR (A2) */
  const kk = kapiKarar(gec0 ? "✓" : kis0 ? "≈" : "✗", { bhOk, iki, dsr: DS?.dsr ?? null, isl: E0 ? islemKanit(E0) : null }), gec = kk.karar === "✓", kis = kk.karar === "≈";
  console.log(`${ad}: ${pick(R[2], id)?.label || ""}`); satir.forEach(s => console.log("  " + s));
  let ho = null; if (KR) { const hb = hoRet(pick(KR[0], "B").log), hx = hoRet(pick(KR[1], id).log); ho = { b: hb, x: hx, ok: hb != null && hx != null && hx >= hb - 1 }; console.log(`  🔓 KAPALI DÖNEM: ${f(hx ?? 0)}% (B ${f(hb ?? 0)}) ${ho.ok ? "✓ belirgin kötü değil" : "✗ tabandan 1 puandan fazla kötü"}`); }
  console.log(`  KAPI: p=${p ?? "?"} · çoklu deneme BH (m=${Pp.length}, q=${Q}) ${bhOk ? "✓" : "✗"} · iki ölçüm ${iki == null ? "ilk ölçüm" : iki ? "✓ aynı yön" : "✗ önceki ölçümle ters"} · deflated Sharpe ${DS ? `%${(DS.dsr * 100).toFixed(1)} (${DS.trials} deneme, şans eşiği SR0 ${DS.sr0.toFixed(3)}, günlük fark SR ${DS.sr.toFixed(3)}, PSR>0 %${(DS.psr0 * 100).toFixed(1)}) ${DS.dsr >= DSR_ESIK ? "✓" : "✗"}` : "? (kısa seri)"} · kararlılık ${kararlilik([...once, { sonuc: kk.karar }])}${kk.neden ? " · ⏸ " + kk.neden : ""}`);
  console.log(`  KARAR: ${GZ ? "⊘ GEÇERSİZ: bayrak bu ölçümde hiçbir işlemi değiştirmedi → karar verilemez (ölçüm kurgusu düzeltilmeli)" : gec ? "✓ iki yolda dört ölçütü de geçti → canlıya alma kullanıcıya sorulur (canliya-al)" : kis ? (kk.neden ? `≈ dört ölçütü geçti ama kapıdan geçmedi (${kk.neden}) → kapalı kalır; kullanıcıya sor` : "≈ toplamda geçiyor, test/net ölçütünde eksik → kapalı kalır; olasılıklara bakıp kullanıcıya sor") : "✗ tabanı geçmedi → kapalı kalır"}\n`);
  sonuc.push([ad, GZ ? "⊘" : gec ? "✓" : kis ? "≈" : "✗", satir]);
  const KAYIT = { ad: "sim: " + ad, kaynak: "tools/deney.mjs", tarih: new Date().toISOString().slice(0, 10), taban: TABAN, pencere: PEN, pencereAd: PAD, meta: R[0].meta ? { islemGunu: R[0].meta.islemGunu, mod: R[0].meta.mod, evren: R[0].meta.evren, sha: R[0].meta.sha, cache: R[0].meta.cache, hayattaKalma: R[0].meta.hayattaKalma } : undefined, deneme: DEN + 1, p, yon, bh: bhOk, iki, ...(DS ? { dsr: +DS.dsr.toFixed(4), denemeSay: DS.trials, seri: { g0: DS.g0, d: DS.d } } : {}), ...(kk.neden ? { kapi: kk.neden } : {}), ...(ho ? { kapali: ho } : {}), ...(E0 ? { isl: E0.gecersiz ? { degisen: 0, toplam: E0.toplam } : { degisen: E0.degisen, toplam: E0.toplam, top: E0.top, p: E0.p, yuzdelik: E0.yuzdelik, donem: E0.donem, kanit: islemKanit(E0) } } : {}), ...(GZ ? { gecersiz: true } : {}), ...(pick(R[2], id)?.daire ? { daire: pick(R[2], id).daire.pct, daireB: pick(R[0], "B")?.daire?.pct } : {}), sonuc: (GZ ? "⊘ " : gec ? "✓ " : kis ? "≈ " : "✗ ") + satir.filter(s => !/│ (işlem|⊘)/.test(s)).map(s => s.split("│").slice(0, 3).join("·").replace(/\s+/g, " ")).join(" | ") };
  if (!has("kaydetme")) L.kurallar.push(KAYIT); YENI.push(KAYIT);
}
if (!has("kaydetme")) writeFileSync(join(ROOT, "bot/kural-defteri.json"), JSON.stringify(L, null, 1));
if (arg("kayit")) writeFileSync(arg("kayit"), JSON.stringify({ kaynak: "tools/deney.mjs", kurallar: YENI }) + "\n");
console.log(`Ölçütler: iki yolda faiz hariç işlem kârı > B (ana ölçüt, #340), test %40 > B, max DD ≤ B + 1 puan, faiz engeli sonrası ₺/poz > B. Olasılık %90 altıysa fark gürültüden ayırt edilemez.`);
console.log(`Kural defteri: ${L.kurallar.length} kayıt${has("kaydetme") ? " (bu deney yazılmadı)" : " (bu deney eklendi)"}. Canlı ayara dokunulmadı.`);

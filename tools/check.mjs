// SÖZDİZİMİ + YAPI KONTROLÜ (her push'ta GitHub'da ve elle: node tools/check.mjs). Bağımlılık yok.
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, existsSync, statSync } from "node:fs";
import { botKaynak, BOT_MODULLER } from "../bot/kaynak.mjs";   // run.mjs bölündü (2026-12-13)
import { execFileSync } from "node:child_process"; import { createRequire } from "node:module"; const require_ = createRequire(import.meta.url);
import { join } from "node:path"; import { tmpdir } from "node:os";
const R = new URL("..", import.meta.url).pathname, T = mkdtempSync(join(tmpdir(), "chk-")); let fail = 0;
const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const syn = (f, label = f) => { try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); ok(true, label); } catch (e) { ok(false, label + "\n" + String(e.stderr).slice(0, 600)); } };
for (const f of readdirSync(R + "bot").filter(f => f.endsWith(".mjs"))) syn(R + "bot/" + f, "bot/" + f);
for (const f of ["tools/smoke.mjs", "tools/check.mjs", "tools/sw.test.mjs", "standalone/sw.js"]) syn(R + f, f);
for (const h of ["index.html", "bot.html"]) {
  const s = readFileSync(R + "standalone/" + h, "utf8"), B = [...s.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  B.forEach((b, i) => { const f = join(T, h + "." + i + ".js"); writeFileSync(f, b); syn(f, `standalone/${h} betik ${i + 1}/${B.length}`); });
}
for (const f of ["standalone/manifest.json", ...readdirSync(R + "bot").filter(f => f.endsWith(".json")).map(f => "bot/" + f)]) { try { JSON.parse(readFileSync(R + f, "utf8")); ok(true, f); } catch (e) { ok(false, f + ": " + e.message); } }
{ const sw = (readFileSync(R + "standalone/sw.js", "utf8").match(/CACHE\s*=\s*['"](feysbot-v\d+)['"]/) || [])[1], bi = (readFileSync(R + "standalone/index.html", "utf8").match(/window\.__BUILD='(feysbot-v\d+)'/) || [])[1];
  const sv = (readFileSync(R + "standalone/bot.html", "utf8").match(/var SITEV='(feysbot-v\d+)'/) || [])[1]; ok(sv === sw, `site sürüm damgası = sw.js (${sv} / ${sw}) — push sonrası site kendini yeniler`);
  ok(!!sw && sw === bi, `sw.js önbellek sürümü = uygulamanın __BUILD sürümü (${sw} / ${bi}) — farklıysa telefon eski görünümü açar`); }
// 🔒 KULLANICI KİLİTLERİ (2026-12-06): kullanıcının açıkça istediği ve "değiştirme" dediği kararlar — bozulursa commit edilemez
{ const A = readFileSync(R + "standalone/index.html", "utf8"), S = readFileSync(R + "standalone/bot.html", "utf8");
  ok(/\.has-bottom-nav\{padding-bottom:calc\([^)]*safe-area-inset-bottom\)\)!important\}/.test(A) && /className:"app-top"[\s\S]{0,220}paddingTop:"env\(safe-area-inset-top\)"/.test(A), "kilit: uygulamanın üstü/altı iPhone güvenli alanında görünür (başlık safe-area-top, içerik alt boşluğu menü + safe-area-bottom)");
  { const md5 = f => require_("crypto").createHash("md5").update(readFileSync(R + f)).digest("hex");
    ok(md5("standalone/fonts/mona-latin.woff2") === "344f39e54a04fc7d3bc8f7afba9b3b37" && md5("standalone/fonts/mona-latin-ext.woff2") === "42920ef1539a2f13c0c84b0d6e01f0ef"
      && /font:400 15px\/1\.45 'Mona Sans'/.test(A) && /font:15px\/1\.45 "Mona Sans"/.test(S) && !/fontWeight:(800|900)|font-weight:(800|900)/.test((A + S).replace("letterSpacing:-.2,marginTop:4,fontWeight:900}},l)", "").replace(/nav button(\.on)?\{[^}]*\}/g, "")),
      "kilit: yazı tipi ABD / The New Money ile birebir (Mona Sans Google değişken dosyası, gövde 15px/1.45 400, en çok 700 kalınlık; yalnız sekme başlıkları 900, ABD gibi)"); }
  ok(!/\u{1F916}|\\u\{1F916\}|\\uD83E\\uDD16/u.test(A + S), "kilit: 🤖 emojisi hiçbir yerde yok (kullanıcı istemiyor)");
  // 2026-12-06 kullanıcı kaldırttı / istedi — geri gelmesin
  ok(!/Borsa MCP ·|MCP · BIST\/Kripto|Borsa MCP taraması|React\.createElement\(KarsilastirPanel|React\.createElement\(VarCalc|alfabetik · günlük değişim|vade fark etmez|BIST 200\+ \\xB7|beklenen: gün ±|"ORB: "/.test(A) && !/Bot sürümü "\+|Site\/uygulama v9/.test(S), "kilit: kaldırılan öğeler geri gelmedi (MCP atıfları, karşılaştır, varant, ORB, beklenen hareket, sürüm satırı…)");
  ok(!/t===\"crypto\"|fetchCryptoKlines|_binanceDirect|crypto_tr|DAY TRADE/.test(A) && !existsSync(R + "standalone-crypto"), "kilit: kripto bu repodan çıktı (2026-12-06) · Hisse Tara GÜN İÇİ");
  ok(/Bu uygulamada yer alan bilgiler, yatırım tavsiyesi değildir\./.test(A) && /<title>EAGLE EYE: bistIQ<\/title>/.test(A) && /label:"BACKTEST"/.test(A) && /label:"FAVORİLER"|"FAVORİLER"\+/.test(A) && /Value\.Traded/.test(A), "kilit: alt bilgi metni · sekme başlığı · BACKTEST sekmesi · ana sayfa FAVORİLER · üst bant hacim ilk 200");
  ok(!/ — /.test(A.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "")), "kilit: uygulama metinlerinde ' — ' yok (':' ya da ',')"); }
{ const A = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8");   // 2026-12-06 (kullanıcı): liste satırına gerekçe/açıklama yazısı yok, puan yeter · önbellek her hissede baştan yazılmaz · vekil kaybedenleri iptal edilir
  ok(!/Kartla aynı karar|süzgeç: /.test(A), "kilit: Hisse Tara satırında gerekçe/süzgeç yazısı yok (puan yeter)");
  ok(!/function saveCache\(t\)\{try\{const a=JSON\.parse/.test(A) && /_scT=setTimeout\(_scF/.test(A), "kilit: saveCache tek gecikmeli yazım (her hissede ~4 MB yeniden yazılmaz)");
  ok(/finally\{C\.abort\(\)\}/.test(A), "kilit: fetchJSON ilk cevaptan sonra kalan vekil isteklerini iptal eder");
  // 📝 METİN DENETİMİ (ABD'den, 2026-12-06): uygulama + site metinlerinde gerekçe/açıklama satırı, "yükleniyor", tekrar eden başlık yok
  for (const [ad, M] of [["uygulama", A], ["site", readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8")]]) { const T = M.replace(/\/\*[\s\S]*?\*\//g, "");
    const yasak = [/Kartla aynı karar/, /süzgeç: /, /\d\d:\d\d'da (açılır|kapanır)/, /[Yy]ükleniyor/].filter(r => r.test(T)).map(String);
    const H = [...M.matchAll(/<h[23][^>]*>([^<]{2,60})<\/h[23]>/g)].map(m => m[1].trim()), dup = [...new Set(H.filter((x, i) => H.indexOf(x) !== i))];
    ok(!yasak.length && !dup.length, `kilit: ${ad} metin denetimi (açıklama/gerekçe satırı, yükleniyor, tekrar eden başlık yok)${yasak.length || dup.length ? " → " + [...yasak, ...dup].join(", ") : ""}`); }
  { const j = A.indexOf("p=Array.from(new Set([...ie,...o])),h="), i = A.lastIndexOf("o=[", j), L = JSON.parse(A.slice(i + 2, A.indexOf("]", i) + 1)), T = JSON.parse(readFileSync(new URL("../bot/tara-listesi.json", import.meta.url), "utf8")).list;
    ok(L.length > 100 && L.join() === T.join(), "kilit: Hisse Tara listesi uygulama = bot/tara-listesi.json (bot 15 dk dosyasına yazar)"); }
  ok(!/\d\d:\d\d'da (açılır|kapanır)/.test(A), "kilit: seans bandında açılış/kapanış saati yazısı yok (yanlış bilgi verdi)"); }
// 🔒 MOTOR EŞİTLİĞİ (2026-12-06): bot/engine.mjs gövdesi = uygulamadaki motor bloğu (calcEMA … getSignals) BİREBİR. Yalnız geliştirmede çalışır, siteye yük getirmez.
{ const A = readFileSync(R + "standalone/index.html", "utf8"), E = readFileSync(R + "bot/engine.mjs", "utf8"), m = "stopPct:+Ce.toFixed(4)}}", s0 = A.indexOf("const calcEMA=(t,a)=>"), s1 = A.indexOf(m, s0);
  const body = E.split("\n").filter(l => l.trim() && !l.startsWith("//") && !l.startsWith("export")).join("\n"), app = s0 >= 0 && s1 > s0 ? A.slice(s0, s1 + m.length) : "";
  let k = 0; while (k < body.length && body[k] === app[k]) k++;
  ok(!!app && body === app, "kilit: motor eşitliği (bot/engine.mjs = uygulama motoru)" + (body === app ? "" : ` · ilk fark ${k}. karakter: bot «${body.slice(k, k + 40)}» / uygulama «${app.slice(k, k + 40)}» → ikisini aynı değiştir`)); }
// 🔒 TATİL TAKVİMİ (2026-12-06): uygulamadaki _TATIL = bot/tatil.json (seans kapısı + VİOP vade günü aynı takvimden)
{ const A = readFileSync(R + "standalone/index.html", "utf8"), J = JSON.parse(readFileSync(R + "bot/tatil.json", "utf8")), m = A.match(/const _TATIL=\{k:(\[[^\]]*\]),y:(\{[^}]*\})\}/);
  ok((() => { try { const m = A.match(/const _SPLITX=(\{.*?\});/), b = JSON.parse(readFileSync(R + "bot/bolunme.json", "utf8")); delete b._not; return !!m && JSON.stringify(JSON.parse(m[1])) === JSON.stringify(b); } catch { return false; } })(), "kilit: elle bölünme tablosu uygulama = bot (bot/bolunme.json, CCOLA 2006)");
  ok(A.includes("await _sfx(t,a,c,[...Object.values(n.events?.splits||{})") && A.includes("Math.abs(lr)>Math.log(1.25)") && readFileSync(R + "bot/data.mjs", "utf8").includes("Math.abs(lr) > Math.log(1.25)") && A.includes("&includePrePost=false&events=split`") && readFileSync(R + "bot/data.mjs", "utf8").includes("applySplits(rows, ev, interval === '1d' ? rows : await _ySplitDaily(ys, ev, timeout))"), "kilit: bölünme düzeltmesi (Yahoo events.splits; bot veri katmanı + uygulama Yahoo yedeği; CCOLA 2024 11:1)");
  { const Y = readFileSync(R + ".github/workflows/backtest.yml", "utf8"); ok(Y.includes("actions/cache/restore@v4") && Y.includes("actions/cache/save@v4") && Y.includes("--cache=.simcache/sim.json") && !/trade\.yml/.test(Y), "kilit: backtest CI önbelleği (yalnız haftalık backtest, son kapanmış seans anahtarı)"); }
  { const I = readFileSync(R + "tools/istek.mjs", "utf8"), G = readFileSync(R + ".gitignore", "utf8"), S = readFileSync(R + ".claude/hooks/start.mjs", "utf8"), D = readFileSync(R + ".claude/istek/defter.jsonl", "utf8");
    ok(I.includes('cmd === "paket"') && G.includes("paket.local.md"), "kilit: dış denetim paketi (söz + kabul + değişiklik + kanıt, yerel dosya)");
    ok(I.includes('durum: "dogrulanmamis", eski: true') && /"eski":true/.test(D), "kilit: zincir öncesi maddeler doğrulanmamış (puana girmez)");
    ok(I.includes("sozSakla(m.ts, m.tam)") && G.includes("soz.local.jsonl") && !D.includes('"tam"'), "kilit: söz yerel dosyada (tam metin repoya girmez)");
    ok(I.includes("BAĞLANMAMIŞ MESAJ") && S.includes("🔴"), "kilit: bağlanmamış mesaj commit engeli + açılışta kırmızı");
    /* İKİ REPO AYNI ARAÇ (kullanıcı 2026-12-08): ABD ortak araca geçtiyse (tools/istek-lib.mjs var) iki dosya birebir aynı olmalı; geçmediyse uyarı. CI'da ABD klasörü yok → atlanır */
    const AB = R + "../abd-bot/tools/"; let ab = "ABD klasörü yok (CI) → atlandı";
    if (existsSync(AB + "istek-lib.mjs")) { const ayni = ["istek.mjs", "istek-lib.mjs"].every(f => readFileSync(AB + f, "utf8") === readFileSync(R + "tools/" + f, "utf8")); ok(ayni, "kilit: istek aracı iki repoda aynı (BIST = ABD tools/istek.mjs + istek-lib.mjs)" + (ayni ? "" : " → FARKLI: güncel olanı iki repoya kopyala")); ab = null; }
    else if (existsSync(R + "../abd-bot/tools/istek.mjs")) ab = "⚠ ABD henüz ortak araçta değil (eski tools/istek.mjs) → ABD oturumunda kopyalanmalı";
    if (ab) ok(true, "kilit: istek aracı iki repoda aynı · " + ab); }
  ok(readFileSync(R + "PROJECT.md", "utf8").startsWith("# EAGLE EYE bistIQ — güncel durum"), "kilit: PROJECT.md güncel başlık (eski v6.3 kısmı TARİHÇE)");
  { const AG = (() => { try { return readFileSync(R + "AGENTS.md", "utf8"); } catch { return ""; } })(); ok(["Önce açıkla, sonra sor", "Yavaşlatma yok", "Gist'e yalnız bot yazar", "#N tamam", "Hassas bölgeler", "parity.test.mjs"].every(k => AG.includes(k)), "kilit: AGENTS.md (Codex/Gemini aynı değişmezleri okur)"); }
  { const Y = readFileSync(R + "tools/yayinla.sh", "utf8"), H = readFileSync(R + ".claude/settings.json", "utf8"); ok(Y.includes('node tools/istek.mjs kontrol "$ISTEK"') && Y.includes("İstek: ") && H.includes("tools/istek.mjs tur"), "kilit: istek zinciri (ISTEK'siz commit yok · Stop kancası)"); }
  ok(readFileSync(R + ".claude/settings.json", "utf8").includes(".claude/hooks/kanit-tamam.mjs"), "kilit: kanit-tamam Stop kancası kayıtlı (#307)");
  { const B = botKaynak(), W = readFileSync(R + "standalone/bot.html", "utf8"); ok(B.includes("ayi: (await x30Ayi()) || undefined") && W.includes('k.ayi&&(k.al||[]).length?"XU030 düşüş rejiminde · "'), "kilit: eşlenik — kısa vade 'XU030 düşüş rejiminde' Telegram = site (yalnız rejimde ve AL varken)"); }
  for (const m of BOT_MODULLER) ok(statSync(R + `bot/${m}.mjs`).size <= (m === "run" ? 80000 : 80000), `kilit: bot/${m}.mjs ≤ ${m === "run" ? 80000 / 1000 : 80} KB (2026-12-13 run.mjs katmanlı modüllere bölündü; büyüyen konu yeni bot/*.mjs modülüne, run.mjs yalnız giriş + mod dalları)`);
  ok(readFileSync(R + "ONERILER.md", "utf8").includes("## ABD'den alınabilecekler"), "kilit: ABD'den alınabilecekler denetimi ONERILER.md'de");
  { const B = botKaynak(); ok(B.includes('"scoreEr", ...Object.keys(LIVE_FLAGS)])].filter(k => cfg[k])'), "kilit: canlı bayraklar pozisyon etiketinde (geri alma karnesi her bayrağı sayar)"); }
  { const S = readFileSync(R + "bot/src-backtest.mjs", "utf8"), P = readFileSync(R + "bot/portfolio-sim.mjs", "utf8"); ok(S.includes("&& plaseboGecti(pl),") && /plaseboGecti = pl => pl != null && pl >= PLASEBO_ESIK/.test(readFileSync(R + "bot/kapi.mjs", "utf8")) && /PLASEBO_ESIK = 95/.test(readFileSync(R + "bot/kapi.mjs", "utf8")) && !S.includes("pl == null ||"), "kilit: plasebo ölçülemezse RED (src-backtest, Codex 2026-12-08)"); ok(!/Math\.random/.test(P), "kilit: simülatör ölçümleri tohumlu (Math.random yok)"); ok(P.includes("!(x.gec && !cfg.gecAl)") && P.includes("leakRap()") && /stdout son 40 satır/.test(readFileSync(R + "tools/deney.mjs", "utf8")), "kilit: sim eldeki hisseye NÖTR fiyatı gecAl süzgecine rağmen ekler + sızan URL raporu + deney.mjs stdout kuyruğu (GEC0, 2026-12-13 #285)"); }
  { const B = botKaynak(); ok(B.includes("!prevAL.has(s.sym)") && /\(ayi \? "XU030 düşüş rejiminde\\n" : ""\)/.test(B) && !/🐻 XU030/.test(B.replace(/\/\*[^]*?\*\//g, "")) && B.includes("ayi && kv.length ? \"\\nXU030 düşüş rejiminde\"") && B.includes("(o.sv === 1 || !BOLX[s])") && !B.includes("\"h_CCOLA\"") && /c\.at\(-1\) < c\.slice\(-200\)/.test(B), "kilit: Yeni AL yalnız önceki gün AL olmayan hisse · \"XU030 düşüş rejiminde\" satırı yalnız XU030 < MA200 iken (kullanıcı 2026-12-08)"); }
  ok(/getUTCHours\(\) \* 60 \+ t\.getUTCMinutes\(\) < 630/.test(botKaynak()), "kilit: ORB açılış aralığı 10:30 öncesi (Yahoo saatlik mum 09:30/10:30 etiketli; saat < 11 ilk iki mumu alıyordu)");
  ok(A.includes("letterSpacing:-.2,marginTop:4,fontWeight:900}},l)") && /nav button\{[^}]*font-weight:900;text-transform:uppercase/.test(readFileSync(R + "standalone/bot.html", "utf8")), "kilit: sekme başlıkları kalın (ABD gibi 900, büyük harf, -0.2px) · uygulama alt menü + site");
  ok(!/new ResizeObserver\(\(\)=>[a-zA-Z_$]+\.applyOptions\(\{width:[a-zA-Z_$]+\.current\./.test(A), "kilit: grafik boyut gözlemcisi silinmiş öğeyi okumaz (2026-12-07: kartlar açılmıyordu)");
  ok(!!m && JSON.stringify(JSON.parse(m[1])) === JSON.stringify(J.kapali) && JSON.stringify(JSON.parse(m[2])) === JSON.stringify(J.yarim), "kilit: tatil takvimi uygulama = bot (bot/tatil.json)"); }
{ const { denetle } = await import(new URL("./metin-denetim.mjs", import.meta.url)); const H = denetle(); ok(!H.length, "📝 metin denetimi: Telegram/site/uygulama ölçüm rakamları bot/olcum-metin.json ile aynı" + (H.length ? "\n     " + H.slice(0, 6).join("\n     ") : "")); }   /* 2026-12-10 ABD check.mjs 📝 */
console.log(fail ? `\n❌ ${fail} BAŞARISIZ` : "\n✅ SÖZDİZİMİ KONTROLÜ GEÇTİ"); process.exit(fail ? 1 : 0);

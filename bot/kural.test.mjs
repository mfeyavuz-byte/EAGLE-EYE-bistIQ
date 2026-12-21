// 🚦 Canlı kural kapısı testi (2026-12-13) · ağsız
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
import { TERS, kanitOf, kapiDosya, kapiMetni, ONAYLI, canliFlags, bayrakDurumlar, kuralBildir, bayrakKomut, kuralListe } from "./kural.mjs";
let f = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) f++; };
console.log("Canlı kural kapısı:");
const B = JSON.parse(readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8")).acik;
ok(kanitOf("✓ normal …") === "dustu" && kanitOf("✗ …") === "tutuyor" && kanitOf("≈ …") === "belirsiz" && kanitOf(null) === "olculemedi", "kapı: kapalı hâli ✓ → kanıt düştü · ✗ → tutuyor · ≈ belirsiz · sonuç yok → ölçülemedi");
ok(B.some(b => TERS[b.sen]) && Object.values(TERS).every(t => readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8").includes(`["${t}",`)), "her canlı bayrağın kapalı hâli simülatör senaryosu (motor değişikliği S1 hariç)");
{ const K = kapiDosya([{ sen: "RR3", bayrak: "minRR" }, { sen: "KP", bayrak: "entryClose" }, { sen: "S1", bayrak: "pivotDiv" }, { sen: "SOG0", bayrak: "coolOff" }],
    [{ ad: "sim: RR0", sonuc: "✗ normal · getiri", pencere: "2025→2026" }, { ad: "sim: KP0", sonuc: "✓ iki yolda" }], { d: "2026-12-13", sha: "abc1234", run: "5" });
  ok(K.kurallar.RR3.kanit === "tutuyor" && K.kurallar.KP.kanit === "dustu" && K.kurallar.S1.kanit === "olculmuyor" && K.kurallar.SOG0.kanit === "olculemedi" && K.sha === "abc1234" && K.pencere === "2025→2026", "kapı dosyası: her canlı bayrak, kanıt, commit, pencere");
  ok(/^SONUÇ/.test(kapiMetni(K)) && kapiMetni(K).includes("⛔ kanıt düştü · KP"), "kapı raporu SONUÇ bölümüyle (site/indeks önizlemesi)"); }
const W = readFileSync(new URL("../.github/workflows/kapi-research.yml", import.meta.url), "utf8"), T = readFileSync(new URL("../tools/kapi-olc.mjs", import.meta.url), "utf8");
ok(/cron: "0 9 \* \* 0"/.test(W) && /workflow_dispatch/.test(W) && /olc-kos\.mjs/.test(W) && /kapi-olc\.mjs/.test(W) && !/api\.telegram|TG_TOKEN|TG_CHAT/.test(W) && !/cache\/save/.test(W), "iş akışı: haftalık + elle, kimlikli tam metin rapor, Telegram yok, backtest önbelleğine yazmaz");
ok(/process\.exit\(1\)/.test(T) && /eagle_kapi|KAPI\.FILE/.test(T) && !/bayraklar\.json", JSON|writeFileSync\(ROOT \+ "bot\/bayraklar/.test(T), "kapı aracı: hata/eksikte çıkış 1, sonuç gist'e, canlı bayrak dosyasına yazmaz");
// madde 4: canlıya alma kapıya + onaya bağlı
{ const now = new Date("2026-12-20T10:00:00Z"), BB = { acik: [{ sen: "RR3", bayrak: "minRR", deger: 3 }, { sen: "KP", bayrak: "entryClose" }, { sen: "S1", bayrak: "pivotDiv" }, { sen: "YENI", bayrak: "yeniX" }] };
  const kapi = { d: "2026-12-13", sha: "c0ffee1", kurallar: { RR3: { kanit: "tutuyor" }, KP: { kanit: "dustu", sonuc: "✓ iki yolda" } } };
  ok(B.every(b => b.sen in ONAYLI) && Object.keys(canliFlags({ acik: B })).length >= B.filter(b => b.sen in ONAYLI).length, "kullanıcının onayladığı mevcut canlı bayraklar ONAYLI listesinde, kapı sonucu yokken canlı kalır");
  ok(JSON.stringify(canliFlags(BB, kapi, {}, now)) === '{"minRR":3,"pivotDiv":true}', "kanıtı düşen (KP) canlıdan kendiliğinden çıkar · listede olmayan yeni bayrak onaysız canlıya girmez");
  ok("entryClose" in canliFlags(BB, { ...kapi, d: "2026-11-01" }, {}, now) && "entryClose" in canliFlags(BB, Symbol("okunamadı"), {}, now), "kapı sonucu eski (21 gün) ya da okunamadıysa onaylı kural düşmez");
  ok("yeniX" in canliFlags(BB, kapi, { bayrakOn: ["YENI"] }, now) && !("minRR" in canliFlags(BB, kapi, { bayrakOff: ["RR3"] }, now)), "/kural SEN ac → yeni bayrak canlı · /kural SEN kapat → onaylı da düşer");
  const st = {}, m1 = kuralBildir(st, BB, kapi, now), m2 = kuralBildir(st, BB, kapi, now), m3 = kuralBildir(st, BB, { ...kapi, kurallar: { KP: { kanit: "tutuyor" } } }, now);
  ok(m1.length === 2 && /CANLI KURAL DÜŞTÜ: KP/.test(m1.join()) && /YENI/.test(m1.join()) && !m2.length && m3.length === 1 && /KP yeniden canlı/.test(m3[0]), "bildirim: düştü / onay bekliyor / geri döndü yalnız durum değişince, bir kez");
  const s2 = {}; ok(/kapatıldı/.test(bayrakKomut(s2, BB, "kp", "kapat")) && s2.bayrakOff.includes("KP") && /onaylandı/.test(bayrakKomut(s2, BB, "KP", "ac")) && !s2.bayrakOff.length && bayrakKomut(s2, BB, "XYZ", "ac") === null, "/kural SEN ac|kapat yalnız bayrak kodlarında (etiket kodları etiket karnesine kalır)");
  ok(/↩️ KP/.test(kuralListe({}, BB, kapi, now)) && /🔔 YENI/.test(kuralListe({}, BB, kapi, now)), "/kural listesi: canlı · onay bekliyor · kanıt düştü"); }
{ const S = B.find(b => b.sen === "SEK");
  ok(!S || (S.karar?.kapat && S.karar?.kanitli && /kanıt zayıf/.test(S.kanit || "") && TERS.SEK === "SEK0" && /kanıt zayıf/.test(kuralListe({}, { acik: [S] }, null))), "SEK: onaylı + ℹ kanıt zayıf, kapatma ölçütü bayrak kaydında önceden yazılı, kapıda SEK0 ile ölçülür"); }
{ const R = botKaynak();
  ok(/let LIVE_FLAGS = canliFlags\(BAYR\)/.test(R) && /LIVE_FLAGS = canliFlags\(BAYR, _kapi, await gistGet\(PAPER_FILE, null\)\)/.test(R) && /kuralBildir\(st, BAYR, _kapi\)/.test(R) && /bayrakKomut\(st, BAYR, kod, ne\)/.test(R) && /filter\(b => b\.bayrak in LIVE_FLAGS\)/.test(R), "run.mjs: canlı cfg kapı + onaydan, açılış bildirimi yalnız canlı bayrağa, /kural bayrak dalı"); }
{ const BB = { acik: [{ sen: "RR3", bayrak: "minRR", deger: 3 }, { sen: "KP", bayrak: "entryClose" }, { sen: "SKER", bayrak: "scoreEr" }] }, now = new Date("2026-12-14T09:00:00Z");
  const K = kapiDosya(BB.acik, [{ ad: "sim: RR0", sonuc: "✗ x" }, { ad: "sim: KP0", sonuc: "≈ x" }, { ad: "sim: SKER0", sonuc: "⊘ x" }], { d: "2026-12-13" }), D = bayrakDurumlar(BB, K, null, now), z = s => D.find(x => x.sen === s);
  ok(!z("RR3").zayif && z("KP").zayif && z("SKER").zayif && D.every(x => x.durum === "canli") && !bayrakDurumlar(BB, null, null, now).find(x => x.sen === "KP").zayif && /ℹ kanıt zayıf/.test(kuralListe({}, BB, K, now)),
    "A3: kapıyı geçemeyen canlı bayrak KAPANMAZ, ℹ kanıt zayıf etiketi alır (≈ / ⊘); kanıtı tutan etiketsiz; kapı yokken yalnız sabit not"); }
{ ok(Object.values(TERS).every(t => ["RR0", "SKER0", "KP0", "SOG1", "GEC0", "SEK0", "GARCH0", "ONAY0", "SAVVAR", "FREN2", "BE2P", "VKISA0", "VTEM0"].includes(t)) && /--kayit=out\/\$ID\.json/.test(readFileSync(new URL("../.github/workflows/deney.yml", import.meta.url), "utf8")),
    "A3: canlı bayrakların kapalı hâlleri bulutta yeni kapıdan geçer (ilk koşu 76d759b, deney-baslat), kayıt bot/deney-ci'ye (coklu-kapi okur)"); }
console.log(f ? `\n✗ ${f} hata` : "\n✓ canlı kural kapısı testleri geçti"); process.exit(f ? 1 : 0);

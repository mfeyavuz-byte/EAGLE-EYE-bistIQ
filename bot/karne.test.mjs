// FİKİR KARNESİ + EŞİK AYARI + MAKRO TAKVİM TESTİ — ağsız (gist ve Yahoo taklit). Çalıştır: node bot/karne.test.mjs
process.env.GH_GIST_TOKEN = "g"; process.env.GIST_ID = "id"; delete process.env.TG_TOKEN;
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
const files = {}, bars = {};   // gist dosyaları · sembol → [{d, o, h, l, c}]
const ts = d => Date.parse(d + "T07:00:00Z") / 1e3;
globalThis.fetch = async (url, opt = {}) => {
  const u = String(url);
  if (u.includes("api.github.com/gists")) {
    if ((opt.method || "GET") === "GET") return J({ files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, { content: v }])) });
    for (const [k, v] of Object.entries(JSON.parse(opt.body).files)) files[k] = v.content; return J({});
  }
  const m = u.match(/chart\/(\w+)\.IS/); if (m) { const b = bars[m[1]] || []; return J({ chart: { result: [{ meta: {}, timestamp: b.map(x => ts(x.d)), indicators: { quote: [{ open: b.map(x => x.o), high: b.map(x => x.h), low: b.map(x => x.l), close: b.map(x => x.c), volume: b.map(() => 1e6) }] } }] } }); }
  throw new Error("beklenmeyen istek " + u);
};
const { ideasAdd, ideasEval, ideasLoad, karneText, tuneMinConf, macroToday } = await import("./run.mjs");
const B = (d, o, h, l, c) => ({ d, o, h, l, c });

console.log("Fikir kaydı ve sonuçlandırma:");
bars.HDF = [B("2026-11-02", 10, 10, 10, 10), B("2026-11-03", 10, 10.5, 9.8, 10.2), B("2026-11-04", 10.2, 12.5, 10.1, 12)];   // 2. gün hedef
bars.STP = [B("2026-11-02", 10, 10, 10, 10), B("2026-11-03", 10, 10.2, 8.9, 9)];                                         // 1. gün stop
bars.IKI = [B("2026-11-02", 10, 10, 10, 10), B("2026-11-03", 10, 12.5, 8.9, 11)];                                         // aynı mumda ikisi → STOP
bars.SUR = [B("2026-11-02", 10, 10, 10, 10), B("2026-11-03", 10, 10.4, 9.7, 10.3), B("2026-11-04", 10.3, 10.6, 9.9, 10.5), B("2026-11-05", 10.5, 10.6, 10.1, 10.4)];   // 3 gün ufuk → SÜRE
bars.ACK = [B("2026-11-02", 10, 10, 10, 10), B("2026-11-03", 10, 10.3, 9.7, 10.1)];                                       // ufuk dolmadı → açık
const I = (sym, h = 10, k = "AL") => ({ k, sym, d: "2026-11-02", e: 10, s: 9, t: 12, h, conf: 80 });
await ideasAdd([I("HDF"), I("STP"), I("IKI"), I("SUR", 3, "DONUS"), I("ACK")]);
await ideasAdd([I("HDF")]);   // aynı fikir ikinci kez
let b = await ideasLoad(); ok(b.open.length === 5, "5 fikir kaydedildi, aynı fikir tekrar eklenmedi");
await ideasAdd([{ ...I("ACK"), d: "2026-11-03" }]); b = await ideasLoad(); ok(b.open.length === 5, "açık fikir ertesi gün yeniden yazılmadı (aynı düşüş iki stop sayılmaz)");
await ideasAdd([{ k: "AL", sym: "BOZ", d: "2026-11-02", e: 10, s: 11, t: 12, h: 10 }]); b = await ideasLoad(); ok(b.open.length === 5, "bozuk seviyeli fikir (stop girişin üstünde) reddedildi");
b = await ideasEval();
const r = s => b.closed.find(x => x.sym === s);
ok(r("HDF")?.r === "HEDEF" && r("HDF").R === 2, "hedef → HEDEF, +2R");
ok(r("STP")?.r === "STOP" && r("STP").R === -1, "stop → STOP, −1R");
ok(r("IKI")?.r === "STOP", "aynı mumda stop ve hedef → STOP (temkinli)");
ok(r("SUR")?.r === "SÜRE" && r("SUR").R === 0.4, "ufuk doldu → SÜRE, kapanıştan R (" + r("SUR")?.R + ")");
ok(b.open.length === 1 && b.open[0].sym === "ACK", "ufku dolmayan açık kaldı");
const kt = karneText({ closed: b.closed.map(x => ({ ...x, cd: new Date().toISOString().slice(0, 10) })), open: b.open }, 30);
ok(kt.includes("🔔 Yeni AL: 3 fikir · hedef 1 · stop 2") && kt.includes("🔄 Dönüş günü: 1 fikir"), "karne metni: " + kt.split("\n")[1]);

console.log("Eşik ayarı (yalnız sıkılaşır):");
const today = new Date().toISOString().slice(0, 10), mk = (n, conf, R) => Array.from({ length: n }, () => ({ k: "AL", conf, R, cd: today }));
ok(tuneMinConf({ closed: mk(25, 70, 0.3) }, 65) === 65, "mevcut eşikte ort. R > 0 → değişmez");
ok(tuneMinConf({ closed: [...mk(30, 70, -0.5), ...mk(22, 80, 0.4)] }, 65) === 75, "65'te kayıp, ≥75'te 22 fikir kârlı → 75");
ok(tuneMinConf({ closed: [...mk(30, 70, -0.5), ...mk(10, 80, 0.4)] }, 65) === 65, "daha yüksek eşikte <20 fikir → değişmez");
ok(tuneMinConf({ closed: mk(10, 70, -0.5) }, 65) === 65, "<20 fikir → değişmez");

console.log("Makro takvim:");
ok(macroToday("2026-12-03").includes("TÜİK enflasyon verisi 10:00"), "3 Aralık 2026 (Perşembe) → TÜİK");
ok(macroToday("2026-12-10").includes("TCMB faiz kararı 14:00"), "10 Aralık 2026 → TCMB PPK");
ok(macroToday("2027-01-04").includes("TÜİK enflasyon verisi 10:00") && !macroToday("2027-01-03").length, "3 Ocak 2027 Pazar → TÜİK 4 Ocak Pazartesi'ye kayar");
ok(macroToday("2026-12-04").length === 0, "sıradan gün → boş");
console.log("200 haftalık ortalama (wma200Status, güven bandı −%1):");
{
  const { wma200Status } = await import("./run.mjs"), W = tail => [...Array(215).fill(100), ...tail].map(c => ({ close: c, low: c }));
  ok(wma200Status(W([102, 98])).k === "SAT" && wma200Status(W([102, 98, 97])).t.includes("TEYİTLİ AŞAĞI"), "−%1 bandının altına kapanış → SAT · 2. hafta da altında → TEYİTLİ SAT");
  ok(wma200Status(W([102, 99.6])).k === "IZLE", "HMA'nın −%1 içine kapanış → IZLE (SAT değil)");
  ok(wma200Status(W([98, 101])).k === "KIRILIM" && wma200Status(W([98, 108])).t.includes("KOVALAMA"), "ilk yukarı kırılım → KIRILIM (takibe al; ≥%5 üstündeyse KOVALAMA)");
  ok(wma200Status(W([98, 101, 99.5])).k === "AL" && wma200Status(W([98, 101, 102])).k === "AL", "2. hafta bandın üstünde (−%1 tolerans) → AL teyit");
  ok(wma200Status(W([98, 106, 107, 102.5])).t.includes("GERİ ÇEKİLME") && !wma200Status(W([98, 106, 98.5, 102.5]))?.t.includes("GERİ ÇEKİLME"), "kırılım sonrası %3 içine geri çekilme → AL · arada bandın altına indiyse → yok");
  ok(wma200Status(W([101, 101.5])).k === "YAKIN" && wma200Status(W([120, 121])) === null && wma200Status(W([]).slice(0, 150)) === null, "yakın → YAKIN · uzak → yok · kısa seri → yok");
}
console.log("Formasyonlar (paCore: Elliott ABC / 3. dalga / uyarılar):");
{
  const { paCore, zigzag } = await import("./run.mjs"), B = (c, h = c * 1.005, l = c * 0.995) => ({ close: c, high: h, low: l, volume: 1e6 });
  const z = zigzag([100, 104, 108, 112, 100, 95, 101, 106].map(c => B(c, c, c)), 0.06);
  ok(z.length === 3 && z[0].t === "L" && z[0].p === 100 && z[0].at === 2 && z[1].t === "H" && z[1].p === 112 && z[1].at === 4 && z[2].t === "L" && z[2].p === 95 && z[2].at === 6, "zigzag: yön ilk %6 harekette belirlenir (dip 100, 2. gün) · tepe 112 (4. gün onay) · dip 95 (101 ≥ 95×1.06 → 6. gün onay) — gelecek sızmıyor");
  // yükselen trend + zigzag ABC (%10): H 151 → A 120 → B 138 (A'nın %58'i geri alındı) → C 115 (< A) → B tepesi (138) kırıldı
  const seg = (pts, st) => { const p = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.round(Math.abs(b - a) / st)); for (let q = 0; q < n; q++) p.push(+(a + (b - a) * q / n).toFixed(2)); } p.push(pts.at(-1)); return p; };
  const up = [70, 66, 62, ...Array.from({ length: 140 }, (_, i) => 60 + i * 0.65)], abc = seg([151, 120, 138, 115, 139.5], 5);
  const p = paCore([...up, ...abc].map(c => B(c, c, c)));
  const x = p.al.find(r => r.k === "ABC");
  ok(x && x.stop < 139.5 && x.tgt > 139.5 && x.stop >= 139.5 * 0.92, "yükselen trendde zigzag ABC bitti → AL · stop C dibi altında (en çok −%8) · hedef girişin üstünde (" + (x && `stop ${x.stop} hedef ${x.tgt}`) + ")");
  const bad = paCore([...up, ...seg([151, 120, 149, 115, 150], 5)].map(c => B(c, c, c)));
  ok(!bad.al.some(r => r.k === "ABC"), "B, A'nın %78.6'sından fazlasını geri aldıysa (yassı) → zigzag ABC YOK");
  const dn = paCore([...up, ...abc].map(c => B(c, c, c)).map((b, i) => i > 142 ? b : { ...b, close: 200 - i * 0.5, high: 200 - i * 0.5, low: 200 - i * 0.5 }));
  ok(!dn.al.some(r => r.k === "ABC"), "aynı ABC düşen trendde → AL YOK");
  ok(paCore(up.slice(0, 100).map(c => B(c))).al.length === 0, "kısa seri (<130 gün) → boş");
  // 5 dalga itki (%10): 60→80→70→110→95→120 sonra düşüş: 4. dalga dibi onayında 5. DALGA AL, 95 aşağı kırılınca İTKİ BİTTİ SAT
  const pts = [70, 60, 80, 70, 110, 95, 120, 90], path = Array(80).fill(70); for (let i = 1; i < pts.length; i++) { const a0 = pts[i - 1], a1 = pts[i], n = Math.abs(a1 - a0); for (let k = 0; k < n; k++) path.push(a0 + (a1 - a0) * k / n); } path.push(90);
  const bars = path.map(c => B(c, c, c)), hits = { W5: [], IMP: [] };
  for (let i = 130; i < bars.length; i++) { const r = paCore(bars.slice(0, i + 1)); if (r.al.some(x => x.k === "W5")) hits.W5.push(path[i]); if (r.sat.some(x => x.k === "IMP")) hits.IMP.push(path[i]); }
  ok(hits.W5.length === 1 && hits.W5[0] > 95 && hits.W5[0] < 110, "itki kuralları sağlanınca 4. dalga dibi onay gününde 5. DALGA AL (fiyat " + hits.W5[0] + ")");
  ok(hits.IMP.length === 1 && hits.IMP[0] < 95, "5. dalga bitip 4. dalga dibi (95) kırılınca İTKİ BİTTİ → SAT, tek sefer (fiyat " + hits.IMP[0] + ")");
}
console.log("Otomatik susturma + en iyiler listesi:");
{
  const { muteCalc, setMuted, vadePicks, kvList, trendFlags } = await import("./run.mjs"), td = new Date().toISOString().slice(0, 10);
  const I = (k, why, R, n, src) => Array.from({ length: n }, () => ({ k, why, src, R, cd: td }));
  const m = muteCalc({ closed: [...I("KV", "güçlü kapanış", -0.2, 25), ...I("KV", "dönüş günü", 0.4, 25), ...I("EW", "x", -0.5, 10, "W3"), ...I("AL", "", -1, 40), ...I("MA20", "", -0.1, 20)] });
  ok(m["KV:güçlü kapanış"] && !m["KV:dönüş günü"] && !m["EW:W3"] && !m.AL && m.MA20, "≥20 sonuç + ort. R ≤ 0 → susturulur · kârlı / <20 sonuç / tarama AL'ı susturulmaz (" + Object.keys(m).join(", ") + ")");
  const R = (sym, extra = {}) => ({ sym, c: 10, dr: 1, pos: 0.9, vr: 2, atr: 0.5, rec: 3, ...extra });
  const k = { rev: true, xDay: 1, top: [R("AAA")], strong: [], pull3: [R("PPP")], rsi2: [], weakSet: new Set(["DDD"]), weak: [{ sym: "DDD", c: 5, dr: -6 }], ma20: [],
    ew: [{ sym: "BBB", k: "W5", c: 10, stop: 9.5, tgt: 11 }], ews: [{ sym: "CCC", k: "IMP", c: 10, lv: 9.8 }], paw: [],
    trend: [{ sym: "BBB", c: 10, atr: 0.5, s52: true }, { sym: "TTT", c: 20, atr: 1, tt: true }, { sym: "CCC", c: 10, atr: 0.5, s52: true }], mom: { top: [], bot: [] } };
  setMuted({}); let V = vadePicks(k, [], { gz: [] });
  ok(V["10g"].al[0].sym === "BBB" && V["10g"].al[0].conf.includes("52 hafta zirvesi kırılımı") && V["10g"].al[0].stop === 9.5, "2 hafta: en güçlü (5. dalga +%2.68) ilk · 52h zirve teyit · Elliott'un kendi seviyesi korunur");
  ok(!V["3g"].al.some(x => x.sym === "PPP") && V["5g"].al.some(x => x.sym === "PPP"), "trendde 3g düşüş 3 günde ✓ değil → 2–3 gün listesinde YOK, haftalıkta VAR");
  const tt = V["60g"].al.find(x => x.sym === "TTT"); ok(tt && tt.stop === 17 && tt.tgt === 27.5, "3 aylık seviye: stop 3×ATR (≤%15), hedef 2.5R (" + (tt && `${tt.stop}/${tt.tgt}`) + ")");
  ok(V["20g"].clash.includes("CCC") && !V["20g"].al.some(x => x.sym === "CCC") && V["3g"].al.some(x => x.sym === "CCC"), "aylıkta 52h AL + itki bitti SAT çakışır → alınmaz · 3 günde itki bitti ✓ değil → AL kalır");
  ok(V["3g"].sat[0].sym === "DDD" && !V["60g"].al.some(x => x.sym === "AAA"), "sert düşüş her vadede SAT · endeks dönüş günü (5 yılda ✓ değil) vade listelerinde yok");
  setMuted({ muted: { S52: { n: 20, r: -0.1 } } }); V = vadePicks(k, [], { gz: [] });
  ok(!Object.values(V).some(v => v.al.some(x => x.key === "S52")), "susturulan kaynak (S52) hiçbir vadede yok");
  setMuted({ muted: { "KV:dönüş günü": { n: 20, r: -0.1 } } });
  ok(kvList(k).every(r => r.why !== "dönüş günü") && kvList(k, true).some(r => r.why === "dönüş günü"), "susturulan KV kaynağı listede yok ama karne kaydı için (all) gölgede üretiliyor");
  // trendFlags: 52 hafta zirvesi (bugün tepe 250 günün tepesini aştı) + trend şablonu
  const B2 = c => ({ close: c, high: c * 1.01, low: c * 0.99 }), ser = Array.from({ length: 300 }, (_, i) => B2(50 + i * 0.2));
  const f0 = trendFlags(ser), f1 = trendFlags([...ser, ...Array(10).fill(B2(105)), B2(112)]);
  ok(!f0.s52 && f0.tt && f1.s52 && f1.tt && !f1.gold, "yükselen seri: dün de zirvedeyse kırılım sayılmaz (yalnız ilk gün) · 10 gün dinlenip zirveyi aşınca 52h kırılımı · trend şablonu");
  const f2 = trendFlags([...ser, B2(80)]); ok(!f2.s52 && !f2.tt, "sert düşüş günü → zirve kırılımı yok, şablon bozuldu");
  setMuted({});
}
console.log("Canlı karne paneli + işlem maliyeti:");
{
  const { karneStats, costPct } = await import("./run.mjs"), d0 = new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10), d1 = new Date().toISOString().slice(0, 10);
  const K = karneStats({ open: [{}], closed: [{ k: "KV", why: "dönüş günü", sym: "A", d: d0, cd: d0, e: 10, r: "HEDEF", R: 1.5 }, { k: "KV", why: "dönüş günü", sym: "B", d: d0, cd: d1, e: 10, r: "STOP", R: -1 }, { k: "EW", src: "W5", sym: "C", d: d0, cd: d1, e: 10, r: "SÜRE", R: 0.4 }, { k: "AL", sym: "D", d: "2020-01-01", cd: "2020-01-05", R: 2 }] });
  const kv = K.src.find(x => x.k === "KV:dönüş günü");
  ok(K.n === 3 && K.open === 1 && kv.c === 2 && kv.w === 50 && kv.r === 0.25 && K.src.some(x => x.n === "📐 Elliott 5. dalga"), "kaynak başına sayı/isabet/ort. R · eski (90 gün dışı) sayılmaz");
  ok(K.curve.length === 2 && K.curve[0].v === 1.5 && K.curve[1].v === 0.9 && K.last[0].sym === "C", "birikimli R eğrisi gün gün (+1.5 → +0.9) · son sonuçlanan en üstte");
  ok(Math.abs(costPct(0.79) - 1.37) < 0.01 && Math.abs(costPct(314) - 0.18) < 0.01 && Math.abs(costPct(20) - 0.2) < 0.001, "maliyet: 0.79₺ ~%1.37 · 314₺ ~%0.18 · 20₺ (adım 0.02) %0.20");
}
console.log("Tema sepetleri (themeCore):");
{
  const { themeCore, themeLine } = await import("./run.mjs"), THM = JSON.parse((await import("node:fs")).readFileSync(new URL("./themes.json", import.meta.url), "utf8")), names = Object.keys(THM);
  const rows = names.flatMap((n, i) => THM[n].map(sym => ({ sym, c: 10, atr: 0.3, dr: i * 0.1, r5: i, r21: i * 2, r63: i * 3 })));
  const T = themeCore(rows);
  ok(T.themes.length === names.length && T.themes[0].n === names.at(-1) && T.themes[0].m1 === (names.length - 1) * 2, "temalar 1 aylık getiriye göre sıralı (en güçlü ilk)");
  ok(T.themeTop.every(r => T.themes.slice(0, 3).some(t => t.n === r.theme)) && T.themeBot.every(r => T.themes.slice(-3).some(t => t.n === r.theme)) && T.themeTop.length > 0, "ilk 3 / son 3 temanın üyeleri ayrı listede");
  ok(themeLine(T).includes("en güçlü") && themeLine({ themes: T.themes.slice(0, 3) }) === "", "tema satırı · <6 temada satır yok");
}
console.log("Gist kesilmesi (büyük gist) + ayrı OHLC gist'i:");
{
  const { ideasLoad, ohlcSave } = await import("./run.mjs"), real = globalThis.fetch, calls = []; let rawOk = true;
  globalThis.fetch = async (u, o = {}) => { u = String(u); calls.push((o.method || "GET") + " " + u.replace("https://api.github.com", ""));
    if (u.endsWith("/gists/id") && (o.method || "GET") === "GET") return J({ files: { "eagle_ideas.json": { truncated: true, content: "", raw_url: "https://raw/ideas" }, ...(globalThis.__ptr ? { "eagle_ptr.json": { content: JSON.stringify(globalThis.__ptr) } } : {}) } });
    if (u === "https://raw/ideas") return rawOk ? new Response(JSON.stringify({ open: [{ sym: "RAW" }], closed: [] })) : new Response("", { status: 500 });
    if (u.endsWith("/gists") && o.method === "POST") return J({ id: "OHLCID" });
    return J({}); };
  let b = await ideasLoad(); ok(b && b.open[0]?.sym === "RAW", "içeriği kesilmiş dosya raw_url'den TAM okunur (eskiden boş = 'dosya yok' sayılıyordu)");
  rawOk = false; b = await ideasLoad(); ok(b === null, "raw da alınamazsa OKUNAMADI (null) — asla boş/ilk kez sayılmaz");
  const bars = Array.from({ length: 300 }, (_, i) => ({ ts: Date.parse("2026-01-01") + i * 864e5, open: 1, high: 1, low: 1, close: 1, volume: 1 })), dm = new Map(Array.from({ length: 60 }, (_, i) => ["S" + i, bars]));
  calls.length = 0; await ohlcSave(dm);
  ok(calls.some(c => c === "POST /gists") && calls.some(c => c.startsWith("PATCH /gists/id")), "ilk kayıt: ayrı gist oluşturulur + ana gist'e işaretçi yazılır, eski büyük dosya silinir");
  globalThis.__ptr = { ohlc: "OHLCID" }; calls.length = 0; await ohlcSave(dm);
  ok(calls.some(c => c === "PATCH /gists/OHLCID") && !calls.some(c => c === "POST /gists"), "sonraki kayıtlar yalnız ayrı gist'i günceller (ana gist büyümez)");
  // ⚡ canlı fiyat: ayrı gist (ptr.live) — ilk yazışta oluşturulur, sonra yalnız o güncellenir; spark verisi geri döner (anlık uyarılar için)
  const { liveSave } = await import("./run.mjs"), f0 = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { u = String(u); if (/finance\/spark/.test(u)) { calls.push("SPARK"); const sy = decodeURIComponent(u.match(/symbols=([^&]+)/)[1]).split(",");
      return J({ spark: { result: sy.map(s => ({ symbol: s, response: [{ meta: { regularMarketPrice: 10, chartPreviousClose: 9.5, regularMarketTime: 1 }, timestamp: [1000, 1900], indicators: { quote: [{ close: [9.6, 10] }] } }] })) } }); }
    if (u.endsWith("/gists") && o.method === "POST") { calls.push("POST /gists"); return J({ id: "LIVEID" }); } return f0(u, o); };
  globalThis.__ptr = { ohlc: "OHLCID" }; calls.length = 0; let S = await liveSave();
  ok(S && S.THYAO?.p === 10 && S.THYAO.pc === 9.5 && calls.includes("POST /gists") && calls.some(c => c.startsWith("PATCH /gists/id")), "canlı fiyat: ilk yazışta ayrı gist + işaretçi, spark verisi döner");
  globalThis.__ptr = { ohlc: "OHLCID", live: "LIVEID", rt: { id: "RTID", ay: new Date(Date.now() + 108e5).toISOString().slice(0, 7) } }; calls.length = 0; S = await liveSave();   /* rt: aylık gün içi gist (m5/m15), ayda bir açılır */
  ok(S && calls.some(c => c === "PATCH /gists/LIVEID") && !calls.includes("POST /gists") && !calls.some(c => c.startsWith("PATCH /gists/id")), "canlı fiyat: sonraki yazışlar yalnız canlı gist'i günceller (ana gist'e dokunmaz)");
  ok(calls.some(c => c === "PATCH /gists/RTID"), "5 dk mum (1G grafiği) aylık gün içi gist'ine yazılır");
  globalThis.fetch = real; delete globalThis.__ptr;
}
// ---- 🆚 endeks kıyası + ⚡ anlık uyarılar (alarm / portföy stop) ----
{
  const R = await import("./run.mjs");
  const st = { cash: 400000, start: 500000, pos: { AAA: { lot: 1000, entry: 90, last: 100 } }, xuStart: 14000, xuLast: 10500, startDate: "2026-06-18" };
  const b = R.benchObj(st); ok(b && b.p === 0 && b.x === -25 && b.a === 25, "endeks kıyası: portföy 0, XU100 −%25 → fark +25 puan");
  ok(/endeksi geçiyor/.test(R.benchLine(st)), "kıyas satırı: endeksi geçiyor");
  ok(R.benchObj({ cash: 1, start: 1, pos: {} }) === null, "xuStart yoksa kıyas yok");
  const s2 = { alarms: { THYAO: [{ px: 320, up: true }, { px: 300, up: false }] }, my: { ASELS: { e: 100 } } };
  const S = { THYAO: { p: 321, pc: 315 }, ASELS: { p: 91, pc: 96 } };
  const n = await R.quickAlerts(s2, S);
  ok(n === 2, "alarm ≥320 tetiklendi + ASELS girişin %8 altı/sert düşüş (" + n + ")");
  ok(s2.alarms.THYAO.length === 1 && s2.alarms.THYAO[0].px === 300, "tetiklenen alarm silindi, diğeri kaldı");
  ok(await R.quickAlerts(s2, S) === 0, "aynı gün aynı portföy uyarısı tekrar gönderilmez");
  ok(await R.quickAlerts({ my: { ASELS: { e: 100 } } }, S, true) === 0, "alarmsOnly: portföy uyarısı 15 dk taramasına bırakılır");
}
// ---- ⚖ kal/kapat (güven aralığı) + 🧾 karnem + 📆 haftalık özet ----
{
  const R = await import("./run.mjs"), d = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10), mk = (k, Rs, extra = {}) => Rs.map(r => ({ k, ...extra, sym: "X", e: 10, x: 10 * (1 + r / 20), s: 9.5, R: r, r: r > 0 ? "HEDEF" : "STOP", cd: d }));
  const b = { closed: [...mk("S52", Array(25).fill(0).map((_, i) => i % 5 ? 1 : -0.5)), ...mk("TT", Array(25).fill(-1).map((v, i) => i % 6 ? v : 0.2)), ...mk("KV", Array(30).fill(0).map((_, i) => i % 2 ? 0.6 : -0.5), { why: "dönüş günü" }), ...mk("EW", [1, 1, -1], { src: "W5" }), ...mk("AL", Array(22).fill(-0.2))] };
  const V = Object.fromEntries(R.srcVerdict(b).map(x => [x.k, x]));

  { const t = new Date().toISOString().slice(0, 10), G = { pencere: "2025-04-04 → 2026-12-07", V: [{ k: "KV:güçlü kapanış", n: 635, m: 0.4, lo: 0.32, hi: 0.48, v: "KAL (kanıtlı)" }, { k: "KV:trendde 3g düşüş", n: 764, m: -0.01, lo: -0.06, hi: 0.05, v: "KAPAT (susturuldu)" }] };
    const m = R.kalKapat({ closed: [{ k: "KV", why: "güçlü kapanış", cd: t, R: 0.5 }, ...Array.from({ length: 25 }, () => ({ k: "KV", why: "trendde 3g düşüş", cd: t, R: 0.3 }))] }, G);
    ok(/güçlü kapanış: canlı 1 · R 0\.5 .* geçmiş 635 .*KAL \(kanıtlı\), geçmişe göre/.test(m) && /trendde 3g düşüş: canlı 25 .*→ KAL/.test(m) && /canlı son 365 gün/.test(m),
      "KAL/KAPAT geriye dönük: canlı 365 gün, canlıda <20 sonuçta karar geçmiş ölçümden, ≥20 sonuçta canlıdan"); }  ok(V.S52.v === "KAL (kanıtlı)" && V.S52.lo > 0, "kanıtlı pozitif kaynak → KAL (alt sınır > 0)");
  ok(V.TT.v === "KAPAT (kanıtlı)" && V.TT.hi < 0, "kanıtlı negatif kaynak → KAPAT (üst sınır < 0)");
  ok(V["KV:dönüş günü"].v === "KAL (belirsiz)", "pozitif ama aralık 0'ı kesiyor → KAL (belirsiz)");
  ok(V["EW:W5"].v === "VERİ AZ" && V.AL.v === "EŞİK AYARI", "<20 sonuç → VERİ AZ · AL eşik ayarıyla yönetilir");
  const st = { cash: 1, start: 1, pos: {}, equityLog: [{ d: "2000-01-01", eq: 100 }, { d: d, eq: 110 }], myLog: [{ sym: "A", e: 10, x: 11, d1: d, r: 10 }, { sym: "B", e: 10, x: 9, d1: d, r: -10 }, { sym: "C", e: 10, x: 12, d1: d, r: 20 }] };
  const w = R.weekReport(st, b); ok(/Sonuçlanan bot fikri: 105/.test(w) && /bu hafta: \+10\.00%/.test(w) && /KAL \/ KAPAT/.test(w), "haftalık özet: fikir sayısı, haftalık getiri, kal/kapat tablosu");
  const k = R.myKarne(st, b); ok(/3 işlem · isabet %67 · ort\. \+6\.67%/.test(k) && /Bot fikirleri: 105 işlem/.test(k), "karnem: kendi kararların ve bot fikirleri yan yana");
}
// ---- 📑 VİOP / 🎟 varant: kod→vade, Black-Scholes, pozisyon uyarıları, oynaklık sırası ----
{
  const R = await import("./run.mjs");
  ok(R.viopExp("F_THYAO1226")?.exp === "2026-12-31" && R.viopExp("F_XU0300227")?.sym === "XU030" && R.viopExp("XYZ") === null, "kontrat kodu → dayanak + vade (ayın son iş günü)");
  const c = R.bsm(100, 100, 0.25, 0.05, 0.2, true), pu = R.bsm(100, 100, 0.25, 0.05, 0.2, false);
  ok(Math.abs(c.p - 4.61) < 0.05 && Math.abs(pu.p - 3.37) < 0.05 && Math.abs((c.p - pu.p) - (100 - 100 * Math.exp(-0.0125))) < 0.01, "Black-Scholes doğru (alım 4.61 · satım 3.37 · alım-satım paritesi)");
  const st = { rf: 40, fut: { F_AAA1226: { sym: "AAA", side: 1, e: 100, n: 1, mult: 100, exp: "2099-12-31" } }, war: { W1: { sym: "AAA", call: true, K: 100, exp: "2099-12-31", ratio: 1, e: 1, n: 0, v: 0.3 } } };
  const A = R.posAlerts(st, { AAA: 94 }); ok(A.some(x => /F_AAA1226/.test(x)) && A.some(x => /W1: teorik değer \+%100/.test(x)), "vadeli −%5 ve varant +%100 uyarıları");
  ok(R.posAlerts(st, { AAA: 94 }).length === 0, "aynı pozisyon uyarısı tekrar gönderilmez");
  const d = Array.from({ length: 300 }, (_, i) => ({ close: 100 * Math.exp(0.001 * i + (i > 280 ? 0.05 * Math.sin(i) : 0.005 * Math.sin(i))) }));
  ok(R.hvRank(d) >= 90, "oynaklık sırası: son günlerde oynaklık artınca yüksek dilim (" + R.hvRank(d) + ")");
}
// ---- ⚡ XU030 çok kısa vade motoru ----
{ const R = await import("./run.mjs"), B = Array.from({ length: 120 }, (_, i) => { const c = 100 + Math.sin(i / 6) * 2 - (i > 110 ? (i - 110) * 0.8 : 0); return { ts: Date.UTC(2026, 10, 30, 7) + i * 300e3, open: c + 0.1, high: c + 0.3, low: c - 0.3, close: c }; });
  const x = R.xiCore(B); ok(x && x.rsi < 40 && x.tr === -1 && x.bbp != null, "çok kısa vade: RSI/Bollinger/EMA durumu (düşüşte RSI " + x?.rsi + ", EMA aşağı)");
  ok(/kenar yok, işlem sinyali değil/.test(R.xiLine(x, [{ k: "a", dk: 30, hit: 48, ok: false }])), "ölçümde kenar yoksa 'bilgi, işlem sinyali değil' yazar"); }
// ---- 🛟 canlı fiyat yedeği (TradingView): yalnız Yahoo yetersizken, karıştırmadan, çökmeden ----
{ const { liveSave } = await import("./run.mjs"), f0 = globalThis.fetch, JS = x => new Response(JSON.stringify(x)), ALL = (await import("./allsymbols.json", { with: { type: "json" } })).default.filter(x => x !== "THYAO"); ALL.unshift("THYAO");
  const run = async (yahooOk, tv) => { const C = { tv: 0, patch: null };
    globalThis.fetch = async (u, o = {}) => { u = String(u);
      if (/finance\/spark/.test(u)) { if (!yahooOk) return new Response("", { status: 503 });   /* 503: 429 her parçada 1,5 sn uyutuyordu (test 72 sn sürüyordu) */ const sy = decodeURIComponent(u.match(/symbols=([^&]+)/)[1]).split(",");
        return JS({ spark: { result: sy.map(s => ({ symbol: s, response: [{ meta: { regularMarketPrice: 10, chartPreviousClose: 9.5, regularMarketTime: 1 }, timestamp: [1000], indicators: { quote: [{ close: [10] }] } }] })) } }); }
      if (/scanner\.tradingview\.com\/futures/.test(u)) return JS({ data: [] });   /* #297 VİOP kontrat ucu ayrı (canlı fiyat yedeği sayılmaz) */
      if (/scanner\.tradingview/.test(u)) { C.tv++; if (tv === "down") throw new Error("ağ"); if (tv === "bad") return new Response("<html>engellendi</html>"); return JS({ data: [...ALL.slice(0, 150), "UYDURMA1"].map(n => ({ s: "BIST:" + n, d: [n, 20, 5, 1000] })) }); }
      if (/finance\/chart/.test(u)) return JS({ chart: { result: null } });
      if (/gists\/id$/.test(u) && (o.method || "GET") === "GET") return JS({ files: { "eagle_ptr.json": { content: JSON.stringify({ hist: "H", live: "LIVE" }) } } });
      if (/gists\/LIVE/.test(u) && o.method === "PATCH") { C.patch = JSON.parse(JSON.parse(o.body).files["live.json"].content); return JS({}); }
      return JS({}); };
    const S = await liveSave(); globalThis.fetch = f0; return { S, ...C }; };
  let r = await run(true, "ok"); ok(r.tv === 0 && r.patch && !r.patch.fb, "Yahoo çalışıyor → yedek HİÇ çağrılmıyor");
  r = await run(false, "ok"); ok(r.tv === 1 && r.patch && r.patch.fb > 0 && r.patch.d.THYAO?.[0] === 20 && Math.abs(r.patch.d.THYAO[1] - 19.05) < 0.01 && r.patch.d.THYAO[5] === "tv" && r.S?.THYAO?.p === 20 && !r.patch.d.UYDURMA1, "Yahoo boş → TradingView yedeği (fiyat 20, önceki kapanış 19.05, kaynak işaretli, alarmlar için döner)");
  r = await run(false, "down"); ok(r.S === null && r.patch === null, "ikisi de çöktü → dosya yazılmıyor (eski fiyatlar kalır), çökme yok");
  r = await run(false, "bad"); ok(r.S === null && r.patch === null, "yedek bozuk cevap → yok sayılıyor, çökme yok"); }
// ---- 📑 VİOP vade devri: ayın son iş günü 18:15'te biter, 3 aktif vade ----
{ const R = await import("./run.mjs"), c = (s, d) => R.viopCodes(s, new Date(d)).join(" ");
  ok(c("THYAO", "2026-11-30T12:00:00Z") === "F_THYAO1126 F_THYAO1226 F_THYAO0127", "vade günü seans içi: 1126 hâlâ aktif + 2 sonraki");
  ok(c("THYAO", "2026-11-30T16:00:00Z") === "F_THYAO1226 F_THYAO0127 F_THYAO0227", "vade günü 18:15 sonrası: 1126 bitti → 1226 · 0127 · 0227");
  ok(c("XU030", "2026-12-01T07:00:00Z") === "F_XU0301226 F_XU0300227 F_XU0300427", "endeks: ardışık 3 çift ay");
  ok(c("THYAO", "2027-01-29T16:00:00Z").startsWith("F_THYAO0227"), "hafta sonuna denk gelen ay sonu: son iş günü (29 Ocak Cuma) sonrası devir"); }
// ---- 🏦 nakit faizi (%39) + 📑 AI TRADER VİOP defteri ----
{ const R = await import("./run.mjs");
  const st = { cash: 100000, start: 100000, pos: {}, trades: [], startDate: "2026-01-01", equityLog: [{ d: "2026-01-01", eq: 100000 }, { d: "2026-12-31", eq: 100000 }] };
  const t = R.intRetro(st, "2026-12-31"); ok(Math.abs(t - 100000 * 0.39 * 364 / 365) < 50 && st.equityLog[1].eq > 138000 && st.intRetro, "geriye dönük faiz: 100 bin × %39 × 364 gün ≈ 38,9 bin, sermaye günlüğü düzeltildi");
  const s0 = { cash: 500000, start: 500000, pos: {}, trades: [], seen: {}, equityLog: [], startDate: "2026-12-01", lastIntDay: "2026-12-01", intRetro: { d: "x" } };
  let s1 = await R.runPaper([{ sym: "THYAO", signal: "AL", confidence: 85, price: 315.5, atr: 6, rr: 2 }, { sym: "A1CAP", signal: "AL", confidence: 90, price: 2.6, atr: 0.1 }], 10977, false, { state: s0, forceTrading: true, today: "2026-12-01", cfg: {}, isClose: true }, {});
  const f = s1.fpos?.THYAO; ok(f && f.code === "F_THYAO1226" && f.n >= 1 && Math.abs(f.margin - f.n * R.marginOf("THYAO", 315.5, Date.parse("2026-12-01T12:00:00Z"))) < 1 && !s1.fpos.A1CAP, "VİOP: güçlü AL'da pay vadeli açıldı, teminat = kontrat × PSR × fiyat × 100, VİOP'suz hisse atlandı");
  s1 = await R.runPaper([{ sym: "THYAO", signal: "NÖTR", confidence: 0, price: 340 }], 10977, false, { state: s1, forceTrading: true, today: "2026-12-08", cfg: {}, isClose: true }, {});
  const tr = s1.trades.find(x => x.fut); ok(tr && tr.reason === "Hedef" && tr.pnl > 0 && !s1.fpos.THYAO && s1.intEarned > 0, "VİOP: hedefte kapandı, K/Z nakde döndü, nakit faizi işledi"); }
// ---- 🗂 bildirim kuyruğu + XU030 öneri filtresi (2026-12-03: SAT her taramada geliyordu) ----
{ const R = await import("./run.mjs"), st = { xu30Dir: "SAT" }, T0 = Date.UTC(2026, 11, 3, 8), M = 15 * 6e4;
  const seq = ["SAT", "NÖTR", "SAT", "NÖTR", "SAT", "AL", "NÖTR", "AL", "AL", "SAT", "SAT"].map((d, i) => R.xu30Gate(st, d, T0 + i * M));
  ok(seq.slice(0, 5).every(x => !x), "SAT→NÖTR→SAT gidip gelmesi bildirim üretmez (son bildirilen yön SAT)");
  ok(seq[8] === true && seq.filter(Boolean).length === 1, "yön değişimi (AL) yalnız 2 tarama üst üste teyitle (araya NÖTR girerse teyit sıfırlanır), bir kez bildirilir; 90 dk dolmadan SAT'a dönüş bildirilmez");
  ok(R.xu30Gate(st, "SAT", T0 + 200 * 6e4) === false && R.xu30Gate(st, "SAT", T0 + 215 * 6e4) === true, "90 dk sonra kalıcı SAT (2 tarama) bildirilir");
  const s2 = {}; await R.qMsg(s2, "🔔 Yeni AL: X", "A"); await R.qMsg(s2, "🎯 Tetik: Y", "B"); ok(s2.pendQ.length === 2, "acil olmayan bildirimler kuyrukta birikir");
  ok(await R.flushQ(s2) === 2 && s2.pendQ.length === 0, "90 dk raporunda kuyruk tek mesajla boşaltılır"); }
console.log(fail ? `\n❌ ${fail} BAŞARISIZ` : "\n✅ TÜM KARNE TESTLERİ GEÇTİ");
process.exit(fail ? 1 : 0);

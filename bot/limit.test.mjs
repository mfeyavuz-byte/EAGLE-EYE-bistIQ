// 🎯 Limit giriş deneyi (#200) · ⏸ kural kararlılığı (#201) · ⚡ vur-kaç ölçümü (#199)
import { readFileSync, existsSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
import { runPaper } from "./run.mjs";
import { durum } from "../tools/kararlilik.mjs";
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const sig = (sym, signal, price, x = {}) => ({ sym, signal, price, st2: x.st2 ?? true, confidence: 80, target1: price * 1.12, stopLoss: price * 0.94, dip: 0, htf: "YUKARI", rs: 3, rr: 3, atr: price * 0.02, avgVol: 1e7, rets20: [0.01, -0.01], er: 0.5, ...x });
const S0 = () => ({ cash: 500000, start: 500000, pos: {}, trades: [], dayKey: null, dayStart: 500000, startDate: "2026-01-05", xuStart: 10000, equityLog: [], pend: {} });
const cfg = { limitIlk: { atr: 0, gun: 4 }, entryClose: true, minRR: 0, caSkip: false };
{ // gün 1: 11:00 AL 100 → kapanışta 104 (kaçtı) → piyasadan alınmaz, 100'e limit · gün 2: 99 → limitten dolar
  let st = S0();
  st = await runPaper([sig("LIMA", "AL", 100)], 10000, false, { state: st, forceTrading: true, today: "2026-01-05", cfg, isClose: false });
  ok(!st.pos.LIMA && st.ilkAL?.m?.LIMA?.p === 100, "limit giriş: gün içi ilk AL fiyatı saklanır, kapanış girişi kuralında gün içinde alınmaz");
  st = await runPaper([sig("LIMA", "AL", 104)], 10000, false, { state: st, forceTrading: true, today: "2026-01-05", cfg, isClose: true });
  ok(!st.pos.LIMA && st.pend?.LIMA?.lim === 100, "limit giriş: kapanışta fiyat ilk AL'nin üstünde → piyasadan alınmaz, ilk AL fiyatına (100) limit");
  st = await runPaper([sig("LIMA", "NÖTR", 99)], 10000, false, { state: st, forceTrading: true, today: "2026-01-06", cfg, isClose: false });
  ok(st.pos.LIMA?.entry === 100, "limit giriş: ertesi gün fiyat limite inince limitten (100) dolar");
}
{ // listeden düşen AL (RSI süzgeci) de limitle beklenir; SAT gelirse iptal
  let st = S0();
  st = await runPaper([sig("DUSA", "AL", 50)], 10000, false, { state: st, forceTrading: true, today: "2026-01-05", cfg, isClose: false });
  st = await runPaper([sig("DUSA", "NÖTR", 53)], 10000, false, { state: st, forceTrading: true, today: "2026-01-05", cfg, isClose: true });
  ok(st.pend?.DUSA?.lim === 50 && /listeden düştü/.test(st.pend.DUSA.hint), "limit giriş: gün içinde AL listesinden düşen hisse ilk AL fiyatından limitle beklenir");
  st = await runPaper([sig("DUSA", "SAT", 52)], 10000, false, { state: st, forceTrading: true, today: "2026-01-06", cfg, isClose: false });
  ok(!st.pend?.DUSA && !st.pos.DUSA, "limit giriş: SAT gelince bekleyen limit iptal");
}
{ // kapanış ilk AL'nin altındaysa normal giriş; bayrak kapalıyken davranış değişmez
  let st = S0();
  st = await runPaper([sig("UCUZ", "AL", 100)], 10000, false, { state: st, forceTrading: true, today: "2026-01-05", cfg, isClose: false });
  st = await runPaper([sig("UCUZ", "AL", 98)], 10000, false, { state: st, forceTrading: true, today: "2026-01-05", cfg, isClose: true });
  ok(st.pos.UCUZ?.entry === 98, "limit giriş: kapanış ilk AL fiyatının altında → kapanıştan normal giriş");
  let s2 = S0(); s2 = await runPaper([sig("UCUZ", "AL", 104)], 10000, false, { state: s2, forceTrading: true, today: "2026-01-05", cfg: { entryClose: true, minRR: 0, caSkip: false }, isClose: true });
  ok(s2.pos.UCUZ?.entry === 104 && !s2.ilkAL, "limit giriş: bayrak kapalıyken (canlı) davranış aynı");
}
{ // 🕳 boşluk dolumu (#206): açılışta al, aynı gün kapanışta sat; bayrak kapalıyken yok
  const cb = { bosluk: { esik: 2, max: 3 }, entryClose: true, minRR: 0, caSkip: false }, gap = [{ sym: "GAPA", price: 95, gap: -5, atr: 2, avgVol: 1e7 }, { sym: "GAPB", price: 98.5, gap: -1.5, atr: 2, avgVol: 1e7 }];
  let st = S0(); st = await runPaper([], 10000, false, { state: st, forceTrading: true, today: "2026-01-07", cfg: cb, isClose: false }, { gap });
  ok(st.pos.GAPA?.setup === "bosluk" && st.pos.GAPA.entry === 95 && !st.pos.GAPB, "boşluk dolumu: −%5 açılan aday açılışta alınır, eşik altı (−%1,5) alınmaz");
  st = await runPaper([sig("GAPA", "NÖTR", 97)], 10000, false, { state: st, forceTrading: true, today: "2026-01-07", cfg: cb, isClose: true });
  ok(!st.pos.GAPA && st.trades[0]?.reason === "BD" && st.trades[0].exit === 97, "boşluk dolumu: aynı gün kapanışta çıkar (BD)");
  const cy = { ...cb, bosluk: { esik: 2, max: 3, yalin: 1 } }; let sy = S0(); sy = await runPaper([], 10000, false, { state: sy, forceTrading: true, today: "2026-01-07", cfg: cy, isClose: false }, { gap });
  sy = await runPaper([sig("GAPA", "NÖTR", 90)], 10000, false, { state: sy, forceTrading: true, today: "2026-01-07", cfg: cy, isClose: false });
  ok(sy.pos.GAPA && sy.pos.GAPA.yalin, "boşluk dolumu BDY: gün içinde stop altına inse de tutulur (yalnız gün sonu çıkışı)");
  sy = await runPaper([sig("GAPA", "NÖTR", 96)], 10000, false, { state: sy, forceTrading: true, today: "2026-01-07", cfg: cy, isClose: true });
  ok(!sy.pos.GAPA && sy.trades[0]?.exit === 96, "boşluk dolumu BDY: kapanışta çıkar");
  let s3 = S0(); s3 = await runPaper([], 10000, false, { state: s3, forceTrading: true, today: "2026-01-07", cfg: { entryClose: true, minRR: 0, caSkip: false }, isClose: false }, { gap });
  ok(!Object.keys(s3.pos).length, "boşluk dolumu: bayrak kapalıyken (canlı) alım yok");
}
const B = botKaynak(), BAY = readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8"), SIM = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8");
ok(!/limitIlk/.test(BAY) && /\["LG", "Limit giriş: ilk AL fiyatı/.test(SIM) && /\.\.\.Object\.keys\(st\.ilkAL\?\.m \|\| \{\}\)/.test(SIM), "limit giriş canlıda kapalı (yalnız deney LG/LGA/LG1/LG7)");
// ⏸ kararlılık
ok(!durum([{ sonuc: "✓ x", yon: 1 }]).ok && /ilk ölçüm/.test(durum([{ sonuc: "✓", yon: 1 }]).txt), "kararlılık: tek ölçümle canlıya önerilmez");
ok(!durum([{ sonuc: "✓", yon: 1 }, { sonuc: "✗", yon: -1 }]).ok && /⏸/.test(durum([{ sonuc: "✓", yon: 1 }, { sonuc: "✗", yon: -1 }]).txt), "kararlılık: son iki ölçüm ters → ⏸");
ok(durum([{ sonuc: "≈", yon: 1 }, { sonuc: "✓", yon: 1 }]).ok, "kararlılık: son iki ölçüm aynı yönde olumlu → kararlı");
ok(/Kararlılık şartı/.test(readFileSync(new URL("../.claude/skills/canliya-al/SKILL.md", import.meta.url), "utf8")), "kararlılık: canlıya alma becerisi şart koşuyor");
// ⚡ vur-kaç
const V = readFileSync(new URL("../tools/vurkac.mjs", import.meta.url), "utf8");
{ const P = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8"), Rn = botKaynak();
  ok(["SOG0", "RR2", "RR0", "BMN", "AC"].every(k => P.includes(`["${k}",`)) && /const disabled = cfg\.coolOff \? new Set\(\) : disabledSetups/.test(Rn), "kilit açma senaryoları (SOG0 soğuma kapalı, RR2, RR0, BMN, AC) simülatörde");
  ok(/const SOFF_M = \{ GG0: \{ rsi: 1 \}, GG70: \{ rsiEsik: 70 \} \}/.test(P) && /\(last\.rsi \|\| 0\) >= \(off\.rsiEsik \|\| 63\)/.test(Rn), "geç giriş senaryoları (GG0, GG70) yalnız kendi koşusunda; canlıda eşik 63"); }
{ const { spawnSync } = await import("node:child_process"), sim = new URL("./portfolio-sim.mjs", import.meta.url).pathname, r = spawnSync(process.execPath, [sim, "12ay", "--sen=GG0,GG70", "--cache=/nonexistent"], { encoding: "utf8", timeout: 30000 });
  ok(r.status === 2 && /tek başına koşulmalı/.test(r.stderr), "sinyal süzgeci senaryosu (GG0/GG70) başka senaryoyla birlikte koşulamaz: simülatör durur (Codex denetimi)"); }
{ const R = readFileSync(new URL("../ONERILER.md", import.meta.url), "utf8").split("\n---\n")[0]; ok(/Öneriler · 2026-12-11/.test(R) && (R.match(/\*\*Nasıl:\*\*/g) || []).length >= 5 && !/ — /.test(R), "Öneriler · 2026-12-11: her öneride nasıl ölçülür yazıyor"); }
ok(/b\.open !== p\.close/.test(V) && /dr < 9\.5/.test(V) && /Math\.abs\(x\.r\) <= 20/.test(V) && existsSync(new URL("../arsiv/oneriler/ONERILER-VURKAC.md", import.meta.url)), "vur-kaç ölçümü: Yahoo açılış kusuru, tavan kapanış ve aşırı değer elenir; rapor var");
ok(/\["BD", "Boşluk dolumu:/.test(SIM) && !/bosluk/.test(BAY), "boşluk dolumu canlıda kapalı (yalnız deney BD/BD3/BD5)");
console.log(fail ? `✗ ${fail} hata` : "✓ limit giriş · kararlılık · vur-kaç · boşluk dolumu testleri geçti");
process.exit(fail ? 1 : 0);

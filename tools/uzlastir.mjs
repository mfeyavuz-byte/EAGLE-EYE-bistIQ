// 🔁 UZLAŞTIRMA (uzlastir becerisi, 2026-12-06): canlı Eagle Trader işlemleri ↔ aynı günlerin simülatör işlemleri.
// Fark türleri: yalnız canlıda (simülatör üretmedi: kod sürümü / veri farkı) · yalnız simülatörde (canlı kaçırdı: bot çalışmıyordu / cron / veri bayat)
// · ikisinde de (K/Z ve çıkış farkı: gün içi yol, gecikme). Yalnız OKUR.
// 2. sürüm: işlem kod sürümü (ver) + günlük ilk 5 aday (aday) → eşleşmeyenin sebebi: sim adayında kaçıncıydı / hiç yoktu / kayıt yok.
// Kullanım: önce  node bot/portfolio-sim.mjs 2026-06-16 --saatlik --sen=B --islemler=/tmp/sim.json [--evren=sabit]
//           sonra node tools/uzlastir.mjs --sim=/tmp/sim.json [--dosya=feybot_paper.json] [--tol=2]
import { readFileSync } from "node:fs";
import { mergeTrades, posStats } from "../bot/atif.mjs";
import { unseal, isSealed } from "../bot/seal.mjs";   // 🔒 yayın şifresi (yerel PANEL_KEY)
const G = "https://gist.githubusercontent.com/mfeyavuz-byte/1ed22561b2f2803380f3dfb99cda53e7/raw/";
const arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=").slice(1).join("=");
const SIM = JSON.parse(readFileSync(arg("sim"), "utf8")), TOL = +(arg("tol") || 2);
const live0 = arg("dosya") ? JSON.parse(readFileSync(arg("dosya"), "utf8")) : await (await fetch(G + "feybot_paper.json?t=" + Date.now(), { signal: AbortSignal.timeout(20000) })).json(), live = unseal(live0);
if (!live) { console.log(isSealed(live0) ? "🔒 Kağıt hesap şifreli: yerelde PANEL_KEY ortam değişkeni gerekli" : "❌ kağıt hesap okunamadı"); process.exit(1); }
const from = SIM.from, to = SIM.to, inR = m => m.open >= from && m.open <= to;
const L = mergeTrades(live.trades, live.pos).filter(m => !m.fut && inR(m)), S = mergeTrades(SIM.trades, SIM.pos).filter(m => !m.fut && inR(m));
const dd = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5, used = new Set(), pairs = [], onlyL = [];
for (const l of L) { const s = S.find(x => !used.has(x.id) && x.sym === l.sym && dd(x.open, l.open) <= TOL); if (s) { used.add(s.id); pairs.push([l, s]); } else onlyL.push(l); }
const onlyS = S.filter(x => !used.has(x.id));
const tl = n => (n >= 0 ? "+" : "−") + Math.abs(Math.round(n)).toLocaleString("tr-TR") + "₺", sum = a => a.reduce((x, m) => x + m.pnl, 0);
const mon = a => { const o = {}; for (const m of a) { const k = m.open.slice(0, 7); o[k] = (o[k] || 0) + 1; } return o; };
console.log(`UZLAŞTIRMA ${from} → ${to} · simülatör ${SIM.id} (evren: ${SIM.evren}) · eşleşme toleransı ±${TOL} gün`);
const KURAL_BAS = "2026-12-08", YL = mergeTrades(live.trades, live.pos).filter(m => !m.fut && m.open >= KURAL_BAS);   // #345: bugünkü canlı kurallar bu tarihte açıldı; öncesi eski motorla (kıyas için sim --sen=HEP0)
console.log(`Bugünkü kurallarla açılan canlı hisse işlemi: ${YL.length} (${KURAL_BAS} sonrası)${arg("sen") !== "HEP0" && SIM.id !== "HEP0" && L.some(m => m.open < KURAL_BAS) ? ` · ⚠ bu kıyasta ${L.filter(m => m.open < KURAL_BAS).length} işlem eski kurallarla açılmış, HEP0 ile kıyasla` : ""}`);
console.log(`Canlı ${L.length} poz (${tl(sum(L))}) · simülatör ${S.length} poz (${tl(sum(S))}) · eşleşen ${pairs.length}`);
const pL = posStats(L), pS = posStats(S); console.log(`İsabet canlı %${pL.winR.toFixed(0)} / sim %${pS.winR.toFixed(0)} · ort. R canlı ${pL.avgR.toFixed(2)} / sim ${pS.avgR.toFixed(2)}`);
const mL = mon(L), mS = mon(S), months = [...new Set([...Object.keys(mL), ...Object.keys(mS)])].sort();
console.log("\nAya göre açılan pozisyon (canlı / sim) — canlı 0, sim > 0 ise o ay bot çalışmıyor ya da işlem açamıyordu:");
console.log("  " + months.map(k => `${k}: ${mL[k] || 0}/${mS[k] || 0}${!mL[k] && mS[k] ? " ⚠" : ""}`).join(" · "));
if (pairs.length) { console.log("\nİkisinde de (canlı K/Z · sim K/Z · çıkış canlı/sim):"); for (const [l, s] of pairs) console.log(`  ${l.sym} ${l.open}: ${tl(l.pnl)} · ${tl(s.pnl)} · ${l.reason}/${s.reason}`);
  console.log(`  eşleşenlerde fark: ${tl(sum(pairs.map(p => p[0])) - sum(pairs.map(p => p[1])))} (gün içi yol, 15 dk gecikme, tarama aralığı)`); }
// 2. sürüm (2026-12-06): KARAR uzlaştırması. Canlı ve simülatör her gün ilk 5 adayı (st.aday) kaydeder → eşleşmeyen işlem neden eşleşmedi?
const AL = live.aday || {}, AS = SIM.aday || {}, why = m => { const a = AS[m.open]; if (!AL[m.open]) return "aday kaydı yok (2026-12-06 öncesi)"; if (!a) return "sim o gün tarama yapmadı";
  const k = a.findIndex(x => x[0] === m.sym); return k >= 0 ? `sim adayında ${k + 1}. sıradaydı (seçmedi: dolu/limit/duraklatma)` : "sim adaylarında yok (kod sürümü ya da veri farkı)"; };
const ortak = Object.keys(AL).filter(d => AS[d] && d >= from && d <= to);
if (ortak.length) { const ov = ortak.map(d => AL[d].filter(x => AS[d].some(y => y[0] === x[0])).length); console.log(`\nAday uzlaştırması: ${ortak.length} ortak gün · ilk 5'te ortak hisse ort. ${(ov.reduce((a, b) => a + b, 0) / ov.length).toFixed(1)}/5 · hiç ortak olmayan gün ${ov.filter(x => !x).length}`); }
const vers = [...new Set(onlyL.map(m => m.ver).filter(Boolean))]; if (vers.length) console.log(`Yalnız-canlı işlemlerin kod sürümleri: ${vers.join(", ")} (git show <sürüm> ile o günkü kural)`);
console.log(`\nYalnız canlıda (${onlyL.length}, ${tl(sum(onlyL))}): ` + (onlyL.map(m => `${m.sym} ${m.open} ${m.setup} ${tl(m.pnl)}${m.ver ? " @" + m.ver : ""}${AL[m.open] ? " · " + why(m) : ""}`).join(" · ") || "yok"));
console.log(`Yalnız simülatörde (${onlyS.length}, ${tl(sum(onlyS))}): ` + (onlyS.slice(0, 40).map(m => `${m.sym} ${m.open} ${m.setup} ${tl(m.pnl)}`).join(" · ") || "yok") + (onlyS.length > 40 ? ` … +${onlyS.length - 40}` : ""));
console.log("\nOkuma: yalnız-canlı = o gün canlı kod farklıydı (kural sonradan değişti) ya da veri farkı · yalnız-sim = canlı kaçırdı (cron/bot durdu/kurulum duraklatıldı) · fark büyükse simülatör sonuçlarına güven azalır.");

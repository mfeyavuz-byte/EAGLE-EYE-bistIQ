// 🧩 run.mjs bölme güvencesi (2026-12-13): dışa aktarılan adlar aynı, katmanlar yalnız aşağıya bağlı, modüller ≤ 80 KB
import { readFileSync, statSync } from "node:fs";
import { BOT_MODULLER } from "./kaynak.mjs";
let fail = 0; const ok = (c, m) => { console.log(`  ${c ? "✓" : "✗"} ${m}`); if (!c) fail++; };
const ADLAR = ["BEKCI","HELP","TG_ACIL","_setWatchCache","acilisTahmin","aiDaily","assetLine","assetSig","bayatlar","benchLine","benchObj","bsm","buildScanMsg","calLine","calendarBuild","candlePatterns","costPct","daySummary","disabledSetups","divFlags","endeksGeri","eqFill","feedTut","flushQ","fundRefresh","futPx","futVal","goldLink","hMark","handleCommands","heldInfo","histSave","hvNow","hvRank","ideaFor","ideasAdd","ideasEval","ideasLoad","intRetro","istekOzet","istekSatir","istekTgOnay","kalKapat","kalSatir","kalibre","karneStats","karneText","kilitOzet","kvList","liveSave","macroToday","marginOf","marketContext","mcpCacheBuild","mcpEnrich","mcpReco","mcpRecoMsg","mcpStock","modelStatus","muteCalc","myEval","myKarne","myMsg","ohlcSave","paCore","perfStats","posAlerts","posEval","qMsg","quickAlerts","radarLine","riskMult","riskRadar","rsi2Core","runPaper","saatlik","scanAll","scanIndices","scanOne","sendTG","setMuted","setSimNow","setupOf","setupPauses","setupStats","shortCore","shortTerm","shortTermMsg","sigLine","silentCheck","siteMsgTut","srcVerdict","tbHist","temRefresh","tgGider","themeCore","themeLine","tickAsagi","tickYakin","tierOf","trendFlags","tuneMinConf","vLev","vadeMsg","vadePicks","viopCode","viopCodes","viopExp","viopRefresh","vixLoad","watchAlerts","watchMsg","weekReport","wma200Status","wmaScan","xiCore","xiLine","xiStats","xu100List","xu30Gate","xu30Watch","zigzag"];
const R = await import("./run.mjs");
const eksik = ADLAR.filter(a => !(a in R)), fazla = Object.keys(R).filter(a => !ADLAR.includes(a));
ok(!eksik.length && !fazla.length, `bölme: run.mjs ${ADLAR.length} adı dışa verir (eksik: ${eksik.join(",") || "-"} · fazla: ${fazla.join(",") || "-"})`);
const KAT = ["ileti", "analiz", "tara", "trader", "kayit", "ozet", "komut", "run"];
for (const m of BOT_MODULLER) {
  const s = readFileSync(new URL(`./${m}.mjs`, import.meta.url), "utf8");
  const ust = [...s.matchAll(/from "\.\/([a-z]+)\.mjs"/g)].map(x => x[1]).filter(x => KAT.includes(x) && KAT.indexOf(x) >= KAT.indexOf(m));
  ok(!ust.length, `bölme: ${m}.mjs yalnız alt katmanlardan içe aktarır${ust.length ? " (✗ " + ust.join(",") + ")" : ""}`);
  ok(statSync(new URL(`./${m}.mjs`, import.meta.url)).size <= (m === "run" ? 330000 : 80000), `bölme: ${m}.mjs boyut sınırında`);
}
console.log(fail ? `✗ ${fail} hata` : "✓ bölme testleri geçti"); process.exit(fail ? 1 : 0);

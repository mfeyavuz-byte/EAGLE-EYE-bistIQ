// 📐 GÖSTERGE DENETİMİ (2026-12-06): motorun (bot/engine.mjs = uygulamadaki motor) son gün göstergelerini TradingView tarayıcısıyla kıyaslar.
// Çalıştır: node tools/indcheck.mjs [THYAO ASELS ...]  → fark %1'i aşan gösterge ✗ ile işaretlenir.
// Bilinen, ÖLÇÜLEREK bırakılan farklar: Stoch RSI motor %K=1 (TV'de K=1 ayarıyla aynı; K=3 backtest'i +2,92→+2,40 düşürdü),
// ATR motor basit ortalama (TV Wilder; Wilder +2,92→+2,73 düşürdü). MFI hacim kaynağı farkıyla az sapabilir.
import { enrichData } from "../bot/engine.mjs";
import { fetchRange } from "../bot/data.mjs";
const S = process.argv.slice(2).length ? process.argv.slice(2) : ["THYAO", "ASELS", "GARAN", "BIMAS", "KCHOL", "EREGL", "TUPRS", "AKBNK", "FROTO", "SASA"];
const M = [["rsi", "RSI"], ["macdLine", "MACD.macd"], ["macdSig", "MACD.signal"], ["adx", "ADX"], ["bbU", "BB.upper"], ["ma50", "SMA50"], ["ma200", "SMA200"], ["mfi", "MoneyFlow"], ["atr", "ATR"], ["stochRsi", "Stoch.RSI.K"]];
const tv = await fetch("https://scanner.tradingview.com/turkey/scan", { method: "POST", body: JSON.stringify({ columns: ["close", ...M.map(m => m[1])], symbols: { tickers: S.map(s => "BIST:" + s) } }) }).then(r => r.json());
const T = Object.fromEntries((tv.data || []).map(r => [r.s.split(":")[1], r.d]));
let bad = 0;
for (const s of S) { const L = enrichData(await fetchRange(s, "1d", "2y")).at(-1), t = T[s]; if (!t || !L) { console.log(s, "veri yok"); continue; }
  if (Math.abs(L.close / t[0] - 1) > 0.002) { console.log(`${s}: son mum farklı (motor ${L.close} · TV ${t[0]}) — seans içi gecikme, kıyas atlandı`); continue; }
  const out = M.map(([k], i) => { const a = L[k], b = t[i + 1]; if (a == null || b == null) return `${k} –`; const d = Math.abs(a - b) / (Math.abs(b) || 1); const ok = d <= 0.01 || Math.abs(a - b) < 0.02; if (!ok && !["atr", "stochRsi", "mfi"].includes(k)) bad++; return `${ok ? "✓" : "✗"}${k} ${(+a).toFixed(2)}/${(+b).toFixed(2)}`; });
  console.log(s.padEnd(6), out.join(" · ")); }
console.log(bad ? `\n✗ ${bad} beklenmeyen fark` : "\n✓ RSI · MACD · sinyal · ADX · Bollinger · SMA50/200 TradingView ile aynı"); process.exit(bad ? 1 : 0);

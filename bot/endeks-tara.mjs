/* 📡 ENDEKS TARAMASI (kullanıcı 2026-12-21): tek kaynak Borsa MCP'ydi, günde bir kez denenirdi; sunucu 503 verince o gün hiç yazılmıyor, kısmi yanıt da dolu listeleri siliyordu. Ana kaynak TradingView (endeks üyeleri + kapanış, değişim %, hacim), MCP yedek. Yalnız veri dosyası; karar okumaz */
export const ENDEKSLER = ["XU100", "XU030", "XUSIN", "XUMAL", "XUHIZ"];
const satir = (sym, name, c, g, v) => ({ sym, name: name || sym, close: +(+c || 0).toFixed(2), chg: +(+g || 0).toFixed(2), vol: +v || 0 });
export async function tvEndeks(ix, f = fetch) {
  try {
    const r = await f("https://scanner.tradingview.com/turkey/scan", { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(15000), body: JSON.stringify({ columns: ["name", "close", "change", "volume"], symbols: { symbolset: ["SYML:BIST;" + ix] }, range: [0, 500] }) });
    if (!r.ok) return [];
    return ((await r.json())?.data || []).map(x => x?.d || []).filter(d => /^[A-Z][A-Z0-9]{1,5}$/.test(d[0] || "") && d[1] > 0).map(d => satir(d[0], d[0], d[1], d[2], d[3]));
  } catch { return []; }
}
// Önce TradingView, boşsa MCP
export async function endeksTopla(mcp, tv = tvEndeks) {
  const indices = {}, kaynak = {};
  for (const ix of ENDEKSLER) {
    let L = await tv(ix); kaynak[ix] = "tv";
    if (!L.length) { L = ((await mcp(ix).catch(() => [])) || []).map(s => satir(s.symbol, s.name, s.close, s.change, s.volume)); kaynak[ix] = L.length ? "mcp" : "yok"; }
    indices[ix] = L;
  }
  return { ts: Date.now(), indices, kaynak };
}
// Boş kalan endekste eski liste korunur; tam = beşi de bugün geldi (değilse sonraki raporda yeniden denenir)
export function endeksBirlestir(yeni, eski) {
  const eksik = ENDEKSLER.filter(ix => !yeni.indices[ix]?.length), indices = { ...yeni.indices };
  for (const ix of eksik) indices[ix] = eski?.indices?.[ix] || [];
  return { d: { ...yeni, indices }, eksik, tam: !eksik.length, yaz: eksik.length < ENDEKSLER.length };
}

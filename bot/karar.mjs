// Tek karar panosu (abd-bot bot/karar.mjs karşılığı)
// bayraklar.json + eagle_kapi.json özetini tek tabloda gösterir; kural değiştirmez.
import { KANIT_AD } from "./kural.mjs";

export function kararRows(bayraklar, kapi) {
  const acik = bayraklar?.acik || [], K = kapi?.kurallar || {};
  return acik.map(b => {
    const r = K[b.sen];
    const kanit = r?.kanit || "olculmuyor";
    const s = kanit === "dustu" ? "⛔" : kanit === "tutuyor" ? "✅" : kanit === "belirsiz" ? "≈" : "ℹ";
    return { sen: b.sen, bayrak: b.bayrak, s, kanit, ad: KANIT_AD[kanit] || kanit, d: kapi?.d || null };
  });
}

export const fmtKarar = rows => (!rows?.length ? "" : [
  "KARAR PANOSU (bayraklar + haftalık kapı)",
  ...rows.map(x => `${x.s} ${x.sen} (${x.bayrak}): ${x.ad}${x.d ? ` · ${x.d}` : ""}`),
].join("\n"));

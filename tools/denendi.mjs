// 🗂 DENENDİ LİSTESİ (2026-12-11, Codex denetimi: "ABD'de sonuçsuz araştırmalar tek yerde"; kullanıcı "1-2-3"): kural defteri + canlı bayraklar → DENENDI.md
// tek liste: canlı · belirsiz (karar sende) · denendi, kenar yok · eski (sonuç yazılmamış). Yeni ölçüm deney/olc-sablon ile deftere girer, bu araç yeniden yazar.
import { readFileSync, writeFileSync } from "node:fs";
const R = new URL("../", import.meta.url), K = JSON.parse(readFileSync(new URL("bot/kural-defteri.json", R), "utf8")).kurallar, B = JSON.parse(readFileSync(new URL("bot/bayraklar.json", R), "utf8")).acik || [];
const son = new Map(); for (const k of K) son.set(k.ad, k);   // aynı ad birden çok ölçüldüyse sonuncusu
const g = { canli: B.map(b => `- **${b.sen}** (\`${b.bayrak}=${b.deger}\`, ${b.acilis}): ${b.deney || ""}`.slice(0, 260)), bel: [], yok: [], eski: [] };
for (const k of son.values()) { const s = (k.sonuc || "").trim(), l = `- **${k.ad}** · ${k.tarih || "?"} · ${k.kaynak || ""}${s ? ": " + s.replace(/\s+/g, " ").slice(0, 200) : ""}`;
  if (!s) g.eski.push(l); else if (/^✗|kenar yok|geçmedi/.test(s) && !/^✓/.test(s)) g.yok.push(l); else if (/^≈/.test(s)) g.bel.push(l); else g.bel.push(l); }
/* 🧭 VADE ÖZETİ (2026-12-11 kullanıcı "kısa/orta/uzun vadede hangisi işe yarıyor"): kısa = gün içi–5 gün (vur-kaç, endeks yönü), orta = Eagle Trader (portföy simülatörü), uzun = aylık faktör */
const vade = k => /^Faktör/.test(k.ad) ? "Uzun (aylık)" : k.kaynak === "tools/deney.mjs" || /^sim:/.test(k.ad) ? "Orta (Eagle Trader)" : /vurkac|xu30|dagitim|erken|bildirim|mum-olc/.test(k.kaynak || "") ? "Kısa (1–5 gün)" : "Diğer (eski kayıt)";
const V = {}; for (const k of son.values()) { const v = vade(k), s = (k.sonuc || "").trim(), o = V[v] || (V[v] = { var: [], yok: 0, kar: 0 });
  if (/^✓/.test(s)) o.var.push(k.ad.replace(/^(sim|Faktör): /, "")); else if (/^✗|kenar yok|geçmedi/.test(s)) o.yok++; else if (s) o.kar++; }
writeFileSync(new URL("../bot/denendi-ozet.json", import.meta.url), JSON.stringify(Object.entries(V).filter(([, o]) => o.var.length + o.yok + o.kar).sort().map(([v, o]) => ({ v, var: o.var.length, kar: o.kar, yok: o.yok, ad: o.var.slice(0, 4) })), null, 1) + "\n");   /* sitedeki 📐 ÖLÇÜM → 🧭 VADE ÖZETİ */
const ozet = `## Vade özeti\n| Vade | Kenar var | Karışık | Kenar yok | Kenarı olanlar |\n|---|---|---|---|---|\n` + Object.entries(V).filter(([, o]) => o.var.length + o.yok + o.kar).sort().map(([v, o]) => `| ${v} | ${o.var.length} | ${o.kar} | ${o.yok} | ${o.var.slice(0, 4).join(" · ") || "-"} |`).join("\n") + "\n\n";
const md = `# Denendi listesi (otomatik: \`node tools/denendi.mjs\`, ${new Date().toISOString().slice(0, 10)})\n\nKaynak: bot/kural-defteri.json (${K.length} kayıt) + bot/bayraklar.json. Elle düzenlenmez.\n\n` + ozet +
  `## Canlı (${g.canli.length})\n${g.canli.join("\n")}\n\n## Ölçüldü, sonuç karışık ya da olumlu ama canlı değil (${g.bel.length})\n${g.bel.join("\n")}\n\n## Denendi, kenar yok (${g.yok.length})\n${g.yok.join("\n")}\n\n## Eski kayıt, sonuç yazılmamış (${g.eski.length})\n${g.eski.join("\n")}\n`;
writeFileSync(new URL("DENENDI.md", R), md); console.log(`DENENDI.md: canlı ${g.canli.length} · karışık ${g.bel.length} · kenar yok ${g.yok.length} · eski ${g.eski.length}`);

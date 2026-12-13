// 🧾 Ölçüm raporu kimliği + tam metin saklama testi (2026-12-13) · ağsız (sahte fetch)
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { kimlik, kimlikMetni, fullOf, sonucOf, btMerge, btSave, yerelKaydet, cikardanBul, bayrakOzet, BTR } from "./btrapor.mjs";
let f = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) f++; };
console.log("Ölçüm raporu:");
const now = new Date("2026-12-13T09:00:00Z"), env = { GITHUB_SHA: "abcdef1234567", GITHUB_RUN_ID: "777", GITHUB_WORKFLOW: "Kırılım ölçümü" };
const k = kimlik({ ad: "Kırılım", mod: "günlük", env, now, txt: "pencere 1 yıl (2025-12-12 → 2026-12-11, 365 takvim günü)\nevren: ilk 200 (hacim)\nSONUÇ\n✓ geçti" });
const M = kimlikMetni(k);
ok(k.from === "2025-12-12" && k.to === "2026-12-11" && k.evren === "ilk 200 (hacim)" && k.sha === "abcdef1" && k.run === "777" && !k.kirli, "kimlik: aralık + evren çıktıdan, commit + run ortamdan");
ok(/aralık: 2025-12-12 → 2026-12-11/.test(M) && /mod: günlük/.test(M) && /commit: abcdef1 · run: 777/.test(M) && /canlı bayraklar: /.test(M), "rapor başı: tarih aralığı, evren, mod, canlı bayraklar, commit ve run kimliği");
const k2 = kimlik({ ad: "X", env, now, bayraklar: [] }), M2 = kimlikMetni(k2);
ok(/aralık: — \(çıktıda yok\)/.test(M2) && /evren: —/.test(M2) && /mod: —/.test(M2) && /canlı bayraklar: yok/.test(M2), "bilinmeyen kimlik alanı açıkça '—' yazılır (sessiz eksik yok)");
ok(bayrakOzet({ acik: [{ sen: "RR3", bayrak: "minRR", deger: 3 }, { sen: "KP", bayrak: "entryClose" }] }).join() === "RR3=minRR:3,KP=entryClose:true" && bayrakOzet().length >= 1, "canlı bayraklar bot/bayraklar.json'dan (SEN=bayrak:değer)");
ok(cikardanBul("2017-01-02 ile 2026-09-11").from === "2017-01-02", "aralık 'ile' yazımından da bulunur");
const big = "x".repeat(BTR.FULL + 10), fb = fullOf(big, "9");
ok(fb.cut && fb.txt.endsWith("(run 9)") && /⚠ KESİLDİ: ilk 900000 \/ 900010/.test(fb.txt) && !fullOf("kısa  \n").cut, "sınırı aşan metin açık '⚠ KESİLDİ' notuyla kesilir (sessiz kesme yok)");
ok(sonucOf("a\nb\nSONUÇ\n✓ 3 dönem") === "SONUÇ\n✓ 3 dönem", "önizleme: SONUÇ bölümü");
{ const L = Array.from({ length: BTR.MAX }, (_, i) => ({ id: "o" + i, f: "btr_o" + i + ".json" })), m = btMerge(L, { id: "yeni" });
  ok(m.list[0].id === "yeni" && m.list.length === BTR.MAX && m.drop.length === 1 && m.drop[0].id === "o" + (BTR.MAX - 1), "indeks: yeni başa, eski çalıştırmalar korunur, sınırı aşan en eski düşer"); }
// gist: sahte API
const G = { main: { "eagle_ptr.json": { content: "{}" } }, yan: {} }, log = [];
const F = async (u, o = {}) => { const J = (b, s = 200) => ({ ok: s < 300, status: s, json: async () => b, text: async () => JSON.stringify(b) }); log.push((o.method || "GET") + " " + u);
  if (o.method === "POST") return J({ id: "yan" });
  const id = u.split("/").pop(); if (o.method === "PATCH") { const b = JSON.parse(o.body); for (const [n, v] of Object.entries(b.files)) v === null ? delete G[id][n] : (G[id][n] = v); return J({}); }
  return J({ files: G[id] }); };
let r = await btSave(k, "SONUÇ\n✓ tam metin", { now, env: { ...env, GH_GIST_TOKEN: "t", GIST_ID: "main" }, fetch: F });
const idx = JSON.parse(G.main[BTR.IDX].content), tam = JSON.parse(G.yan[r.rep.f].content);
ok(r.ok && JSON.parse(G.main["eagle_ptr.json"].content).rapor === "yan" && idx.list[0].sha === "abcdef1" && idx.list[0].run === "777" && idx.list[0].from === "2025-12-12", "gist: rapor gist'i işaretçiyle açılır, indeks ana gist'te kimlikle");
ok(tam.txt.startsWith("🧾 Kırılım") && tam.txt.includes("✓ tam metin") && !("txt" in idx.list[0]), "tam metin rapor gist'inde (kimlik başta), ana gist'e yalnız indeks");
r = await btSave(k, "ikinci", { now: new Date("2026-12-14T09:00:00Z"), env: { ...env, GH_GIST_TOKEN: "t", GIST_ID: "main" }, fetch: F });
ok(r.ok && JSON.parse(G.main[BTR.IDX].content).list.length === 2 && log.filter(l => l.startsWith("POST")).length === 1, "ikinci çalıştırma ayrı dosya, aynı rapor gist'i");
const bozuk = async u => ({ ok: false, status: 502, json: async () => ({}) });
r = await btSave(k, "x", { now, env: { ...env, GH_GIST_TOKEN: "t", GIST_ID: "main" }, fetch: bozuk });
ok(!r.ok && /okunamadı/.test(r.why), "gist okunamazsa yazılmaz, ok:false (koşucu çıkış kodu 1)");
r = await btSave(k, "x", { now, env: { GITHUB_ACTIONS: "true" }, fetch: F });
ok(!r.ok && /CI'da rapor saklanamadı/.test(r.why), "CI'da gist anahtarı yoksa hata (yerel kayıt sanılmaz)");
ok(!(await btSave(k, "  ", { env: {} })).ok, "boş rapor saklanmaz");
{ const d = mkdtempSync(tmpdir() + "/btr-") + "/", y = yerelKaydet(k, "SONUÇ\nyerel", { now, dir: d }), I = JSON.parse(readFileSync(d + "indeks.json", "utf8"));
  ok(y.ok && existsSync(d + y.rep.f) && readFileSync(d + y.rep.f, "utf8").includes("commit: abcdef1") && I.list[0].id === y.rep.id, "yerel: rapor/<id>.txt tam metin + indeks"); }
const K = readFileSync(new URL("../tools/olc-kos.mjs", import.meta.url), "utf8");
ok(/process\.exit\(1\)/.test(K) && /ÖLÇÜM HATASI: çıkış kodu/.test(K) && !/api\.telegram\.org/.test(K), "koşucu: rapor yazılamazsa ya da ölçüm hata verirse çıkış 1 · Telegram'a gitmez");
console.log(f ? `\n✗ ${f} hata` : "\n✓ ölçüm raporu testleri geçti"); process.exit(f ? 1 : 0);

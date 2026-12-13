// 🧾 ÖLÇÜM RAPORU KİMLİĞİ + TAM METİN SAKLAMA (2026-12-13, abd-bot btrapor v2 düzeni). Raporlar Telegram'a GİTMEZ.
//   • KİMLİK: her rapor başında tarih aralığı · evren · mod · canlı bayraklar · commit (+ kirli) · run. Bilinmeyen alan "—" ile AÇIK yazılır (sessiz eksik yok).
//   • TAM METİN → rapor gist'i (eagle_ptr.json → rapor; yoksa ilk kayıtta açılır) `btr_<id>.json`, her çalıştırma AYRI dosya.
//     Sınır BTR.FULL karakter; aşarsa sonuna açık "⚠ KESİLDİ" notu + run kimliği.
//   • İNDEKS → ana gist `eagle_btrapor.json`: son BTR.MAX çalıştırma (tarih · ad · kimlik · önizleme). Taşan eskinin tam metni silinir.
//     Ana gist her bot döngüsünde okunduğu için tam metin oraya yazılmaz.
//   • Yerelde (gist anahtarı yok, CI değil) → rapor/<id>.txt + rapor/indeks.json. CI'da anahtar yoksa HATA (yerel sanılmaz).
// Yazılamazsa btSave { ok:false, why } döner; tools/olc-kos.mjs çıkış kodu 1 verir (iş akışı kırmızı).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
export const BTR = { IDX: "eagle_btrapor.json", V: 2, MAX: 60, FULL: 900_000, PRE: 1500, PFX: "btr_" };
const ROOT = new URL("..", import.meta.url).pathname;
const h36 = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h.toString(36); };
export const btId = (now, run, name) => `${now.toISOString().slice(0, 19).replace(/[-:T]/g, "")}-${run || "yerel"}-${h36(name)}`;
const git = c => { try { return execSync(c, { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return ""; } };
// canlı bayraklar: bot/bayraklar.json acik → "SEN=bayrak:değer"
export function bayrakOzet(B) { try { B ??= JSON.parse(readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8")); } catch { return null; }
  return (B.acik || []).map(b => `${b.sen || "?"}=${b.bayrak}:${b.deger ?? true}`); }
// aralık / evren / mod çıktıdan bulunabilir (ölçüm aracının kendi yazdığı satır); bayrakla verilen her zaman önce gelir
export function cikardanBul(txt = "") { const t = String(txt);
  const a = t.match(/(\d{4}-\d{2}-\d{2})\s*(?:→|->|–|—|ile|\.\.)\s*(\d{4}-\d{2}-\d{2})/), e = t.match(/(?:^|\n|·)\s*evren\s*[:=]?\s*([^\n·|]{2,60})/i);
  return { from: a?.[1] || null, to: a?.[2] || null, evren: e?.[1]?.trim() || null }; }
export function kimlik({ ad, from, to, evren, mod, bayraklar, env = process.env, now = new Date(), txt = "" } = {}) {
  const c = cikardanBul(txt), sha = (env.GITHUB_SHA || git("git rev-parse HEAD")).slice(0, 7) || null;
  const kirli = env.GITHUB_SHA ? false : !!git("git status --porcelain --untracked-files=no");
  return { ad: ad || "Ölçüm", d: now.toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }), from: from || c.from, to: to || c.to, evren: evren || c.evren, mod: mod || null,
    bayraklar: bayraklar ?? bayrakOzet(), sha, kirli, run: env.GITHUB_RUN_ID || null, wf: env.GITHUB_WORKFLOW || null };
}
const yok = v => (v == null || v === "" ? "—" : v);
export const kimlikMetni = k => [`🧾 ${k.ad} · ${k.d}`,
  `aralık: ${k.from && k.to ? `${k.from} → ${k.to}` : "— (çıktıda yok)"} · evren: ${yok(k.evren)} · mod: ${yok(k.mod)}`,
  `canlı bayraklar: ${k.bayraklar == null ? "— (okunamadı)" : k.bayraklar.length ? k.bayraklar.join(", ") : "yok"}`,
  `commit: ${yok(k.sha)}${k.kirli ? " (+ commit edilmemiş değişiklik)" : ""} · run: ${k.run || "yerel"}${k.wf ? ` (${k.wf})` : ""}`].join("\n");
// tam metin: yalnız sondaki boşluk kırpılır · FULL'u aşarsa açık not
export function fullOf(txt, run = null) {
  const t = String(txt || "").replace(/\s+$/, ""), len = t.length, cut = len > BTR.FULL;
  return { txt: cut ? `${t.slice(0, BTR.FULL)}\n⚠ KESİLDİ: ilk ${BTR.FULL} / ${len} karakter (gist dosya sınırı); tam çıktı GitHub Actions kaydında${run ? ` (run ${run})` : ""}` : t, len, cut };
}
// önizleme: SONUÇ/ÖZET bölümü (yoksa son 40 dolu satır) · PRE karakter · kesilirse açık işaret
export function sonucOf(txt, max = BTR.PRE) {
  const L = String(txt || "").split("\n"), i = L.findIndex(l => /^(SONUÇ|ÖZET)/.test(l));
  const body = (i >= 0 ? L.slice(i) : L.filter(l => l.trim()).slice(-40)).join("\n").trim();
  return body.length > max ? body.slice(0, max) + "\n… (önizleme; tam metin için raporu aç)" : body;
}
// yeni rapor başa · aynı adlı eski çalıştırmalar KORUNUR · MAX'tan taşanlar drop (tam metin dosyaları silinir)
export function btMerge(list, rep, max = BTR.MAX) {
  const all = [rep, ...(Array.isArray(list) ? list : []).filter(r => r && r.id !== rep.id)];
  return { list: all.slice(0, max), drop: all.slice(max) };
}
function kayit(k, txt, now) { const name = k.ad, id = btId(now, k.run, name), full = fullOf(kimlikMetni(k) + "\n\n" + String(txt || ""), k.run);
  return { full, rep: { id, name, d: k.d, ts: now.toISOString(), from: k.from, to: k.to, evren: k.evren, mod: k.mod, bayraklar: k.bayraklar, sha: k.sha, kirli: k.kirli, run: k.run, wf: k.wf,
    len: full.len, cut: full.cut, pre: sonucOf(txt), f: `${BTR.PFX}${id}.json` } }; }
// yerel: rapor/<id>.txt + rapor/indeks.json
export function yerelKaydet(k, txt, { now = new Date(), dir = ROOT + "rapor/" } = {}) {
  if (!String(txt || "").trim()) return { ok: false, why: "rapor metni boş" };
  const { full, rep } = kayit(k, txt, now); rep.f = rep.id + ".txt";
  try { mkdirSync(dir, { recursive: true }); writeFileSync(dir + rep.f, full.txt + "\n");
    let I = { v: BTR.V, list: [] }; if (existsSync(dir + "indeks.json")) I = JSON.parse(readFileSync(dir + "indeks.json", "utf8"));
    I.list = btMerge(I.list, rep, 500).list; writeFileSync(dir + "indeks.json", JSON.stringify(I, null, 1) + "\n");
  } catch (e) { return { ok: false, why: "yerel rapor yazılamadı: " + e.message }; }
  return { ok: true, rep, yer: "rapor/" + rep.f };
}
// gist: işaretçi eagle_ptr.json (ana gist) → rapor gist'i (tam metin) · indeks ana gist'te
export async function btSave(k, txt, { now = new Date(), env = process.env, fetch: F = globalThis.fetch } = {}) {
  const T = env.GH_GIST_TOKEN, G = env.GIST_ID;
  if (!String(txt || "").trim()) return { ok: false, why: "rapor metni boş" };
  if (!T || !G) return env.GITHUB_ACTIONS ? { ok: false, why: "gist ayarlı değil (GIST_ID / GH_GIST_TOKEN): CI'da rapor saklanamadı" } : yerelKaydet(k, txt, { now });
  const H = { Authorization: "Bearer " + T, Accept: "application/vnd.github+json", "Content-Type": "application/json" }, api = "https://api.github.com/gists";
  const oku = async (id, f) => { const r = await F(`${api}/${id}`, { headers: H, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error("okuma HTTP " + r.status);
    const g = await r.json(), fo = g.files?.[f]; if (!fo) return null; let c = fo.content;
    if (fo.truncated || !c) { const rr = await F(fo.raw_url, { headers: { Authorization: "Bearer " + T }, signal: AbortSignal.timeout(30000) }); if (!rr.ok) throw new Error("raw HTTP " + rr.status); c = await rr.text(); }
    return c ? JSON.parse(c) : null; };
  const yaz = async (id, files) => { const r = await F(`${api}/${id}`, { method: "PATCH", headers: H, body: JSON.stringify({ files }), signal: AbortSignal.timeout(30000) }); return r.ok; };
  let ptr, idx; try { ptr = (await oku(G, "eagle_ptr.json")) || {}; idx = (await oku(G, BTR.IDX)) || { v: BTR.V, list: [] }; }
  catch (e) { return { ok: false, why: "ana gist okunamadı (" + e.message + "); üzerine yazılmadı" }; }
  if (!ptr.rapor) { const r = await F(api, { method: "POST", headers: H, signal: AbortSignal.timeout(30000), body: JSON.stringify({ public: false, description: "EAGLE EYE bistIQ ölçüm raporları (tam metin)", files: { "README.md": { content: "Ölçüm raporlarının tam metni. İndeks ana gist'te eagle_btrapor.json." } } }) });
    if (!r.ok) return { ok: false, why: "rapor gist'i açılamadı: HTTP " + r.status };
    ptr = { ...ptr, rapor: (await r.json()).id }; if (!(await yaz(G, { "eagle_ptr.json": { content: JSON.stringify(ptr) } }))) return { ok: false, why: "işaretçi yazılamadı" }; }
  const { full, rep } = kayit(k, txt, now);
  if (!(await yaz(ptr.rapor, { [rep.f]: { content: JSON.stringify({ v: BTR.V, ...rep, pre: undefined, txt: full.txt }) } }))) return { ok: false, why: "tam metin rapor gist'ine yazılamadı" };
  const { list, drop } = btMerge(idx.list, rep);
  if (!(await yaz(G, { [BTR.IDX]: { content: JSON.stringify({ v: BTR.V, rapor: ptr.rapor, list }) } }))) return { ok: false, why: "indeks yazılamadı (tam metin rapor gist'inde: " + rep.f + ")" };
  const old = drop.map(r => r.f).filter(Boolean);
  if (old.length && !(await yaz(ptr.rapor, Object.fromEntries(old.map(f => [f, null]))))) console.log(`⚠️ eski tam metin dosyaları silinemedi: ${old.join(", ")}`);
  return { ok: true, rep, yer: `gist ${ptr.rapor}/${rep.f}` };
}

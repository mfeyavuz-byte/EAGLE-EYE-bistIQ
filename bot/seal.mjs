// 🔒 YAYIN ŞİFRESİ (2026-12-10, ABD bot/seal.mjs ile aynı biçim; kullanıcı "bunları da yap" + "hassas onay: trade.yml PANEL_KEY eklemesi, Eagle Trader işlem kuralı değişmez"):
// açık gist'e giden kağıt hesap + site/sinyal dosyaları kullanıcının anahtarıyla (GitHub secret PANEL_KEY) şifrelenir.
// Biçim (uygulama ve site WebCrypto ile birebir çözer): JSON → gzip → AES-256-GCM (12 bayt iv, şifre metni + 16 bayt etiket) → base64.
// Anahtar: PBKDF2-SHA256(PANEL_KEY, sabit tuz, 310.000 tur). PANEL_KEY yoksa veri eskisi gibi düz yayınlanır (geçiş kırılmaz).
// Anahtar ASLA depoya/gist'e yazılmaz; uygulama/site yalnız türetilmiş anahtarı cihazda tutar (localStorage "pk").
// Okuma: şifreli dosya çözülemezse (anahtar yok/yanlış) bot READ_FAILED sayar → durum ASLA boş sanılıp sıfırlanmaz.
import { gzipSync, gunzipSync } from "node:zlib";
import { pbkdf2Sync, randomBytes, createCipheriv, createDecipheriv } from "node:crypto";

export const SEAL = { SALT: "eagle-eye-bistiq/panel/v1", ITER: 310000, FILES: new Set(["feybot_paper.json", "feybot_paper_backup.json", "eagle_signals.json"]) };
let K = null, KP = null;
const keyOf = pass => (KP === pass && K ? K : ((KP = pass), (K = pbkdf2Sync(pass, SEAL.SALT, SEAL.ITER, 32, "sha256"))));
export const sealOn = (pass = process.env.PANEL_KEY) => typeof pass === "string" && pass.length >= 8;
export const isSealed = o => !!(o && typeof o === "object" && o.enc === 1 && typeof o.ct === "string");

export function seal(obj, pass = process.env.PANEL_KEY) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", keyOf(pass), iv);
  const ct = Buffer.concat([c.update(gzipSync(Buffer.from(JSON.stringify(obj)))), c.final(), c.getAuthTag()]);
  return { enc: 1, iv: iv.toString("base64"), ct: ct.toString("base64") };
}
// Düz veri olduğu gibi döner; şifreliyse çözer; anahtar yanlış/yoksa null
export function unseal(o, pass = process.env.PANEL_KEY) {
  if (!isSealed(o)) return o ?? null;
  if (!sealOn(pass)) return null;
  try {
    const b = Buffer.from(o.ct, "base64"), d = createDecipheriv("aes-256-gcm", keyOf(pass), Buffer.from(o.iv, "base64"));
    d.setAuthTag(b.subarray(-16));
    return JSON.parse(gunzipSync(Buffer.concat([d.update(b.subarray(0, -16)), d.final()])).toString());
  } catch { return null; }
}
// gistPut dosya haritası: şifre açıksa listedeki dosyalar şifrelenir; site dosyasıyla birlikte düz, kısa durum dosyası (canlı denetim araçları anahtarsız çalışsın; pozisyon/sinyal YOK)
export function sealFiles(files, pass = process.env.PANEL_KEY) {
  if (!sealOn(pass)) return files; const out = {};
  for (const [n, f] of Object.entries(files)) {
    if (!SEAL.FILES.has(n) || !f || typeof f.content !== "string") { out[n] = f; continue; }
    let o; try { o = JSON.parse(f.content); } catch { out[n] = f; continue; }
    out[n] = { content: JSON.stringify(seal(o, pass)) };
    if (n === "eagle_signals.json") out["eagle_status.json"] = { content: JSON.stringify({ v: 1, enc: 1, ts: o.ts ?? null, ver: o.ver ?? null, scanT: o.scan?.t ?? o.scan?.ts ?? null, health: o.health ?? null, pushLast: o.pushLast ? { t: o.pushLast.t, ok: o.pushLast.ok, err: o.pushLast.err } : null }) };
  }
  return out;
}

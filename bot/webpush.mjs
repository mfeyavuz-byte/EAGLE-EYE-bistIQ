// WEB PUSH (bağımlılıksız): ana ekrana eklenmiş uygulamaya (iOS 16.4+, Android Chrome) doğrudan bildirim.
// RFC 8291 (aes128gcm şifreleme) + RFC 8292 (VAPID, ES256). Özel anahtar YALNIZ GitHub Secret'ta: VAPID_PRIVATE = JWK JSON {kty,crv,x,y,d}.
// Abonelikler uygulamadan Telegram /push komutuyla gelir (uygulama gist'e yazmaz).
import crypto from "node:crypto";

const b64u = b => Buffer.from(b).toString("base64url");
const fromB64u = s => Buffer.from(String(s), "base64url");

export function vapidKeys(jwkJson = process.env.VAPID_PRIVATE) {
  if (!jwkJson) return null;
  try { const j = typeof jwkJson === "string" ? JSON.parse(jwkJson) : jwkJson; if (!j.d || !j.x || !j.y) return null;
    return { priv: crypto.createPrivateKey({ key: { kty: "EC", crv: "P-256", x: j.x, y: j.y, d: j.d }, format: "jwk" }), pub: Buffer.concat([Buffer.from([4]), fromB64u(j.x), fromB64u(j.y)]) };
  } catch { return null; }
}

function vapidAuth(endpoint, keys, subject = "https://mfeyavuz-byte.github.io/EAGLE-EYE-bistIQ/") {
  const aud = new URL(endpoint).origin, head = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const body = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject }));
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body), { key: keys.priv, dsaEncoding: "ieee-p1363" });
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${b64u(keys.pub)}`;
}

// aes128gcm: başlık (tuz 16 · kayıt boyu 4 · anahtar boyu 1 · sunucu açık anahtarı 65) + şifreli (yük + 0x02 ayracı)
export function encrypt(payload, sub, salt = crypto.randomBytes(16), ecdh = crypto.createECDH("prime256v1")) {
  try { ecdh.getPublicKey(); } catch { ecdh.generateKeys(); }   // dışarıdan anahtar verilmediyse üret
  const asPub = ecdh.getPublicKey(), uaPub = fromB64u(sub.keys.p256dh), auth = fromB64u(sub.keys.auth), shared = ecdh.computeSecret(uaPub);
  const ikm = Buffer.from(crypto.hkdfSync("sha256", shared, auth, Buffer.concat([Buffer.from("WebPush: info\0"), uaPub, asPub]), 32));
  const cek = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
  const c = crypto.createCipheriv("aes-128-gcm", cek, nonce), enc = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPub.length]), asPub, enc]);
}

// Döner: "ok" | "gone" (abonelik bitti → silinmeli) | "err"
export async function sendPush(sub, data, keys = vapidKeys()) {
  if (!keys || !sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) return "err";
  try {
    const r = await fetch(sub.endpoint, { method: "POST", signal: AbortSignal.timeout(15000),
      headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high", Authorization: vapidAuth(sub.endpoint, keys) },
      body: encrypt(JSON.stringify(data), sub) });
    if (r.status === 404 || r.status === 410) return "gone";
    return r.ok ? "ok" : "err";
  } catch { return "err"; }
}

// Uygulamadan gelen abonelik metnini doğrula (yalnız https uç nokta ve bilinen push servisleri)
export function parseSub(txt) {
  try { const j = JSON.parse(String(txt).trim()), u = new URL(j.endpoint);
    if (u.protocol !== "https:" || !/(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.com)$/.test(u.hostname)) return null;
    if (!j.keys?.p256dh || !j.keys?.auth) return null; return { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth } };
  } catch { return null; }
}

// WEB PUSH TESTİ — ağsız: şifreli yükü RFC 8291'e göre ÇÖZÜP doğrular, VAPID imzasını doğrular. Çalıştır: node bot/webpush.test.mjs
import crypto from "node:crypto";
import { encrypt, vapidKeys, sendPush, parseSub } from "./webpush.mjs";
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const ua = crypto.createECDH("prime256v1"); ua.generateKeys(); const auth = crypto.randomBytes(16);
const sub = { endpoint: "https://web.push.apple.com/QAbc", keys: { p256dh: ua.getPublicKey().toString("base64url"), auth: auth.toString("base64url") } };
const body = encrypt('{"title":"Deneme","body":"THYAO GÜÇLÜ AL"}', sub);
// çöz (tarayıcının yaptığı)
const salt = body.subarray(0, 16), rs = body.readUInt32BE(16), idlen = body[20], asPub = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
const shared = ua.computeSecret(asPub), ikm = Buffer.from(crypto.hkdfSync("sha256", shared, auth, Buffer.concat([Buffer.from("WebPush: info\0"), ua.getPublicKey(), asPub]), 32));
const cek = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16)), nonce = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
const d = crypto.createDecipheriv("aes-128-gcm", cek, nonce); d.setAuthTag(ct.subarray(ct.length - 16)); const pt = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
ok(rs === 4096 && idlen === 65 && pt.at(-1) === 2 && pt.subarray(0, -1).toString() === '{"title":"Deneme","body":"THYAO GÜÇLÜ AL"}', "aes128gcm: tarayıcı tarafında çözülünce aynı yük (başlık/kayıt/ayraç doğru)");
const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" }), jwk = privateKey.export({ format: "jwk" }), keys = vapidKeys(JSON.stringify(jwk));
let hdr = null; globalThis.fetch = async (u, o) => { hdr = o.headers; return new Response("", { status: 201 }); };
ok(await sendPush(sub, { title: "x" }, keys) === "ok" && hdr["Content-Encoding"] === "aes128gcm", "gönderim: 201 → ok, doğru başlıklar");
const [, t] = hdr.Authorization.match(/t=([^,]+)/), [h, p, s] = t.split("."), claims = JSON.parse(Buffer.from(p, "base64url"));
ok(crypto.verify("sha256", Buffer.from(h + "." + p), { key: crypto.createPublicKey({ key: { ...jwk, d: undefined }, format: "jwk" }), dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url")) && claims.aud === "https://web.push.apple.com" && claims.exp > Date.now() / 1000, "VAPID JWT: ES256 imzası geçerli, aud = push servisi kökeni");
globalThis.fetch = async () => new Response("", { status: 410 }); ok(await sendPush(sub, { title: "x" }, keys) === "gone", "410 → abonelik bitti (silinecek)");
ok(parseSub(JSON.stringify(sub))?.endpoint === sub.endpoint && parseSub('{"endpoint":"https://evil.example.com/x","keys":{"p256dh":"a","auth":"b"}}') === null && parseSub("bozuk") === null && vapidKeys("") === null, "abonelik doğrulama: bilinmeyen servis / bozuk metin reddedilir · anahtar yoksa gönderim kapalı");
console.log(fail ? `\n❌ ${fail} BAŞARISIZ` : "\n✅ TÜM WEB PUSH TESTLERİ GEÇTİ"); process.exit(fail ? 1 : 0);

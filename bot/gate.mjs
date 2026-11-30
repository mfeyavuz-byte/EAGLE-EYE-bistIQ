// ÇALIŞMA KAPISI — GitHub'ın zamanlanmış (cron) tetikleri saatlerce gecikebiliyor
// (2026-11 ölçümü: 8–10 saat; 09:45'e kurulu tetikler 18:45–23:00'te geliyordu → bot sabah hiç çalışmıyordu).
// Bu yüzden tetiğin geldiği saate güvenilmez: her koşu İstanbul saatine bakıp kendisi karar verir.
// Çıktı: "skip" = seans dışı, hiçbir şey yapma · N = N saniye bekle, sonra taramaya başla (0 = hemen).
// Kullanım: node bot/gate.mjs [epochSaniye]   (verilmezse şimdi)
import { pathToFileURL } from "node:url";

export const OPEN = 615, CLOSE = 1080, MAX_WAIT = 315;   // dakika: 10:15 ilk tarama (seans 10:00; Yahoo ~15 dk gecikmeli → bugünün mumu otursun) · 18:00 · en çok 5¼ sa bekle

export function gate(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const v = t => p.find(x => x.type === t).value;
  if (v("weekday") === "Sat" || v("weekday") === "Sun") return "skip";
  const m = (+v("hour") % 24) * 60 + +v("minute");
  if (m >= OPEN && m < CLOSE) return 0;                                                  // seans: hemen tara
  if (m < OPEN && OPEN - m <= MAX_WAIT) return (OPEN - m) * 60 - d.getUTCSeconds();       // açılış öncesi: 10:00'ı bekle
  return "skip";
}

// GÜN SONU ÖZETİ: 18:20 İstanbul'a kalan saniye (geçtiyse 0). Yahoo BIST verisi ~15 dk gecikmeli → kapanış otursun.
export function eodWait(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const m = (+p.find(x => x.type === "hour").value % 24) * 60 + +p.find(x => x.type === "minute").value;
  return m < 1120 ? (1120 - m) * 60 - d.getUTCSeconds() : 0;   // 18:40: kapanış seansı 18:10 + Yahoo ~15 dk gecikme (2026-12-01: 18:20'de kapanış fiyatı oturmamıştı)
}
// MODEL PORTFÖY saati: Pazartesi 08:00 İstanbul. Pzt <08:00 → beklenecek saniye · Pzt 08:00–10:00 → 0 · diğer → "skip"
export function mpGate(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const v = t => p.find(x => x.type === t).value;
  if (v("weekday") !== "Mon") return "skip";
  const m = (+v("hour") % 24) * 60 + +v("minute");
  if (m < 480) return (480 - m) * 60 - d.getUTCSeconds();
  return m < OPEN ? 0 : "skip";
}

// ZİNCİR: bir sonraki işlem günü açılışına (10:15 İstanbul, Cmt/Paz atlanır) kalan saniye — seans içindeyse 0.
export function nextOpen(d = new Date()) {
  for (let k = 0; k < 8 * 96; k++) { const t = new Date(d.getTime() + k * 900e3); if (gate(t) === 0) return Math.max(0, k * 900 - 0); }
  return 7 * 86400;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv[2], d = a ? new Date(+a * 1000) : new Date();
  console.log(String(process.argv[3] === "next" ? nextOpen(d) : process.argv[3] === "mp" ? mpGate(d) : process.argv[3] === "eod" ? eodWait(d) : gate(d)));
}

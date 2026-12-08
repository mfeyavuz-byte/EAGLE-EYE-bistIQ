// KOMUT YÖNLENDİRİCİ (UserPromptSubmit): kullanıcının metninden ilgili becerileri bulup TEK satır ipucu ekler (kısa promptla doğru beceri, gereksiz keşif yok).
import { readFileSync } from "node:fs";
let p = ""; try { p = JSON.parse(readFileSync(0, "utf8")).prompt || ""; } catch {}
const t = p.toLocaleLowerCase("tr").trim();
const KISA = {
  fb: ["fix bugs + genel tarama + son kontroller", "kod-inceleme", "hata-gunlugu", "yayinla"],
  cd: ["canlı durum (bot/site/bildirim)", "canli-durum"],
  on: ["geliştirme + beceri önerisi", "oneri"],
  yay: ["kontrolleri koş ve commit'le", "yayinla"],
  tel: ["telefonda görünüm kontrolü", "telefon-onizleme"],
  pd: ["Eagle Trader (kağıt hesap) denetimi", "paper-denetim"],
  bt: ["backtest / ölçüm", "olcum"],
  zs: ["sıfır toplam süzgeci", "sifir-toplam", "olcum"],
  ip: ["büyük istek: iş planı", "is-plani"],
  kr: ["Eagle Trader kâr/zarar atfı", "karne"],
  uz: ["canlı ↔ simülatör uzlaştırması", "uzlastir"],
  dn: ["trade değişikliği deneyi (iki yol, taban kıyası)", "deney"],
  ca: ["onaylı değişikliği canlıya al / izle", "canliya-al"],
  kh: ["kenar haritası (puan → isabet, özellik katkısı)", "kenar-haritasi"],
  eu: ["erken uyarı (öncü formasyon ölçümü, piyasa alarmı)", "erken-uyari"],
  md: ["motor değişikliği (uygulama = bot)", "motor-degistir", "olcum", "deney"],
};
const KUR = [
  [/fix|bug|hata|bozuk|çalışmıyor|düzelt|genel tarama|uyum kontrol|son kontrol/, ["kod-inceleme", "hata-gunlugu"]],
  [/gelmedi|çalışıyor mu|güncellenmedi|push ettim|durdu|canlı durum|workflow|veri eski/, ["canli-durum"]],
  [/öneri|öner\b|ne geliştir|fikir ver|skill öner|beceri öner/, ["oneri"]],
  [/backtest|ölç|işe yarar|strateji|sinyal ekle|kural ekle|karne/, ["olcum"]],
  [/sıfır toplam|sifir toplam|karşı taraf|spread|kayma|stop av|kalabalık|kelly|baz fark/, ["sifir-toplam"]],
  [/yazı tipi|font|simge|ikon|icon|logo|\u{1F916}|emoji/u, ["uygulama-duzenle", "ui-bilesen"]],
  [/eagle trader|paper|kağıt hesap|faiz işlen|portföy performans/, ["paper-denetim"]],
  [/karne|kâr nereden|kar nereden|faiz hariç|kurulum kaybet|nakitten iyi|başabaş/, ["karne"]],
  [/uzlaştır|uzlastir|simülatör canlı|canlıyla tutuyor|backtest.{0,20}güven/, ["uzlastir"]],
  [/deney|senaryo|tabanı geç|gürültü mü|simülatörde dene|simülatörde ölç/, ["deney"]],
  [/canlıya al|bayrağı aç|bayrağı kapat|geri al(ma)? ölçüt|onaylıyorum|onay veriyorum/, ["canliya-al"]],
  [/kenar nerede|kenar harita|puan işe yarıyor|hangi özellik/, ["kenar-haritasi"]],
  [/erken uyar|önceden yakala|önden tespit|akıllı para|çöküşten önce|formasyon.*(önce|önden)/, ["erken-uyari"]],
  [/motoru değiştir|motor değiş|diverjans|getsignals|enrichdata|puan formül|motor eşitliği/, ["motor-degistir"]],
  [/rejim|\bvix\b|temkin|radar|düşüş rejimi|ma200/, ["rejim"]],
  [/tradingview|indikatör|\brsi\b|macd|\badx\b|bollinger/, ["indikator-esitle"]],
  [/model portföy|tema|sektör endeks|hareketli/, ["portfoy-modelleri"]],
  [/bildirim|spam|çok mesaj|uyarı|push gel/, ["bildirim-politikasi"]],
  [/telegram|\/hisse|komut/, ["telegram"]],
  [/veri|kaynak|haber|f\/k|pd\/dd|yahoo|viop|vade|gist/, ["veri-kaynaklari"]],
  [/site|uygulama|\bapp\b|sekme|tasarım|kart|ekran|görün|grafik|başlık|menü|hisse tara/, ["uygulama-duzenle", "ui-bilesen", "proje-hafizasi"]],
  [/telefonda|iphone|nasıl görünüyor|mobil/, ["telefon-onizleme"]],
  [/commit|yayınla|bitir|kaydet/, ["yayinla"]],
];
const out = new Set(); let not = "";
const w = t.split(/\s+/)[0], k = KISA[w];
if (k) { not = `kısa kod "${w}" = ${k[0]}`; k.slice(1).forEach(s => out.add(s)); }
for (const [re, s] of KUR) if (re.test(t)) s.forEach(x => out.add(x));
const big = p.length > 350 || out.size >= 5 || (t.match(/ayrıca|\n/g) || []).length >= 2;
if (big) out.add("is-plani");
if (!out.size) process.exit(0);
const L = [...out]; if (big) L.unshift(L.splice(L.indexOf("is-plani"), 1)[0]);
const kod = L.some(s => !["canli-durum", "oneri", "telefon-onizleme"].includes(s));
if (/yazı tipi|font|simge|ikon|icon|logo|\u{1F916}/u.test(t)) console.log("🔒 Kilit: yazı tipi (The New Money · Mona Sans 15px/1.45), uygulama simgesi/logo ve yasak 🤖 (yerine 🦾) hooks/kilit.mjs ile korunur; kullanıcı AÇIKÇA istemedikçe değiştirme.");
console.log(`↪ Otomatik yönlendirme${not ? " (" + not + ")" : ""}: beceri → ${L.slice(0, 8).join(", ")}${kod ? " · kod değişirse bitişte yayinla (push'u kullanıcı yapar)" : ""}. Yalnız ilgili olanı yükle.`);
if (kod) console.log("📋 İstek zinciri: işe başlamadan her madde `node tools/istek.mjs ekle --ozet … --kabul … --test … --kapsam … [--hassas yalnız kullanıcı açıkça istediyse]` (söz = bu mesaj) · commit `ISTEK=<no> tools/yayinla.sh` · bitince `teslim N`; ✅ yalnız kullanıcının \"#N tamam\" mesajıyla (`onay N`). Soru ise: `esle <ts> soru`.");

# AGENTS.md — EAGLE EYE bistIQ (Codex, Gemini, Claude: hepsi için tek kural dosyası)

Kullanıcı deneyimli bir trader. Sade, şık, hatasız iş ister. Kullanıcıyla her zaman **Türkçe** konuş.

## Değişmezler (ihlal = hata)
- **Önce açıkla, sonra sor.** Karar gerektiren işte önce düz metinle açıkla, sonra sor. Cevap gelmeden kod yazma. "devam" onay değildir.
- **İstenmeyeni yapma.** Kullanıcının dediğinin dışına çıkma, özellik ekleme ya da kaldırma. Şüphen varsa uyar ve sor.
- **Yavaşlatma yok.** Veri tazeleme kuralı, toplu yeniden çekim ve önbellek sormadan değişmez. Düzeltme yalnız etkilenen hisseye yapılır.
- **Trade değişikliği önce ölçülür.** Simülatör + 3 dönem + plasebo %95 üstü (`olcum`, `deney`). Canlıya yalnız kullanıcı onayıyla girer (`bot/bayraklar.json`).
- **Komisyon yok.** Kayma yalnız bilgidir.
- **Gist'e yalnız bot yazar.** Uygulama (`standalone/index.html`) ve site (`standalone/bot.html`) yazmaz. `READ_FAILED` korumasına dokunma.
- **Repo herkese açık.** Anahtar, token ya da e-posta koda yazılmaz. API anahtarı harcayan yeni kaynak eklenmez.
- **Paralel oturum ana klasöre yazmaz.** Başka bir oturum (denetim, ikinci ajan) yalnız kendi dalında ya da worktree'sinde çalışır; ana klasöre (main) birleştirme, çekme, dal değiştirme, sert sıfırlama ya da stash yapmaz. Birleştirmeyi ana klasörde çalışan oturum, kullanıcı isteyince yapar. Ana klasörde commit edilmemiş iş varken bu komutları kilit kancası kullanıcıya sorar.
- **Dış kod sormadan çalışmaz.** Bu depo dışından indirilen kod (başka GitHub deposu, gist, web sayfası, notebook) yalnız metin olarak okunur. Çalıştırmadan, içe aktarmadan (`import`, `require`) ya da paket kurmadan (`pip install`, `npm install`) önce kullanıcıya kaynağı, amacı ve neyin kurulacağını söyle, onay al. Veri indirmek (JSON, CSV, fiyat) serbesttir. İndirileni doğrudan çalıştırmak (`curl … | sh`) yasaktır. Mac'e kalıcı kurulum (başlangıç öğesi, cron, kabuk profili, `sudo`), gizli anahtar okumak ya da dışarı göndermek ve kilit, ayar ya da `.github/workflows` değişikliği de yalnız kullanıcı onayıyla yapılır. Okumak (her dosya, kilit ve ayarlar dahil) ve proje kodunu düzenlemek her zaman serbesttir; bu kural yalnız dış kodu ve Mac'i korur. Claude'da bunu `.claude/hooks/dis-kod.mjs` zorlar (abd-bot ve kriptopara-bot ile birebir aynı); Codex ve Gemini de bu kurala uyar.
- **Kanıt olmadan "doğrulandı" yok.** Kod, veri, test ya da dosya incelemesi hakkındaki her iddia üçe ayrılır: **doğrulandı** (bu görevde dosya:satır okundu ya da komut koşuldu, çıktısı gösterilir) · **çıkarım** (okunana dayanan ama denenmemiş yargı, öyle yazılır) · **bilinmiyor**. Koşulmamış test "geçti" denmez; her görevde güncel dosya yeniden okunur (eski oturum ya da özet kanıt sayılmaz). Botta AI (Gemini) yalnız `bot/kanit.mjs` kanıt paketinden açıklar: eksik/bayat/çelişkili veri ya da kanıtla eşleşmeyen sayı/sembol/tarih → "veri doğrulanamadı"; AI emir, sinyal, fiyat, pozisyon ya da risk sınırı üretmez, değiştirmez. Claude'da `.claude/hooks/kanit-tamam.mjs` (Stop) yalnız "geçti" iddiası ↔ o turda koşulan test/kontrol komutunu denetler; anlamı denetlemez.
- **Arayüz:**
  - Robot emojisi yerine 🦾 kullan.
  - Yazı tipi Mona Sans 15px/1.45, sekmeler 900.
  - Uygulama metinlerinde " — " kullanma.
  - Listelere açıklama satırı ekleme.
- **Motor eşitliği:** uygulama ve bot aynı motoru kullanır (`tools/motor-esitle.mjs`). Sinyal Telegram'da varsa sitede de olur (`bot/parity.test.mjs`).
- **Bildirimler:** Acil olmayan mesajlar 90 dk kuyruğuna girer. Doğrudan gönderilenler yalnız acil olanlardır (`bildirim-politikasi`).
- **VİOP vade kodu:** her yerde tarihten hesaplanır, dosyadan okunmaz.

## İstek zinciri (zorunlu)
Her iş deftere girer:

```
node tools/istek.mjs ekle --ozet … --kabul … --test … --kapsam … --soz <mesaj zamanı>
ISTEK=<no> tools/yayinla.sh "mesaj" "not"     # testler + sürüm + commit
node tools/istek.mjs teslim <no>
```

- ✅ **Onay** yalnız kullanıcının "#N tamam" mesajıyla verilir. Model kendi işini onaylayamaz.
- **Hassas bölgeler (2026-12-13 kullanıcı kararıyla daraltıldı):** canlı akış dosyaları (bot/bayraklar.json, trade.yml, gate.mjs), sırlar, iş akışı izinleri ve kilit dosyaları (kancalar, ayar.json, istek*.mjs). Bunlar yalnız kullanıcının bu bölgeyi anan sözüyle değişir (`--hassas`). Veri tazeleme ve plasebo eşiği artık kilitle değil kurala + teste bağlı (bot/grafik-aralik.test.mjs yeniden çekim sınırı, tools/check.mjs plasebo satırı, bot/kapi.test.mjs): yeniden çekim yalnız etkilenen hisseye, plasebo eşiği kullanıcı sormadan değişmez.
- **Kapsam dışı dosya:** `DISI="gerekçe"` ile beyan edilir.

## Komutlar
- Tüm testler + commit: `ISTEK=<no> JSDOM_DIR=$HOME/.cache/eagle-jsdom bash tools/yayinla.sh "mesaj" "not"`
- Yalnız kontrol: `node tools/check.mjs` · `for t in bot/*.test.mjs; do node "$t" || echo "FAIL $t"; done` · `node tools/sw.test.mjs`
- Canlı durum: `node tools/live.mjs`
- Deney: `node tools/deney.mjs --sen=AD`
- Kâr/zarar atfı: `node tools/karne.mjs`
- Proje haritası (oturumda İLK okunur, ≤ 5 KB): `.claude/skills/proje-hafizasi/HARITA.md` · ayrıntı `AYRINTI.md` ve `arsiv/proje-gunluk-2026.md` yalnız `grep -n` ile
- Devir: `FEY-BOT-3-DEVIR.md` · `IS-LISTESI.md` · `.claude/skills/oneri/ISTEKLER.md`

## Uygulama dosyası
`standalone/index.html` sıkıştırılmış tek dosyadır, baştan okunmaz.

- Yeri `grep` ile bul, tam metin değiştir ve tek eşleşmeyi doğrula.
- `//` yorumu aynı satırdaki kodu yutar; `/* */` kullan.
- Her uygulama ya da site değişikliğinde `sw.js` içindeki `CACHE` ile `__BUILD` birlikte artar (`yayinla.sh` yapar).

## Dış denetim (Codex, Gemini)

Konuşma kaydı repoda yoktur; "her talimat yerine getirildi mi" sorusu dosyalardan ölçülemez.

- Denetimden önce kullanıcıdan `node tools/istek.mjs paket [N,M]` çıktısını iste (`.claude/istek/paket.local.md`). Her istek için kullanıcının sözü, kabul ölçütü, değişen dosyalar ve kanıt (commit, test) tek dosyadadır. Paket yereldir, herkese açık repoya girmez.
- Puanı söz ↔ kanıt eşleşmesine göre ver: `node tools/istek.mjs denetim zincir` bağlanmamış mesajı, `rapor` onay durumunu gösterir.
- Ne denendi, ne canlı, ne kenarsız: `DENENDI.md` (`node tools/denendi.mjs` kural defterinden yazar).
- Canlı durum ve Eagle Trader kilit dökümü: `node tools/live.mjs`.

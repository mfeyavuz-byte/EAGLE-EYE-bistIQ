# fey-bot-3 devir notu (2026-12-06)

Önce `.claude/skills/proje-hafizasi/HARITA.md` (kısa harita, hangi özellik hangi dosyada), sonra bunu, `.claude/skills/oneri/ISTEKLER.md` (kullanıcının kalıcı kuralları) ve `IS-LISTESI.md`'nin yalnız açık maddeleri (`grep -n '^- \[ \]'`). Eski ayrıntı `arsiv/devir/FEY-BOT-2-DEVIR.md`'de, sürüm geçmişi `PROJECT.md` + `arsiv/proje-gunluk-2026.md`'de (baştan okuma, grep).

## 1. Kullanıcı
- Çok başarılı bir trader. Grafikleri ve indikatörleri senden iyi bilir.
- **Sabırsızdır.** Uzun açıklama, soru ve "ister misin?" sevmez. İşi yap, kanıtla, kısa raporla. Türkçe konuş.
- Mega mesajlar yazar (20–30 madde). Hiçbirini atlama. Sonunda madde madde kanıt tablosu ver: commit, test sayısı, ölçüm sayısı.
- "devam" demesi, listedeki kalan her şeyi bitir demektir.
- **Push'u kendisi yapar.** Sen commit'i hazırlarsın, sonda `git push` komutunu verirsin.
- Sert konuşabilir. Savunmaya geçme, işi düzelt.

## 2. Değişmez kurallar (kancalar ve check.mjs bir kısmını zorlar)
- Repo herkese açık: anahtar, token ya da e-posta koda girmez. Secret'lar yalnız GitHub Secrets'ta. "API key yakmayacağım": anahtarlı yapay zekâ özelliği önerme.
- Uygulama ve site gist'e yazmaz, yalnız bot yazar. `READ_FAILED` korumasına dokunma.
- `arsiv/standalone-yedek-v7.3` klasörüne dokunma. Başka uygulamaların verisine erişim isteme.
- Yazı tipi = ABD / The New Money (Mona Sans 15px/1.45, en çok 700 kalınlık). Kilitli, kullanıcı demeden değişmez.
- Robot emojisi yasak, yerine 🦾. `kilit.mjs` Bash komut metninde bile reddeder, komutlarda o emojiyi yazma.
- Motor ya da kural değişikliği **önce ölçülür**: 3 dönemin üçünde de maliyet sonrası pozitif olmalı. Tutmazsa canlıya girmez, olsa olsa "bilgi" olarak gösterilir.
- Sormadan temel özellik kaldırma. Son yapılanı geri alma.
- Sadelik: tekrar eden bilgi, statik kalıp uyarı, " — " (yerine ":"), "yükleniyor" yazısı, gereksiz emoji olmaz.
- Her uygulama/site değişikliğinde sürüm artar: `sw.js` CACHE = `window.__BUILD` = bot.html `SITEV`. `tools/yayinla.sh` bunu kendisi yapar.

## 3. Çalışma düzeni (token tasarrufu)
- Kancalar: `route.mjs` her mesajda ilgili becerileri bir satırla önerir. `start.mjs` açılışta canlı durumu ve push bekleyen commit sayısını yazar. `kilit.mjs` kilitleri korur. `Stop` kancası bitişte check.mjs'i çalıştırır.
- Kısa kodlar: `fb` (fix bugs), `cd` (canlı durum), `on` (öneri), `yay` (yayınla), `tel` (telefonda görünüm), `pd` (Eagle Trader denetimi), `bt` (ölçüm), `zs` (sıfır toplam), `ip` (iş planı).
- `standalone/index.html` sıkıştırılmış tek dosya (~400 KB). **Asla baştan okuma.**
  - Konumu grep ya da `ff.py` tarzı bulucuyla bul.
  - Python ile tam metin değiştir, `s.count(a)==1` doğrula.
  - Element silerken `tools/rmel.py`'deki `end_of`'u **koşuldan sonraki** konumla çağır: `cond&&` bitişinden, elementin ortasından değil.
  - IIFE çağrısının `()` kısmını da sil. Önce yedek al.
- Bash aracı `\uXXXX` kaçışını karaktere çevirir. Python içinde `chr(92)` kullan ya da dosyadan oku.
- Kod satırının ortasına `//` koyma (satırın kalanını yutar), `/* */` kullan.
- Bitiş: `JSDOM_DIR=$HOME/.cache/eagle-jsdom bash tools/yayinla.sh "mesaj" "PROJECT.md notu"`. Sözdizimi + kilitler, bot testleri, sw, duman testi (34) ve YAML kontrolünden sonra commit eder.
- Bot kodu değişirse ayrıca kuru tarama: `env -u GH_GIST_TOKEN -u GIST_ID -u TG_TOKEN -u TG_CHAT EAGLE_MODE=manual node bot/run.mjs`. "TypeError" ya da "ReferenceError" sıfır olmalı.
- Canlı durum: `node tools/live.mjs` (gist yaşları, Pages sürümü, Actions sonuçları).
- `gh` kurulu değil. Actions bilgisi için `curl api.github.com/repos/mfeyavuz-byte/EAGLE-EYE-bistIQ/actions/runs/<id>/jobs` (girişsiz adım sonuçları).

## 4. Bu oturumda öğrenilenler (kanıtlı)
- **Hisse Tara:** kararı kartla aynı hesaplar (15 dk mum + günlük üst trend). SWING/AYLIK/DİP vade sınıfı günlük mumdan gelir. 5 günlük 15 dk veride ~166 mum var, MA200 oluşmaz; eski AYLIK filtresi boş karşılaştırmayla geçiyordu. Sekme adı "GÜN İÇİ".
- **Eagle Trader risk:** risk %1,5 ve %2, düşüşte tam risk, +2 pozisyon ve kısa vade 12 ayda iki ayrı sırayla simüle edildi. Hiçbiri son dönemde iki sırada birden tabanı geçmedi, canlı ayar aynı kaldı. Simülatörde `cfg.risk/defMult/posAdd` var. Kurulum bazında: counter +, dip ve trend −. Sonraki aday bu (ONERILER #4).
- **Kaynak ölçümü (Backtest sekmesi):** tek tutarlı kural "MCP aşırı satım AL" (5/10 gün +%1,55 / +%2,15, 3 dönem ✓). Hisse Tara 15 dk, diğer MCP kuralları ve Eagle günlük motorda kenar yok.
- **XU030 "Ani dönüş"** (5 dk, ≥1,5 ATR) tutarlı tek kısa vade kuralı.
- **Kısa vadeli dönüş kutusu** (TRALT tipi): 10 gün +%0,20, 3 dönem ✓. Karar değiştirmez.
- **CI "Kontrol" kırmızıydı:** duman testi ağ beklemesi yüzünden. Bekleme 25 sn oldu, CI'da 1 kez tekrar ekledi. Yerelde de bir kez düştü, tekrarda geçti: ağ kaynaklı.
- **Kripto bu repodan tamamen çıktı.** kriptoIQ yalnız `~/Desktop/abd-bot/panel/kripto/`. Uygulamadaki ölü kripto sayfaları da silindi.
- Gizlilik denetimi temiz: dosyalarda ve tüm git geçmişinde anahtar ya da e-posta yok. Repo Pages için public kalmalı.

## 5. Açık işler / sıradaki adaylar
Ayrıntı `ONERILER.md`'de. Hepsi önce `olcum`'dan geçer:
1. MCP aşırı satım AL'ı Hisse Tara'ya rozet olarak ekle (ölçüm hazır).
2. Açılışın ilk 15 dk'sında ve kapanış seansında yeni giriş yasağı (sıfır toplam).
3. Kalabalık işlem cezası.
4. Kurulum bazlı Kelly/2 pozisyon boyu.
5. Kısa vadeli dönüşü Telegram'da kuyruk satırı olarak göster.
- Varant sekmesi ve VİOP pay vadeli grafikleri öneri aşamasında. Kullanıcı isterse yapılır.

## 6. Beceri geliştirmeleri: YAPILDI (2026-12-06)
`tools/cerrah.py` (uygulama-duzenle) · `tools/olc-sablon.mjs` (olcum) · check.mjs geri gelme kilidi (kripto, DAY TRADE) · is-plani kalıcılık kuralı · hata-gunlugu zorunlu adımları + kod-inceleme'ye 3 kök neden · live.mjs BOT satırı (son tarama/komut/bildirim). Aşağıdaki liste tarihçe:
- **hata-gunlugu'nu gerçekten kullan.** Her düzeltmede kök nedeni tek satırla kod-inceleme listesine yaz. Mümkünse `tools/check.mjs`'e kilit ekle. Bu oturumun kilitleri: " — ", kaldırılan öğeler, sürüm damgası, alt bilgi.
- **`tools/rep.py` + `rmel.py`'yi tek "cerrah" araca birleştir:** sil, değiştir, ekle; sayım doğrulaması; otomatik yedek; `node --check`. Bu oturumda iki kez yanlış sınırda kesim oldu (element ortası, IIFE `()`). Araç bunu kendisi engellemeli.
- **`olcum` becerisine hazır şablon betik ekle.** `bot/src-backtest.mjs` kalıbı: 3 dönem, XU100'e göre fazla getiri, `ok` bayrağı. Yeni kural 20 satırda ölçülsün.
- **Duman testine "kaldırılan özellik geri gelmesin" testleri ekle:** kripto sayfası, varant hesaplayıcı, saat. Ağa bağlı kontroller için tek ortak bekleme süresi.
- **`is-plani`:** mega mesajı ilk mesajda IS-LISTESI'ne yaz, her commit'te işaretle. Özet sonrası kaybolmasın.
- **`canli-durum`:** `live.mjs`'e Telegram son mesaj zamanını ve push bildirim cihaz sayısını ekle (gist'te varsa).
- Kancalar zaten kısa; yeni beceri eklersen `route.mjs` KUR listesine bir satır ve CLAUDE.md'ye bir satır ekle.

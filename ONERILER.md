# EAGLE EYE bistIQ: Beceriler + Öneriler (2026-12-06)

## 1. Beceri listesi (19) · `.claude/skills/`
| Beceri | Ne zaman | Kısa kod |
|---|---|---|
| is-plani | Çok maddeli / büyük istek: IS-LISTESI.md, sırayla bitir, kanıt tablosu | ip |
| kod-inceleme | fix bugs, genel tarama, commit öncesi kontrol | fb |
| hata-gunlugu | Her düzeltmeden sonra: kök neden → kontrol listesi + check.mjs kilidi | fb |
| yayinla | Sürüm (sw CACHE = __BUILD = SITEV) + tüm testler + commit; push'u sen yaparsın | yay |
| uygulama-duzenle | Sıkıştırılmış tek dosya uygulama/site: grep + tam metin değiştirme | |
| ui-bilesen | Kart, satır, sekme, rozet, renk ve yazı tipi kalıpları | |
| proje-hafizasi | HARITA.md: özellik → dosya/fonksiyon (keşif yok, token tasarrufu) | |
| telefon-onizleme | Telefon boyutunda açıp ekran görüntüsüyle doğrulama | tel |
| canli-durum | "Bot çalışıyor mu, mesaj gelmedi": `node tools/live.mjs` | cd |
| olcum | Yeni kural: 3 dönem, maliyet sonrası +; değilse "bilgi" | bt |
| sifir-toplam | Karşı taraf, spread/kayma, stop avı, kalabalık işlem, Kelly | zs |
| rejim | XU100 / MA200, genişlik, VIX, temkin notları | |
| paper-denetim | Eagle Trader: işlem, faiz, XU100'e göre fark | pd |
| portfoy-modelleri | Model portföy, TEMALAR, sektör endeksleri | |
| indikator-esitle | RSI/MACD/ADX/Bollinger TradingView ile birebir | |
| telegram | Mesaj şablonu, komutlar | |
| bildirim-politikasi | Spam yok, acil/kuyruk ayrımı | |
| veri-kaynaklari | Yahoo/TV/gist, VİOP vade/teminat kuralları | |
| oneri | Bu liste; ISTEKLER.md (kalıcı kuralların) | on |

**Kancalar** (`.claude/hooks/`): `route.mjs` mesajındaki kelimeden ve kısa koddan doğru beceriyi seçer. `start.mjs` oturum açılınca canlı durumu ve push bekleyen commitleri tek satırda verir. `kilit.mjs` ise robot emojisini reddeder (🦾 kullanılır), yedek klasörü korur, yazı tipine ya da simgeye dokunan her düzenlemede sana sorar. `Stop` kancası her bitişte check.mjs'i çalıştırır.

## 2. Bugün eklenen beceri ve araçlar
- Yeni beceriler: is-plani, hata-gunlugu, canli-durum, telefon-onizleme, indikator-esitle, rejim, paper-denetim, telegram, portfoy-modelleri, sifir-toplam, oneri (+ISTEKLER.md), proje-hafizasi (+HARITA.md), ui-bilesen.
- Yeni araçlar ve kilitler: `tools/live.mjs`, üç kanca, CLAUDE.md'de beceri haritası ve kısa kodlar.
- Hisse Tara ile kart AYNI hesabı kullanır: 15 dk karar, vade sınıfı günlükten.
- Backtest sekmesi Hisse Tara, MCP ve Eagle'ı ayrı ölçer.

## 3. Öneriler (önce en iyi 5)
1. **MCP aşırı satım AL'ı Hisse Tara'ya rozet olarak ekle.** Kaynak ölçümünde tek tutarlı kural bu: 5/10 gün ortalaması +%1,55 / +%2,15, 3 dönemde de ✓. Ölçüm hazır; yalnız gösterim kaldı.
2. **Sıfır toplam süzgeci: açılış ilk 15 dk ve kapanış seansında yeni giriş yok.** Kayma/spread en yüksek o anlarda. `olcum` ile 15 dk veride ölçülmeli.
3. **Kalabalık işlem cezası.** Hacmi 20 günlük ortalamanın 3 katından fazla olan ve ilk 200'de üst üste 3 gün kalan hissede güveni düşür; karşı tarafta dağıtım olabilir. Önce ölç.
4. **Kelly/2 ile pozisyon boyu.** Eagle Trader'da kurulum başına isabet ve ödül/risk verisi var: dip ve trend kurulumları negatif, counter kurulumu pozitif. Kurulum bazlı boyut 12 ay simülasyonunda ölçülmeli. Bugün sabit risk artışı (%1,5 / %2) iki yolda tutmadı.
5. **Kısa vadeli dönüş (TRALT tipi) Telegram'a "bilgi" satırı olarak eklensin.** Karar değiştirmez, 10 gün ufkunda 3 dönem ✓. `bildirim-politikasi` gereği kuyruğa girer, ayrı mesaj olmaz.

**Diğerleri**
- **Varant sekmesi:** hesaplayıcı gizli. Varant ayrı bir sekme olursa şunlar olmalı: dayanak hisse sinyaliyle eşleşen varantlar, kaldıraç, vadeye kalan gün, örtük oynaklık ile 20 günlük gerçekleşen oynaklık farkı (VRP). Veri kaynağı önce `veri-kaynaklari` ile doğrulanmalı.
- **VİOP pay vadeli grafikleri:** TradingView'de `BIST:<KOD><ay><yıl>` sembolleri var. Yakın vadenin 15 dk grafiği ve spot ile baz farkı tek satırda gösterilebilir (`sifir-toplam`: baz anormalliği).
- **Oyun teorisi:** stop seviyesini yuvarlak sayıya ve önceki dip/tepenin hemen altına koyma; 0,3 ATR kaydır. Ölçülebilir; stop avı süzgeci olarak denenebilir.
- **Özkent / Çevik tarzı yorumlar:** bir analistin söylediği kural yazıya dökülür (giriş, çıkış, ufuk) ve `olcum`'dan geçer. Tutarsa "ölçümde tutarlı" etiketiyle girer, tutmazsa girmez.
- **Video fikirleri (uygulamayı tanıtmak için):** "15 dk karar + günlük vade nasıl çalışır", "Backtest sekmesini okumak", "Eagle Trader neden işlem açmadı (rejim)". Her biri 60 sn ekran kaydı olabilir.
- **Süreç:** hata günlüğündeki her kök neden için check.mjs kilidi yazılsın (bugün ' — ', kaldırılan öğeler ve sürüm damgası kilitlendi).

## 4. Yeni oturuma geçiş: görüşüm
Bu oturum çok uzadı ve bağlam iki kez özetlendi. Yeni oturum **daha hızlı ve daha ucuz olur**, bir şey de kaybolmaz:
- Her şey repoda: CLAUDE.md (beceri haritası), IS-LISTESI.md (açık ve kapalı işler), `.claude/skills/oneri/ISTEKLER.md` (kalıcı kuralların), `.claude/skills/proje-hafizasi/HARITA.md` (kod haritası), PROJECT.md (sürüm notları), `FEY-BOT-2-DEVIR.md`.
- `start.mjs` kancası açılışta canlı durumu ve bekleyen push'u yazar, okunacak dosyaları hatırlatır. Hafıza dosyaları (`~/.claude/.../memory`) yeni oturuma otomatik yüklenir.
- Öneri: önce iki `git push` komutunu çalıştır, sonra yeni oturumu aç ve "cd" yaz (canlı durum). Ardından işini yaz.

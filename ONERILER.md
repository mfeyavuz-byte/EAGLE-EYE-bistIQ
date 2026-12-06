# EAGLE EYE bistIQ: taze göz önerileri (2026-12-06)

Bu liste kod okumaya ve gist'teki canlı verilere dayanıyor: `feybot_paper.json` ve `eagle_backtest.json`.
Önceki liste (beceri tablosu ve ilk 5) git'te duruyor: `a0f9783`.

## Önce rakamlar: Eagle Trader'ın kârı nereden geliyor?

| | Canlı (18 Haz – 4 Ara) | Backtest (12 ay, saatlik) |
|---|---|---|
| Toplam | 500.000 → 560.731 (+%12,1) | +%52,7 (XU100 −%1,35) |
| Nakit faizi | +69.177 | +200.385 (kârın %76'sı) |
| İşlem kâr/zararı | **−8.353** | +63.305 |
| trend | 12 işlem, 1 kazanan, −18.090 | 57 işlem, −9.911 |
| dip | 12 işlem, 1 kazanan, −4.376 | 21 işlem, −11.023 |
| counter | 7 işlem, 0 kazanan, −11.899 | 45 işlem, **+81.720** |
| Başabaş (BE) çıkışı | 2 işlem; ALBRK −%5,46, A1CAP −%4,91 | 73 işlem, −25.026 |

**Sonuç:** Canlıda tüm getiri faizden geliyor. Kurulumlu 31 işlemde yalnız 2 kazanan var. Backtest'te de trend ve dip kurulumları zarar ediyor; kârın tamamı counter kurulumundan geliyor. Ayrıca 3 Eylül ile 23 Kasım arasında hiç yeni pozisyon açılmamış.

## En iyi 5

1. **Eagle Trader'da trend ve dip kurulumlarını kapat.** Yalnız counter, VİOP ve kısa vade kalsın.
   - **Neden:** İki kurulum da hem canlıda hem backtest'te negatif.
   - **Nasıl ölçülür:** `portfolio-sim.mjs`'e `cfg.setups` beyaz listesi eklenir, 12 ay ve iki yol (saatlik/günlük) koşulur. Test döneminde iki yolda da bugünkü ayarı geçerse canlıya alınır.
2. **"Faiz hariç işlem getirisi" her yerde ayrı satır olsun.** Uygulama, site, Telegram ve Backtest sekmesi.
   - **Neden:** XU100 kıyası bugün faizle şişiyor. Örneğin backtest'teki +%54 farkın 39 puanı faiz. Gerçek alfa yalnız işlem kâr/zararıdır.
   - **Nasıl ölçülür:** Ölçüm gerekmiyor, muhasebe ayrımı. Kıyas ölçütü "XU100 + mevduat" olur.
3. **Başabaş seviyesi giriş + maliyet olsun (~%0,3) ve etiketi doğru yazsın.**
   - **Neden:** Bugün "Başabaş (kâr korundu)" yazıp −%5,46'da kapatabiliyor. Fiyat tarama aralığında stopun altına sarkınca o anki fiyattan çıkıyor. Tam girişte çıkış da maliyet yüzünden zaten zarar: backtest'te 73 BE çıkışı −25 bin.
   - **Nasıl ölçülür:** `beR` / BE ofseti simülatörde denenir. Etiket, gerçek kâr/zarar negatifse "Stop (başabaş seviyesi)" olur.
4. **Ölçüm yöntemine plasebo tabanı, çoklu test ve hayatta kalma notu eklensin** (`olcum` becerisi).
   - **Neden:** Kenarı olmayan bir kuralın 3 dönemde de pozitif çıkma şansı ~%12,5. Onlarca kural denendiği için tesadüfen geçen kural kaçınılmaz. Ayrıca 5 yıllık testler bugünkü BIST 100 listesiyle yapılıyor; endeksten düşen hisseler testte yok.
   - **Nasıl ölçülür:** Her kural, aynı tutma süreli rastgele girişlerin (1000 tekrar) %95 üstünde olmalı. Rapor kaç kural denendiğini de yazar.
5. **check.mjs'e motor eşitlik kilidi.** `bot/engine.mjs` ve `standalone/index.html` aynı motoru taşımalı (kripto artık abd-bot `panel/kripto/`de).
   - **Neden:** Bugün üçü birebir aynı, ama bunu koruyan bir kilit yok. Uygulamada değişen bir eşik sessizce botla ayrışabilir; K2 hatası da (Hisse Tara ≠ kart) bu türdendi.
   - **Nasıl ölçülür:** Kilit; `getSignals`, `enrichData` ve `getHigherTrend` gövdeleri birebir aynı değilse commit'i durdurur.

## Motor / bot
- **3 Eylül – 23 Kasım arası işlem yok denetimi.** Sebep rejim mi (düşüşte en fazla 2 pozisyon ve yalnız dip), yoksa cron gecikmesi mi? `paper-denetim` ile gün gün ayrılmalı. Bot durduysa canlı karne o dönemi kapsamıyor.
- **Kurulum sigortası.** Bir kurulum son 20 işlemde kâr faktörü < 1 ise otomatik "izleme"ye alınsın: sinyal görünür, kağıt hesap işlem açmaz. Counter canlıda 7/0; örnek küçük ama izlenmeli. Ölçüm: simülatörde kural açık/kapalı.
- **BIST tatil takvimi.** `gate.mjs` yalnız hafta sonunu biliyor. VİOP vadesinde "tatiller hariç tutulmaz" notu var; ay sonu bir bayrama denk gelirse vade günü yanlış hesaplanır. Arife günleri yarım gün olduğu için gün sonu özeti ve vade saatini de etkiler. Tek dosyada `holidays` listesi, gate ve VİOP ortak kullanır.
- **Stop dolumu gerçekçiliği.** Backtest'te stop, stop fiyatından mı, yoksa boşluklu açılışta açılış fiyatından mı doluyor, kontrol edilmeli. Canlı −%12'lik SL'ler (PSGYO, ANELE, SMRTG) %8 tavanından önceye ait, ama boşluk riski sürüyor.

## Uygulama
- **Eagle Trader'da kurulum karnesi.** Her kurulum için tek satır: işlem sayısı, isabet, kâr faktörü, faiz hariç ₺. Tablo yukarıdaki gibi.
- **Backtest sekmesinde canlı ve backtest yan yana.** Aynı kurulumun canlı sonucu backtest'ten belirgin kötüyse "sapma" rozeti gösterilsin; bu aşırı uyum (overfit) uyarısıdır.

## Site
- Aynı iki satır: faiz hariç getiri ve canlı/backtest sapması. Kağıt hesap kıyası "XU100 + mevduat" olsun.

## Telegram
- **Haftalık karne:** Cuma gün sonu özetine tek satır, ayrı mesaj değil (`bildirim-politikasi`). Satır: haftanın işlem kâr/zararı (faiz hariç), en iyi ve en kötü kurulum.

## Beceri / süreç
- **Yeni beceri `karne`:** "Eagle Trader neden kazanıyor/kaybediyor" sorusu için tek komut. Kâr/zararı faiz, kurulum ve çıkış türüne böler; canlıyı backtest'le kıyaslar. Bugün bu hesabı elle yaptım; araç olursa her hafta 1 dakika sürer.
- **`olcum` güncellemesi:** plasebo tabanı, denenen kural sayısı, hayatta kalma notu (madde 4).
- **`veri-kaynaklari` içine BIST tatil listesi:** her yıl başında bir kez güncellenir.
- **Önceki listeden açık kalanlar:** MCP aşırı satım rozeti, açılış/kapanış giriş süzgeci, kalabalık işlem cezası, Kelly/2 boyutlama. Bu dördü 1. maddeden sonra yeniden ölçülmeli, çünkü kurulum karışımı değişince sonuçları da değişir.

# Site sadeleştirme önerileri (2026-12-11, UYGULANDI: 1–4, 6–11 · 5 kısmen: satırlar zaten ortak lvl() biçiminde)

**Bugün:** 11 vade sekmesi × 29 bölüm. Aynı bölüm birden çok sekmede çıkıyor (MA20 limit 5 sekmede). Kenarı ölçülmüş bölümle "yalnız bilgi" bölümü aynı ağırlıkta görünüyor.
**Amaç:** daha az sekme, her bölümün değeri tek bakışta, tekrar yok. Alım-satım kuralı değişmez, yalnız düzen.

## Bot sinyalleri sekmesi (AL/SAT ve vade sekmeleri)
1. **Sekme sayısı 11 → 5:**
   - **Bugün:** açılış öncesi, gün içi, 2–3 gün
   - **Swing:** haftalık, 2 hafta
   - **Uzun:** aylık, 3 aylık, model portföy, 52H Zirve 10
   - **Piyasa:** piyasa, VİOP, metaller, sektörler
   - **Sistem:** backtest, sağlık, karne, ölçümler
   - "Tümü" kalkar. Her bölüm yalnız bir sekmede durur.
2. **Kenar rozeti:** her bölüm başlığının yanında DENENDI.md'den gelen tek işaret olur:
   - ✓ kenar (ölçüldü)
   - ≈ belirsiz
   - ⓘ bilgi (kenar yok)

   Satırlara gerekçe yazısı eklenmez, puan yeter.
3. **Bilgi bölümleri katlanır:** kenarı olmayanlar (Elliott, VİOP endeks yönü, Borsa MCP) başlık olarak durur, dokununca açılır. MCP sunucusu kapalıyken bölüm hiç gösterilmez.
4. **AL/SAT içi sıra:**
   - AL
   - ⏫ Bugün AL verildi
   - ⛔ Kaçın
   - ⚡ Boşluk dolumu (katlı, bilgi)

   SAT sağ sütunda aynı kalır.
5. **Tek satır biçimi:** sembol · puan · fiyat → hedef / stop. Bugün bölümler arasında farklı.

## Sitenin kalanı
6. **Kaçın tek bölüm:** "Uzak dur" (gün ≤ −%4), "⛔ Kaçın" (52H zirveden uzak) ve "Risk radarı" tek bölümde, üç alt başlıkla.
7. **Sektörler tek bölüm:** sektör endeksleri, ısı haritası ve temalar.
8. **Takvim tek bölüm:** takvim ve bilanço haftası.
9. **Ölçüm tek bölüm:** strateji ligi, kaynaklara göre, karne, backtest, ölçümler. Başta DENENDI vade özeti tablosu olur (kısa / orta / uzun: kenar var, yok).
10. **EAGLE TRADER başı:** tek satırda kilit durumu, nakde karşı ve son işlem tarihi. Ardından açık pozisyonlar ve son işlemler. "19 gün işlem yok" gibi durum en üstte görünür.
11. **Bayat veri:** her bölümde veri yaşı yalnız eşiği aşınca yazılır (ör. "3 sa önce"). Normal durumda yazı yok.

**Sonuç:** 29 bölüm ~17 bölüme, 11 sekme 5 sekmeye iner. Uygulanırsa sw/__BUILD artar, duman testi ve önizlemeyle telefon görünümü doğrulanır.

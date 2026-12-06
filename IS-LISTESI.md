# İş listesi — 2026-12-06 (3. istek)

## Kritik
- [x] K1. Uygulamanın en üstü / en altı görünmüyor → çöz + kancala
- [x] K2. Hisse Tara'da AL → kartta farklı sinyal → çöz (motor hatası kontrolü)
- [x] K3. Portföy Performansı grafiği: günlük faiz her güne işlensin
- [x] K4. Yazı tipi ABD (The New Money) ile birebir + kancala
- [x] K5. F/K, PD/DD görünmüyor → düzelt
- [x] K6. Push sonrası kapat-aç → anında son görünüm
- [x] K7. Açılış/grafik eskisinden hızlı

## Ana sayfa / hisse ekranı
- [x] H1. "100 hisse · alfabetik…" yazısı kalksın · Favoriler BIST 100 yanında sekme, çalışsın, düzenlenebilsin
- [x] H2. Hisse logosu + ad puntosu büyük · BJKAS/GSRAY güncel logo
- [x] H3. Grafik kartında fiyat/değişim tekrarı kalksın · ORB satırı kalksın · seans 09:55–18:10
- [x] H4. CANLI/RSI/ADX… çubuğu teknik sinyallere · öneri kutusu sadeleşsin · teknik sinyallerde AL/SAT tekrarı yok
- [x] H5. "GİRİŞ ZAMANI" puntosu büyük · " — " tireleri ":" / "," · Zarar durdur/hedef alt yazıları kalksın
- [x] H6. OYNAKLIK (ATR) yerine endekse göre beta
- [x] H7. Varant/opsiyon hesapla düğmeleri kalksın (varant sekmesi önerisi)
- [x] H8. Sabit "🐻 Endeks düşüş rejiminde" kalıbı kalksın (dinamik)
- [x] H9. Alt bilgi: "Bu uygulamada yer alan bilgiler, yatırım tavsiyesi değildir." + logo renkleri
- [x] H10. Sağ üst saat kalksın, yenile düğmesi kalsın (mobilde küçük) · bildirim simgesi ABD gibi · 🤖 hiçbir yerde
- [x] H11. Tarayıcı başlığı "EAGLE EYE: bistIQ" · evren dışı hisse hızlı açılış

## Hisse Tara / MCP
- [x] T1. HİSSE KARŞILAŞTIR, AI önerisi, "BIST 200+ · Güven ≥ %50", "Tüm sinyaller…", MCP/Borsa MCP atıfları kalksın
- [x] T2. Alt sekme başlıkları BÜYÜK HARF · satırda yalnız sembol, ad, güven % · AL yeşil / SAT kırmızı zemin, ateş vb. emoji yok
- [x] T3. MCP haftalık/aylık tarama hazır değil → düzelt · "Farklı filtre dene."
- [x] T4. Üst bant yalnız hacimce ilk 200

## PİYASA / VİOP / Site
- [x] P1. XU030 kutuları sadeleşsin, beklenen hareket aralıkları kalksın
- [x] P2. VİOP: dipnot yazıları kalksın · metal grafiği açılsın · hisse VİOP içinde açılsın + geri
- [x] P3. XAU → Altın/USD, XAG → Gümüş/USD (VİOP hariç), grafik + motor
- [x] P4. Sitede "VIX · Tarama · Bot sürümü…" satırı kalksın · TEMALAR sektör grafikleri + hisseler · yükselen/düşen/hacim tıklanabilir
- [x] P5. Eagle Trader 🆚 satırı gün sonu kendiliğinden güncel · ölçüm ifadeleri yeni BACKTEST sekmesine

## Motor / bot
- [x] M1. Kısa vadeli dönüş tespiti (TRALT örneği) — ölçerek
- [x] M2. Eagle Trader günlük/kısa vade + daha fazla risk: ölçüldü (12 ay, iki yol), hiçbiri test döneminde tabanı iki yolda da geçmedi → canlı ayar DEĞİŞMEDİ
- [x] M3. Kripto → abd-bot kopyası

## Beceri / süreç / rapor
- [x] S1. ABD becerileri + kancaları (is-plani, oneri+ISTEKLER, proje-hafizasi, hata-gunlugu, canli-durum, ui-bilesen, telefon-onizleme, yönlendirici, oturum başı)
- [x] S2. GitHub gizlilik / erişim denetimi: izlenen dosyalar + tüm git geçmişi temiz (anahtar/token/e-posta yok), secret'lar yalnız GitHub Secrets; repo Pages için public kalmalı
- [x] S3. Fix bugs · genel tarama: CI "Kontrol" kırmızıydı (duman testi ağ beklemesi) → düzeltildi; kuru bot taraması 0 hata; YAML temiz; Hisse Tara AYLIK/SWING hatası düzeltildi
- [x] S4. Birleşik öneri + beceri listesi: ONERILER.md (yan panelde)

## 4. istek (2026-12-06)
- [x] Hisse Tara: DAY TRADE → GÜN İÇİ
- [x] 15 dk teyidi: AYLIK bozuktu (15 dk MA200 yok), SWING şişkindi → vade sınıfı günlük mumdan, karar 15 dk
- [x] Kancalar (route/start/kilit) + tools/live.mjs + HARITA/ISTEKLER (yeni oturum geçişi)
- [x] CI duman testi ağ kaynaklı düşüş → 1 kez tekrar

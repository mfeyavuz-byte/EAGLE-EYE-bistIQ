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

## 5. istek (2026-12-06, fey-bot-3) · kural: trade mantığı ölçülmeden değişmez; ölçüm iki yolda (normal + ters) tabanı geçmezse canlıya girmez, sorulur
- [x] Ö0. Önceki oturumların devir dosyası bulundu ve okundu: FEY-BOT-3-DEVIR.md (+ arsiv/devir/FEY-BOT-2-DEVIR.md, hafıza notları)
- [x] A1. BIST tatil takvimi: gate (seans kapısı), gün sonu saati (arife yarım gün), VİOP vade günü → bot/tatil.json (2026 + 2027 taslak), gate/eod/VİOP vade/özet; uygulamada _TATIL + check kilidi
- [x] A2. Cron güvenilirliği: yalnız otomasyonu/motoru/siteyi/push'u bozmayacağı kesinse → DEĞİŞİKLİK YOK: 30 Kasım zincir düzeltmesinden beri 100 koşuda >20 dk boşluk yok; dış tetikleyici token'ı dışarı taşırdı
- [x] A3. Motor eşitlik kilidi (bot/engine.mjs = uygulama motoru), site hızını düşürmeden → check.mjs kilidi (motor gövdesi birebir), çalışma anına maliyeti 0
- [x] A4. Hayatta kalma yanlılığı: simülatörde gün gün geçmiş evren (canlıdaki kural: 20 gün ort. hacim ilk 200, 616 hisseden) → simülatör + src-backtest + olc-sablon varsayılan geçmiş evren (--evren=sabit eski hal); B: +%52,74 → +%45,44
- [x] A5. Canlı ↔ simülatör uzlaştırması (araç + beceri `uzlastir`) → tools/uzlastir.mjs: 36 canlı / 37 sim poz, eşleşen 0 (seçim farklı, istatistik benzer: ikisi de zararda); Eyl–Kas boşluğu simde de var (rejim, cron değil)
- [x] A6. Plasebo tabanı + kural sayımı (ölçüm aracı; trade mantığına dokunmaz) → plasebo (sim 1000, src/olc 500), bot/kural-defteri.json (54 + 80 kural×ufuk)
- [x] S1. Sinyal motoru: diverjans pivot tabanlı (ölçerek) → ÖLÇÜLDÜ, UYGULANMADI (sorulacak): sinyal düzeyinde kenar yok; simde B +%53,78/+%49,47 ama ters yol test %15,66 < %15,95
- [x] S2. Sinyal motoru: sabit "1:1.3" R:R yerine gerçek değer → riskReward "1:"+hedef (uygulama + bot)
- [x] S3. "Güven" adı → "Puan" (uygulama, site, Telegram) → uygulama, site, Telegram metinleri "puan"
- [x] S4. Puan → ölçülmüş isabet tablosu (ölçüm + Backtest sekmesinde gösterim; trade mantığı aynı) → src-backtest "Puan → ölçülmüş isabet": AL puanı isabeti artırmıyor (hiçbir dilim +), SAT 60+ tutarlı
- [x] E1. Başabaş: seviye giriş + maliyet, gerçek sonucu yazan etiket, ekleme (pyramiding) sonrası doğru etiket → etiket canlıda ("Başabaş stopu: fiyat stopun altından geçti"); giriş+maliyet (BC) ÖLÇÜLDÜ: ters yolda B'nin altında → kapalı
- [x] E2. Yarım kâr satışı ayrı işlem sayılmasın (kurulum istatistiği / duraklatma) → bot/atif.mjs mergeTrades; raporlama birleşik (perfStats). Duraklatma/çarpanda birleşik (MS) ÖLÇÜLDÜ: iki yolda kötü → kapalı
- [x] E3. Risk çarpanı ortalama R ile (küçük örnekte sıfıra çekilerek) → riskMultR (k=10 sıfıra çekme); ÖLÇÜLDÜ (RR): ters yolda kötü → kapalı
- [x] E4. Kart stopu (1×ATR) ↔ Eagle stopu (2×ATR): ölç, raporla, sormadan değiştirme → KS: normal +%73,68 ama ters yol +%16,04 (PF 0,31) → yola bağlı, alınmadı
- [x] E5. Skordan rr + upside çıkarılmış hali simülatörde karşılaştır (canlı değişmez) → NS: normal %42,69 < B, ters %45,80 > B → karışık, alınmadı
- [x] E6. `feat` alanlarının ölçülmüş katkısı (ölçüm aracı) → featKarne + sim --feat + karne: puan üst dilimi R −0,07 (alt +0,20); er ve kırılım üst dilimi en iyi
- [x] E7. Faiz engeli: simülatörde ortalama pozisyon, tutma süresi, işlem başı beklenti kesinleşsin → simde kesinleşti: ort. poz 45.106₺ × 6,3 gün, işlem 311₺ − faiz engeli 396₺ = −86₺/poz
- [x] E8. Eagle motorun "bekle" uyarısını özümsesin (geri çekilme / tepki bekle), dipten ani dönüşleri kaçırmadan; ölçerek → WH (bekle → 0,5 ATR altına limit, dip hemen alır): +%51,64 / +%50,80, DD düştü; ters test %15,82 ≈ %15,95 → onay bekliyor, kapalı
- [x] B1. Beceri `karne` (K/Z: faiz · kurulum · çıkış; yarım satışlar birleşik) → tools/karne.mjs + beceri (kısa kod kr)
- [x] B2. Beceri `uzlastir` (A5) → tools/uzlastir.mjs + beceri (kısa kod uz)
- [x] B3. `olcum` güncellemesi: plasebo tabanı, kural sayımı, faiz engeli, hayatta kalma notu → olcum SKILL yeniden yazıldı

## 6. istek (2026-12-06) · ONERILER.md'deki 9 beceri + fb + cd + kapanış rutini · trade mantığı değişmez
- [x] D1. `deney`: tools/deney.mjs (taban + aday, iki yol paralel, karar tablosu, eşli bootstrap, kural defterine yazar)
- [x] D2. `canliya-al`: onaylı bayrak → canlı; bot/bayraklar.json (beklenti + geri alma ölçütü), işlemlere bayrak etiketi, karne izler
- [x] D3. `kenar-haritasi`: tools/kenar.mjs (puan → isabet + özellik katkısı + ters dönme işareti + deney adayları)
- [x] D4. Bekleyen kararlar: BEKLEYEN.md + açılış kancası basar
- [x] D5. `uzlastir` 2: işlemlere `ver` (commit), günlük ilk 5 aday kaydı, karar uzlaştırması
- [x] D6. Evren arşivi: haftalık ilk 200 gist'e (eagle_uni_hist.json, READ_FAILED korumalı)
- [x] D7. `motor-degistir`: tools/motor-esitle.mjs (bot motorunu uygulamadan üretir)
- [x] D8. Tatil bekçisi: Kasım'dan itibaren gelecek yıl eksik/doğrulanmamışsa live.mjs + açılış kancası uyarır
- [x] D9. bot/atif.test.mjs (yayinla zaten bot/*.test.mjs koşar)
- [x] D10. fb (kod inceleme) + cd (canlı durum)
- [x] D11. Kapanış rutini: her büyük iş sonunda fb + cd + kısa beceri önerisi otomatik (is-plani + route); ONERILER.md commit'e girer

## 7. istek (2026-12-06) · görünür hatalar önce · trade mantığı ölçülmeden değişmez
- [x] G1. Endeksler: üstte XTUMY (XUTUM değil) + aynı zaman dilimleriyle geriye dönük grafik · ✓ uygulama + bot XTUMY "BIST TÜM-100"; Yahoo günlük tek mum → saatlikten günlük/haftalık/aylık toplama (bot 730 gün, haftalık 153 mum)
- [x] G2. "Altın" diye dolaşan fiyatı düzelt (Altın/USD adı kuralı) · ✓ bantta ALTIN/GMSTR/GLDTR sertifikaları ve XU endeksleri süzüldü; metaller "Altın/USD (ons)"
- [x] G3. Şirket adı: ASELSAN büyük harf · ✓ uygulama listesi + meta.json + tools/meta.mjs
- [x] G4. Hisse kartında ad altındaki "Y: … · D: …" satırı kalksın · ✓ kart başlığındaki Y/D satırı kaldırıldı
- [x] G5. Grafik kutusundaki ikinci fiyat satırı kalksın (tüm grafikler; fiyat yalnız ad altında) · ✓ grafik kutusu başlık satırı (sembol, fiyat, Y/D) kaldırıldı; fiyat yalnız ad altında
- [x] G6. Üstte akan hisseler alfabetik · ✓ localeCompare tr, yedek liste de sıralı
- [x] G7. Sol sekme listesi sabit (sayfa kayarken inmesin) · ✓ sticky + --toph (başlık yüksekliği ResizeObserver)
- [x] G8. Her grafik varsayılan 1G açılsın (kullanıcı seçmediyse), 1G = 5 dk mum · ✓ varsayılan 1G, seçim eagle_rg ile hatırlanır; 1G = Yahoo 5 dk, dakikada bir tazelenir
- [x] G9. 2Y tahvil ve USD/TRY: endeksler gibi geri düğmeli, aynı zaman dilimleri · ✓ TR02Y CNBC grafiği (CORS açık), USD/TRY = USDTRY=X; ikisi de endeks gibi pick() + geri düğmesi
- [x] G10. Yıllık hisse grafiği: 5 saatlik mum, günlük sonuç gösterimi (bilgiye boğmadan) · ✓ 1Y = 1 saatlik veriden günde ~2 adet 5 saatlik mum, etiket "gün +x,xx%"
- [x] G11. Üst bant: ABD ile aynı ölçüler (yükseklik, logo, punto) + ABD'deki gibi piyasa açık/kapalı + İstanbul saati bandı · ✓ başlık/bant ölçüleri ABD ile aynı; SessBand: İstanbul saati + BIST AÇIK/KAPALI + kapanış/açılış (tatil ve arife dahil)
- [x] H1. Hisse Tara = kart (uyuşmazlığın kökü) · ✓ tarama kartla aynı motor + üst trend; kart kararı her satırda, elenen satır "süzgeç: …" nedeniyle görünür
- [x] H2. Hisse Tara hızlandırma planı + uygulama · ✓ seans dışında kapanış sonrası veri yeniden kullanılır (_f15), paket 8 → 12
- [x] H3. Hisse Tara neredeyse hiç AL vermiyor: sebep + en sağlam düzeltme önerisi (ölçerek) · ✓ kök: düşüş rejimi (XU100 10922 < MA200 13338), 119 hissenin 75'i NÖTR; kart 11 AL ↔ tarama 3 (puan<65, RSI≥63, ADX<20). Ölçüm: AL'ın hiçbir puan diliminde kenarı yok → süzgeç körlemesine gevşetilmedi, neden satırda yazıyor
- [x] H4. Endeks Tara: hisse kartı kalksın; gerekli bilgi bot aklına yazılsın · ✓ Endeks Tara sekme satırı kalktı; pivot/direnç/destek + bölünme uyarısı bota (scanOne pv/ca, /hisse)
- [x] R1. Eylül 2026 düşüşü: XTUMY hisselerinde hangi formasyonlar önden yakaladı (geriye dönük ölçüm) · ✓ tools/erken-olc.mjs → bot/erken-uyari.json. Tepeden önce güvenilir formasyon yok; hisse: Supertrend aşağı dönüşü (%45 ↔ %21, 3 dönem kenar); piyasa: dağıtım alarmı %75 / 20 gün −%13,5, Supertrend yukarı %65 (dip teyidi)
- [x] R2. Bulguları kod aklına (motor bilgisi, ölçülmüş) + beceri + öneriler · ✓ bot/erken-uyari.mjs; run.mjs ew + rejim satırına ewLine (yalnız bilgi); beceri erken-uyari, kısa kod eu; deney adayı ONERILER.md
- [x] Z1. Kapanış: fb + cd + beceri önerisi, aynı commit · ✓ fb (sözdizimi + kilitler + 7 test + 15 hisse kuru tarama 0 hata) · cd · ONERILER kapanış

## 8. istek (2026-12-06) · önerilerin hepsi + 15 dk mumları bot yazsın, saklasın, trade mantığına ölçerek uygulasın
- [x] 1. 15 dk mumları bot yazar (`bot/m15.mjs`, run.mjs `m15Save`): seansta her taramada evren + Hisse Tara listesi + takip (~400 hisse, 4 sn) → aylık yenilenen gist `m15.json` · ✓ Hisse Tara 3 dk'da 11 hisse → 0,9 sn'de 64 sinyal (önizleme, gerçek veri), iki koşu birebir aynı
- [x] 1b. Saklama: gün sonu 15 dk mumları haftalık arşive (`m15_<Pazartesi>.json`, 26 hafta; ilk gün 60 gün tohum) · ✓ paket/aç birebir (1.960 mum)
- [x] 1c. Trade mantığına: tarama her hissede kartla aynı 15 dk kararı (`k15`) hesaplar → gölge etiket (madde 3) ile ölçülür, kanıtlanınca kendiliğinden canlı
- [x] 2. 1G 5 dk mumları bot yazar (Yahoo toplu istek, 5 dk'da bir, `m5.json`) · ✓ XU100 98 mum
- [x] 3. Gölge etiket + otomatik canlı kapı + `/kural` (`bot/etiket.mjs`): st, dag, k15, k15s; ≥20+20 sonuç ve ≥0,5 puan → canlı, bir kez bildirim · ✓ 11 test, simülatör B değişmedi (+%45,44)
- [x] 4. Endeks grafiğinin altında bot sinyali + 2 yıllık 10 gün isabeti (XU100, XU030, XTUMY) · ✓ önizlemede görüldü
- [x] 5. Sayı denetçisi (15 dk dosyası: NaN/≤0/%80 sıçrama yayından düşer, cd'de görünür) + takip kaydında SAT stop/hedef yönü düzeltildi
- [x] 6. Metin denetimi kilidi (uygulama + site: gerekçe satırı, yükleniyor, tekrar eden başlık) + Hisse Tara listesi uygulama = bot kilidi

## 9. istek
- [x] Telegram menü düğmesi "📊 Panel" → uygulama (Mini App, ABD'den; bir kez kurulur)
- [x] XTUMY + XU030 günlük bot dosyasında (eagle_ohlc) + 15 dk dosyasında; dosya yoksa seans dışında da ilk kez yazılır
- [x] ABD #1 sabah kısmi mumda hacim süzgeci seansın geçen payına göre ölçeklenir
- [x] ABD #2 bölünmeli hisse aday değil + elde tutulan pozisyonda bölünme düzeltmesi (sahte stop yok) · RS ±30 tavanı ölçüldü, tutmadı (kapalı)
- [x] ABD #4 zaten doğru: stop çıkışı gerçek fiyattan (boşluk dahil)
- [x] ABD #5 SAT sinyali çıkışı yalnız kapanışa yakın (simülatörle aynı)
- [x] ABD #7 SAT kartında stop/hedef ters değil (motor, uygulama = bot)
- [x] ABD #3 komisyon: kullanıcı 2026-12-06 "Hayır, komisyon yok" → eklenmez (kalıcı kural)
- [x] ABD #6 ölçüldü: BE1 (+1R) +61,8/+69,6 ama test %40 ve ters yol DD kötü · BE0 (yok) DD %5,6/%7,4 · BC karışık → hiçbiri iki yolda geçmedi, taban kalır

## 10. istek (2026-12-07)
- [x] Bazı hisse kartları açılmıyordu: grafik boyut gözlemcisi silinmiş öğeyi okuyordu → HATA ekranı (16/16 kart önizlemede açılıyor, kilit)
- [x] Telegram Panel: hafta sonu bot yalnız veri/yoklama modunda çalıştığı için kurulmamıştı → iki moda da eklendi
- [x] XTUMY: grafik dosyası (h_XTUMY) hiç yazılmamıştı + günlük toplu dosyada yoktu → veri modu yazar
- [x] 15 dk dosyası boştu (m15.json {}) → veri modu boşsa yazar
- [x] 4 kaynak (Sosnoff/Stockton/Big Short/Tendler) ölçüldü: RR3 · CD5 · LH · BP10 (ONERILER.md)
- [x] RR3 (yalnız R:R ≥ 3) CANLI · kullanıcı onayı 2026-12-07 · bot/bayraklar.json · geri alma: 20 işlemde ort. R < −0,31

## 11. istek · Gemini denetimi (2026-12-07)
- [x] ST deneyi: giriş tarafı etkisiz (AL + Supertrend aşağı aynı gün yok denecek kadar az); çıkış tarafı ölçülemedi (NÖTR hisse taramaya girmiyor) → kapalı
- [x] SAT60: yapılmadı, AL ve SAT aynı taramada aynı hissede olamaz; elde tutulan SAT zaten SAT çıkışıyla kapanıyor
- [x] SKOR_ER deneyi: ≈ iki yolda hafif iyi, olasılık %69/%72 → BEKLEYEN
- [x] WH yeni tabanda yeniden ölçüldü → geçmedi (BEKLEYEN)
- [x] Kural defterine taban kimliği (canlı bayraklar + commit) eklendi (tools/deney.mjs)
- [x] BEKLEYEN: etiket kapısı · eski src/ · run.mjs bölme · sabah hacim ölçeği · Ocak uzlaştırma hatırlatması
- [x] Güven kalibrasyonu + faiz üstü/Sharpe/Sortino (/performans) · atlanan sinyal karnesi · erken-olc --tepe/--dip (bilgi katmanı) · ✅ aşağıda 4a olarak yapıldı
- [x] run.mjs bölme: onay bekliyor · ✅ #286 ile yapıldı
- [x] Etiket kapısı onaylı akışa çevrildi (kullanıcı: "Onayımla olsun"): kanıt → Telegram önerisi → /kural KOD ac · test 12 ✓
- [x] SKER canlı · WH kapatıldı · sabah hacim açık · eski kaynak arsiv/ (kullanıcı kararları 2026-12-07)
- [x] Puan denetimi: AL puanı hiçbir dilimde kenarsız (5 yıl), yüksek puan = uzamış giriş; ayrıntı ONERILER.md

## 12. istek (2026-12-07)
- [x] 6: haftalık backtest src-backtest süre sınırı 10 → 25 dk
- [x] 3: deney kapalı dönem (son 3 ay, --kapali-ac bir kez) + pencere/deneme sayısı kural defterinde · hata: "" ?? 3 → 0 düzeltildi
- [x] Gün içi simülatör (--gunici varsayılan): günde 3 noktada yarım günlük mumla canlı kodla sinyal + giriş; sabah hacim ölçeği simülasyon saatini kullanır
- [x] 7: uzama bayrağı (maxExt) ölçüldü → UZ5/UZ8 geçmedi
- [x] 1: KP (yalnız kapanışta giriş) ölçüldü → gün içi girişten +8 puan, DD yarı → KARAR BEKLİYOR
- [x] RR3/SKER değer ölçümü (XRR/XSK)

## 13. istek (2026-12-07): ABD'den 1-2-3-6
- [x] Sekme başlıkları kalın (ABD gibi 900) · uygulama + site (52886a0)
- [x] 1 Ölçüm sessiz geçmez: Hisse Tara backtest zaman aşımı/hatası → Kontrol notu + Telegram satırı + kırmızı rozet
- [x] 2 Giriş farkı: pozisyona t0, ilk taramada fiyat − giriş (kay) → işleme taşınır · karne.mjs + haftalık karne
- [x] 3 Haftalık karnede 🚦 CANLI KURALLAR (RR3, SKER: poz, ort. R, geri alma eşiği, durum)
- [x] 6 /endeks: XU100 + XU030 gün/hafta/ay, MA50/MA200 mesafesi, rejim

## 14. istek (2026-12-07): ORB + TTM sıkışma etiketi
- [x] scanOne: orb (ilk saat aralığı kırılımı) + ttm (on/fired/down) · Eagle Trader pos.feat (gi, orb, ttm) + gün içi AL fikirleri (eagle_ideas) kaydı · karar etkisiz
- [x] Simülatör: ORB/TTM/OT senaryoları (orbReq, ttmReq) + `--orb` etiket karnesi · tools/karne.mjs canlı ORB/TTM bölümü
- [x] 2026-12-14 haftası: #321 ile doğru tabanla ölçüldü (KP0/ORBG/TTMG canlı B'nin ~18 puan gerisinde → ✗, kalıcı kapalı)


## 15. istek (2026-12-08)
- [x] KP canlı (bayraklar entryClose: yeni pozisyon yalnız 17:30+) · geri alma 20 işlemde ort. R < −0,08 (sim +0,17 − 0,25)
- [x] Yeni AL yalnız önceki gün AL değilse · "XU030 düşüş rejiminde" uyarısı (yalnız XU030 < MA200 iken)
- [x] CCOLA 2006 yarılanması (bot/bolunme.json) · bölünme kanıtı artık GÜNLÜK veriden (INFO/KLRHO/LYDHO yanlış pozitifi düzeltildi, 148 gerçek seride bot = uygulama)
- [x] 4a: güven kalibrasyonu · /performans faiz üstü + Sharpe/Sortino · atlanan sinyal karnesi · erken-olc --tepe/--dip
- [x] 4b: S1 RR3+SKER+KP tabanında ölç → sor · ✅ ölçüldü → #163 ile canlı
- [x] Geliştirme 1: bildirim türlerini rejime göre ölçme (bildirim-olc) · 2: live.mjs "çıktı yazıldı mı" · 4: veri-kaynaklari bölünme notu
- [x] 12 Aralık hatırlat (BEKLEYEN + açılış kancası): ORB+TTM yeniden ölçüm (4c) · run.mjs bölme (4d)
- [x] Soru 3 (CI önbelleği) cevaplandı, onay bekliyor · ✅ kullanıcı 2026-12-08 onay verdi

## 16. istek (2026-12-08)
- [x] 🐻 kalksın (Yeni AL mesajı yalnız "XU030 düşüş rejiminde")
- [x] Bölünme yeniden çekmesi yalnız bolunme.json'daki hisselere (tüm geçmiş dosyaları baştan çekilmez)
- [x] CI önbelleği (yalnız haftalık backtest)
- [x] KV mesajına "XU030 düşüş rejiminde" satırı (yalnız rejim sürerken)
- [x] Pivot diverjans motoru (S1) yazıldı (bot/pivot-div.mjs + test) ve ayrı kopyada ölçüldü: ≈ (getiri +41,80 / B +38,16, net +881 / +484₺; test %40 ✗, plasebo 63/46) → KARAR SENDE, canlı değil · ✅ kullanıcı "devamı canlıya al" dedi → #163 ile canlı
- [x] Öneri 1: plasebo yoksa RED (src-backtest)
- [x] Öneri 2: --alolc tohumlu + düşüş rejimi dönemlere bölünmüş + kayma bilgi sütunu
- [x] Öneri 3: PROJECT.md başlığı bugüne
- [x] Öneri 4: istek zinciri (defter + söz + kabul + commit + kanıt · commit kuralı · istek dışı beyan · denetim aracı · tur sonu kontrolü)
- [x] Öneri 6: bölünme bot = uygulama eşitliği kalıcı test
- [x] fb cd

## 17. istek (2026-12-08) · defter #12–#22 (node tools/istek.mjs rapor)
- [x] Hassas bölge kilidi: 4 bölge yalnız sözü o bölgeyi anan istekle (#12)
- [x] Tur sonu kontrolü: bağlanmamış son mesaj / kapsam dışı değişiklik uyarısı (#13)
- [x] Dış denetim paketi: node tools/istek.mjs paket (#14)
- [x] Geçmiş: 140 eski ✓ → doğrulanmamış; yalnız 1'inde commit bağı (#15)
- [x] İki repoda aynı araç: ayar.json ayrı, kod ortak; ABD kopyası ABD oturumunda (#16)
- [x] Söz tam metni yerel dosyada (#17) · bağlanmamış mesaj commit engeli + açılışta 🔴 (#18) · teslim/onay + puan (#19)
- [x] ABD'den alınabilecekler denetimi → ONERILER.md (#20)
- [x] Eşlenik: KV "XU030 düşüş rejiminde" site = Telegram (#21)
- [x] fb cd (#22)

## 2026-12-10 isteği: Telegram sessiz yedek + onaylı hassas işler + ABD 3-4-5
- [x] T1. Telegram'a yalnız acil (stop, SAT, alarm, sistem uyarısı) + akşam özeti + komut yanıtları; gerisi uygulama/📬/push
- [x] T2. Buz tutmasın canlı (#178, söz verildi)
- [x] T3. Saatlik grafik: bot hisse dosyasına 92 gün saatlik kapanış (ek çekim yok) + uygulama 1H/1A saatlik, 3A 2 saatlik
- [x] T4. Güven kalibrasyonu: puan dilimi → gerçek isabet (90 gün, ≥20 sonuç) site + /performans
- [x] T5. Metin denetimi: mesaj/site rakamları ölçüm dosyasından, elle rakam commit'i durdurur (check.mjs)
- [x] T6. Yayın şifresi (#173): PANEL_KEY ile gist dosyaları şifreli, site/uygulama anahtarı bir kez sorar
- [x] T7. Masaüstü bildirim: ABD klasörü açılınca ABD'deki yöntemin aynısı

## 2026-12-11 isteği: yapışkan AL + vur-kaç fikirleri + ABD 1-5
- [x] Y1. (7f77929) Gün içi yapışkan AL: bugün verilen AL kapanışa kadar listede kalır, etiket "AL 10:41 · 319,75 → şimdi (+%x) · geç kaldı, kovalama" (alım satım kuralı değişmez)
- [x] Y2. (boşluk dolumu kenar adayı; arsiv/oneriler/ONERILER-VURKAC.md) Vur-kaç fikirleri: Eagle Trader için gün içi/gece fikirleri bul, gerçek veriyle ölç (plasebo + 3 dönem), sonucu sun
- [x] Y3. (LG/LGA/LG1/LG7 hepsi ✗ tabanı geçmedi, canlı değişmedi) Limit giriş (ABD limitOf): simülatörde ölç; limit fiyatı seçenekleri (ilk AL fiyatı · ilk AL − ATR payı · süre) → kullanıcı seçer, onayla canlı
- [x] Y4. (kapı #171'den beri vardı; canliya-al şartı + tools/kararlilik.mjs) Kural kararlılığı (ABD vkStable): deney sonucu art arda iki ölçümde aynı yönde değilse ⏸, canlıya alma uyarısı
- [x] Y5. Endeksin gerisinde etiketi: son 8 haftada sonuçlanan AL'ler XU100 gerisindeyse yeni AL'de "zayıf" bilgisi
- [x] Y6. (endeks bazlı kenar yok, hisse bazlı alarm kalır) Dağıtım günü rejimi: XU100 satış baskılı gün sayısı, eşik ölçülür (yalnız bilgi, kenar varsa onayla)
- [x] Y7. Bildirim teslim karnesi: gönderilen ↔ telefona ulaşan, gecikme, kaçan (uygulama yerelde sayar, gist'e yazmaz)

# EAGLE EYE bistIQ — güncel durum (2026-12-20)

Bu blok GÜNCEL gerçektir; altındaki "TARİHÇE" eski sürümlerin (v6.3 tek dosya, Claude API analizi) kaydıdır, uygulanmaz.

- **Ne:** BIST botu (Telegram + Eagle Trader kağıt hesap) · uygulama (PWA) · bot sinyalleri sitesi. Son büyük adımlar: `bot/kanit.mjs` (#305), `vf.json` gerçek kontrat fiyatları (#297), `ONAY` (#316), `SAVYOK` (#317), `FREN2` (→ `FREN1` %1, #332) + `VKISA` + Stage-2 kapalı (#319), `VTEM` (#320), ORB/TTM kalıcı kapalı (#321), `TERS` 12 canlı bayrağa genişletildi + VİOP kısa `vR` + `karneStats` 52h çift sayım düzeltmesi + `otopsi`/`karar`/`ghlimit` + `npm test`.
- **Bot:** `bot/run.mjs` (GitHub Actions `trade.yml`, seans içi ~15 dk tarama, gün sonu 18:40) · veri `bot/data.mjs` (Yahoo ana kaynak) · motor `bot/engine.mjs` (uygulamadaki motorla aynı, `tools/motor-esitle.mjs`).
- **Depolama:** durum ve dosyalar gist'te; yalnız bot yazar. Uygulama ve site gist'e YAZMAZ. `READ_FAILED` koruması değişmez.
- **Uygulama:** `standalone/index.html` (sıkıştırılmış tek dosya; `tools/rep.py` / `uygulama-duzenle` ile) · site `standalone/bot.html` · önbellek `standalone/sw.js` (CACHE = `__BUILD`).
- **Ölçüm:** `bot/portfolio-sim.mjs` (Eagle Trader simülatörü) · `tools/deney.mjs` (senaryo ↔ taban) · `bot/src-backtest.mjs` (Hisse Tara; plasebo ölçülemezse RED). Canlıya alma yalnız ölçüm + kullanıcı onayı (`bot/bayraklar.json`).
- **Anahtarlar:** depo herkese açık; secret'lar yalnız GitHub Secrets. Anahtarlı yeni yapay zekâ özelliği eklenmez ("API key yakmayacağım"). Mevcut Grok/Gemini yorumu yalnız kullanıcının kendi secret'ı varsa çalışır, yoksa sessiz geçer.
- **İstek zinciri:** her iş `node tools/istek.mjs ekle` ile deftere (söz + kabul ölçütü), commit `ISTEK=<no> tools/yayinla.sh`, "yapıldı" yalnız `node tools/istek.mjs rapor` ✅ ise.
- **Önce oku:** `.claude/skills/proje-hafizasi/HARITA.md` (kısa harita, ≤ 5 KB) · `FEY-BOT-3-DEVIR.md` · `IS-LISTESI.md` · `BEKLEYEN.md`.
- **Arşiv:** 2026-11-29 öncesi tarihçe (v6.3 → simülatör günlüğü, ~150 KB) `arsiv/proje-gunluk-2026.md` — taşındı, silinmedi; baştan okuma, `grep -n`.

---

# Günlük (2026-11-29 →)

## 2026-11-29 — Grafik aralıkları hızlandırma (sw v128)
- Eksik 1: bot hisse dosyası (h_SYM) yalnız 30 saatten yeniyse kullanılıyordu → hafta sonu / Pazartesi sabahı gist dışı hisselerde 1A/3A/1Y tarayıcıdan Yahoo'ya (CORS) düşüyordu. Eşik 10 gün.
- Eksik 2: 5Y/Tümü dosyası ancak sekmeye basınca çekiliyordu → grafik açılınca önceden çekiliyor (anında).
- Eksik 3: 1G/1H canlı veri (proxy) gelmezse günlük mumla dolduruluyordu → bot artık h_SYM'ye `i` = son 5 seans 15 dk (fetchIntra) yazar; 1G yedeği "Son seans · tarih" etiketiyle.

## 2026-11-29 — Canlı fiyat dosyası + gün içi grafik + değişim şeridi (sw v129)
- Bot: `fetchSpark` (Yahoo spark, 20 hisse/istek) → 617 hisse ~1,5 sn. `liveSave()` grafik gist'ine (ptr.hist) `live.json` yazar: {ts,t0,d:{SYM:[fiyat,dünküKapanış,zaman,[15dk sıra],[kapanış]]}} (~210 KB).
  Seansta her taramada + taramalar arası 5 dk'da bir (`EAGLE_MODE=live`, iş akışında sleep 900 → 300+300+270) + gün sonu (kapanış).
- Uygulama: `_liveLoad/_liveGet` (dakikalık önbellek atlatma, 5 sn zaman aşımı). Liste fiyatları önce canlı dosyadan. MidasChart: 1G bugünkü 15 dk (taban = dünkü kapanış), 1H son 5 seans + bugün, günlük/uzun aralıklarda son nokta canlı fiyat; altta 1G/1H/1A/3A/1Y/5Y değişim şeridi (dokununca aralık açılır). gistRaw raw okumasına 5 sn zaman aşımı.

## 2026-11-29 — Kartal gözü simgesi (sw v130)
- Eski eagle-logo.png kartal başı yeni renklere çevrildi: koyu yeşil #224729 ana hatlar, fıstık #9BCD9D çizgiler, #231F20 göz bebeği, beyaz zemin; renk katmanları yumuşatılıp köşeler yuvarlandı (ana hatlar aynı). icon-192/512 + apple-touch-icon yeniden üretildi; bağlantılara ?v=3 (iOS eski simgeyi önbellekten vermesin), manifest purpose "any" (Android daire kırpmasın). Uygulama içi bildirim simgesi bist-logo.png → icon-192.png.

## 2026-11-29 — Sanal trader performans grafiği (sw v131)
- Recharts alanı yerine EqChart (MidasChart görünümü): beyaz kart, büyük değer + dönem değişimi, parmakla gezdirilen dikey çizgi, iş günü bazında kesintisiz çizgi (işlemsiz günler önceki değerle), dönem başı kesikli çizgi, sağ eksen 400K–600K sabit (değer dışına çıkarsa genişler).

## 2026-11-29 — Geliştirme paketi (sw v132)
- 🆚 Endeks kıyası: `benchObj/benchLine` (st.xuStart → st.xuLast). /performans, gün sonu özeti, site (eagle_signals.bench → not), uygulama AI TRADER (otomatik; XU100 canlı/ohlc). İlk ölçüm: sanal trader −%1,7 · XU100 −%24,4 → +22,7 puan.
- Boyutlandırma/çıkış: botun AI TRADER'ı ZATEN işlem başına sabit % risk (ATR stop) + başabaş + ATR iz süren stop + yarı kâr + zaman stopu kullanıyor (uygulamadaki %8/15/25 kodu kapalı eski trader). Değişiklik yok.
- ⚡ `quickAlerts`: seansta 5 dk'da bir (EAGLE_MODE=live) /alarm fiyat alarmları (tek seferlik, sembol başına ≤5) + PORTFÖYÜM fiyat uyarıları (girişin %8 altı · gün ≤−%4; günde 1). 15 dk taramasında yalnız alarmlar (portföy tam uyarısı myAlerts'te).
- `/alarm SEMBOL FİYAT` · `/alarm` (liste) · `/alarm sil SEMBOL`.
- live.json AYRI gist'e (ptr.live; ilk yazışta oluşturulur) → grafik gist'i sürüm geçmişiyle şişmez. Uygulama/site p.live||p.hist okur.
- Uygulama liste döngüsü: canlı dosya tazeyse (seansta ≤12 dk) aracılardan 15 dk verisi hisse başına en çok 5 dk'da bir (eskiden dakikada bir).
- Recharts kaldırılamaz: RSI/MACD grafiklerinde kullanılıyor.
- Site: fikir satırlarında "son X₺ ±%" (canlı dosya; SAT satırında düşüş yeşil) + endeks kıyası notu.
- 🧪 `tools/check.mjs` (sözdizimi + JSON + sw sürümü) · `tools/smoke.mjs` (jsdom: arayüz çizimi, bot verisi, AI TRADER kıyası, yakalanmamış hata) · `.github/workflows/check.yml` her push'ta ikisi + bot testleri.

## 2026-11-30 — Koyu tema tamamen kaldırıldı (sw v133)
- Başlıktaki 🌙/☀️ tema düğmesi ve koyu palet silindi; eski feybot_theme kaydı temizlenir. KART (bmcp) çıktı kutusu, MCP TARA paneli ve e-posta uyarı şablonu yeşil-beyaz temaya çevrildi. Koyu zemin rengi taraması: kalan yalnız yeşil düğmeler.

## 2026-11-30 — Telefon bildirimi kolay kurulum (sw v134)
- Ortak akış `_pushSub/_pushState/_pushTest`. NotifBanner: her sayfada alt kart (ana ekran uygulamasında izin/abonelik yoksa) → 🔔 Aç → izin + abonelik + "/bildirim {…}" kopyala → ✈️ Telegram'ı aç → Gönderdim ✓ (Sonra = 7 gün gizle). SENKRON kartı: açık/kapalı durumu, 📲 yerel deneme bildirimi, Telegram düğmesi, /bildirim sil notu. Bot tarafı değişmedi (/bildirim kaydeder + deneme push).

## 2026-11-30 — ABD tarafından alınanlar (sw v135)
1. Site (bot.html): 🔎 arama (satır süzgeci + "hisse ekranında aç"), sembole dokun → uygulamada hisse ekranı (iframe: postMessage {t:"openSym"}, aynı köken; değilse ./#/h/SEMBOL). Uygulama: #/h/SEMBOL ve openSym mesajını dinler → BIST sekmesi + hisse. `symTxt`: "1. DOCO" gibi sıra numaralı satırlar.
2. `/cikar SEMBOL [FİYAT]` → st.myLog (fiyat yoksa son fiyat) · `/karnem` = senin kararların vs bot fikirleri (90 gün; isabet, ort. getiri).
3–4. `srcVerdict` (kaynak başına 90 gün: n, ort. R, %90 GA → KAL kanıtlı/belirsiz · KAPAT kanıtlı/susturuldu · VERİ AZ · AL/TETİK = eşik ayarı) + `weekReport` (haftanın sonuçları, sanal trader haftalık, endeks kıyası). Cuma gün sonu otomatik (st.lastWeekRep) + `/haftaozet`.
5. MidasChart: "Ort. 50/200" (5Y'de 10/40 hafta) + "XU100" (aynı başlangıçtan yeniden ölçeklenmiş kesikli çizgi, başlıkta dönem değişimi). Gün içi aralıklarda gizli.
6. ⭐ izleme listesi uygulamada zaten var (Favoriler, ☆) → sitede favori satırları ⭐ + "⭐ Favorilerim" süzgeci (aynı köken localStorage feybot_favs).
7. Sürüm: bot site verisine `ver` (GITHUB_SHA kısa) yazar; site "Bot sürümü … · Site/uygulama vN" (sw.js'ten).
- Duman testi genişledi: grafik çizgileri, #/h/ linki, openSym, site arama/favori/sürüm.

## 2026-11-30 — Veri hafızası + push sonrası otomatik akış (sw v136)
- histSave artımlı: kayıtlı h_SYM okunur, yalnız 1 ay günlük / 3 ay haftalık / 6 ay aylık çekilip birleştirilir (kayıt yok/10 günden eski → tam çekim; çekim başarısız → eski korunur). Test: scratchpad hs.mjs mantığı.
- trade.yml push tetiği (bot/standalone/iş akışı değişince): seansta döngü; seans dışında EAGLE_MODE=data (canlı fiyat + grafik hafızası 20 sa'ten eskiyse) + komutlar.
- Uygulama _symGet: açılan hissenin dosyası telefonda 6 sa (localStorage feybot_h_*; ağ yoksa eskisi; kota dolarsa eskiler silinir).

## 2026-11-30 akşam — Kesintisiz zincir + gün sonu düzeltmesi (sw v137)
- HATA: 14:12 elle gün sonu testi lastSummaryDay'i işaretledi → 18:20 gerçek gün sonu (site, grafik hafızası) atlandı. Artık yalnız ≥18:00 işaretlenir; cmd modunda işlem günü 18:20 sonrası özet gönderilmemişse telafi edilir.
- HATA: cron 10 sa gecikti (04:57 → 14:43), sabah seansı kaçtı. trade.yml zincir: seans dışında kapanmaz, 15 dk'da bir komut, açılış ≤ iş süresi ise bekleyip taramaya geçer, süre dolunca kendini dispatch eder; gün sonundan sonra da dispatch. Cron yalnız yedek. gate.mjs nextOpen.

## 2026-11-30 — ELLIOTT göstergesi (sw v138)
- histSave her hisse dosyasına motorun paCore sonucunu yazar (pa: al/sat/warn, k·why·m). Uygulama hisse ekranında MA TREND…MOMENTUM kartlarının yanına ELLIOTT kartı (ElliottCard, sym=r): Elliott anahtarları W5/ABC/W3/TRI/IMP/TRI-; SAT öncelikli; yoksa NÖTR. Veri gün sonu yazılır, uygulama hesaplamaz.

## 2026-11-30 gece — zincir devri + gün sonu işareti
- st.eodDone (yalnız ≥18:00 gün sonu) atlama/telafi için; lastSummaryDay yalnız bilgi. Eski kod 30 Kasım 14:12 elle testte lastSummaryDay koymuştu → telafi engelleniyordu.
- trade.yml pend(): kuyrukta bekleyen çalışma (push/elle/cron) varsa zincir beklemesi ve seans döngüsü 15 dk içinde devreder (yeni kod hemen devrede). Elle tek seferlik çalışmalar bitince loop dispatch eder (zincir kopmaz).

## 2026-11-30 — 📬 Bildirim kutusu (sw v140)
- sw.js: push → önbellek "feybot-inbox"/inbox.json (en çok 100; id) + bildirim data.id; dokun → açık pencereye postMessage {t:"openInbox",id} yoksa ./#/bildirim/ID. activate bu önbelleği SİLMEZ.
- Uygulama: başlıkta 📬 InboxBtn (okunmamış sayısı, liste, dokun → tam metin + okundu, Tümü okundu, Temizle; #/bildirim/ID ve SW mesajıyla açılır). Site (bot.html): aynı kutu (uygulama içinde gom=1 iken gizli). Test: tools/sw.test.mjs + duman testi.

## 2026-11-30 gece — zincir kopması düzeltildi
- pend() GitHub durum listesi gecikmesi yüzünden KENDİ çalışmasını "queued" görüp çıkıyordu (525d67e çalışması 2 dk'da bitti, zincir koptu; yedek cron 16:54'te yeniden başlattı). Artık kendi id'si ve çalışma başlangıcından önce oluşmuş kayıtlar sayılmaz (GITHUB_RUN_ID, T0ISO).

## 2026-11-30 — VİOP + değerli metaller (sw v142)
- bot/viop.json: pay vadeli dayanakları ≈ BIST 30 (30 hisse, Borsa MCP XU030 bileşenleri). `viopCode`: F_<SYM><AAYY>, pay her ay / XU030 çift ay, ayın son iş günü (tatil hariç tutulmaz). AL satırı (sigLine) ve Yeni AL bildirimi VİOP kodunu yazar.
- XU030/XAU/XAG/XPD (EXTRA): data.mjs YMAP (XAU→GC=F, XAG→SI=F, XPD→PA=F) yfetch+spark; grafik hafızası + canlı dosyaya eklendi; h_ dosyasında `vf` (VİOP kodu). `assetSig` (likidite filtresiz motor + Elliott + trend; bayat veri bayrağı), `xu30Watch` seansta yön değişince Telegram+push (bayatsa yok), gün sonunda VİOP ENDEKS + DEĞERLİ METALLER (+Yahoo RSS başlıkları). Site verisi xu30/metals/viop.
- Uygulama: arama listesine XU030/XAU/XAG/XPD; grafik başlığında 📑 VİOP rozeti, birim USD/puan. Site: Piyasa sekmesinde VİOP endeks + metaller, pay vadeli hisseler 📑; radar/takvim/tema/hareketli/karne satırlarına dokununca hisse açılmaz (eski hata).
- Veri modu: h_XPD yoksa grafik hafızası hemen yazılır (push sonrası yeni varlıklar). Yahoo XU030 30 Kasım'da güncellenmedi → bayat koruması. Investing.com otomatik erişimi engelliyor (kullanılmadı).

## 2026-11-30 — VİOP/metal Telegram + site dakikalık (sw v143)
- /viop (XU030 önerisi + pay vadeli kodları) · /metaller (/altin) komutları, yardımda.
- Site: her dakika yükler (veri değişmediyse yeniden çizmez, yalnız canlı fiyat); VİOP/metal satırları canlı dosyadan (uygulamayla aynı) fiyat + günlük değişim; sürüm satırında canlı fiyat saati.

## 2026-11-30 — VİOP pay vadeli listesi resmi kaynaktan (sw v144)
- bot/viop.json = Borsa İstanbul "Veri Dağıtıcı Kuruluşlarda VİOP Sözleşmeleri" sayfası: 47 hisse (BIST 30 tahmini eksikti: AKSEN, ALARK, ARCLK, BRSAN, CIMSA, DOAS, DOHOL, ENJSA, HALKB, HEKTS, ODAS, OYAKC, SOKM, TKFEN, TSKB, ULKER, VESTL). viopRefresh: gün sonunda haftada bir aynı sayfadan (≥30 hisse değilse eski liste kalır) → st.viopL; setMuted her durum yüklemesinde VIOPSET'i günceller.

## 2026-12-01 — VİOP/varant paketi (ABD tarafından uyarlama, sw v145)
1. ⚡ Komutlara ~30 sn: EAGLE_MODE=poll (yalnız Telegram getUpdates, yerel /tmp/eagle_tgoff; yeni komut varsa cmd modu). trade.yml pw(): zincir beklemesi, seans arası ve açılış öncesi bekleme 30 sn'de bir yoklar (sleep 900/300/270 kalktı).
2. /vadeli ekle F_SYMAAYY uzun|kısa FİYAT [ADET] [ÇARPAN] · /varant ekle KOD DAYANAK alim|satim KULLANIM GG.AA.YYYY ORAN FİYAT [ADET] · /faiz ORAN. posEval/posAlerts: vadeli dayanak −%5/+%10, varant teorik +%50/+%100/−%50, vadeye ≤3 gün (bir kez; st.posAl). quickAlerts 5 dk'da bir; gün sonunda liste.
3. 🧮 Hesaplayıcı: uygulama (hisse grafiği altında VarCalc) + site (#vc, yeniden çizim dışında). BS temettüsüz, IV bisection, pahalı/ucuz ±%15, faiz localStorage feybot_rf / site rf.
4. Oynaklık sırası: scanOne hvr (20 g HV'nin 1 yıllık yüzdeliği); AL satırında ≥80 "varant pahalı", ≤20 "görece ucuz".
5. XU030 beklenen hareket (HV): assetSig em {g,h}; Telegram/site satırı; uygulamada ±1 hafta bantları + başlık.
6. Bilanço haftası: pay vadeli + pozisyon hisselerinde ≤7 gün bilanço → p95/max günlük hareket (site earnRisk). Geçmiş bilanço tarihleri kaynakta yok → hissenin 1 yıllık hareket dağılımı.
7. Vade sonu hatırlatıcı (gün sonu, ≤3 gün).
8. portfolio-sim NÖTR ölçümü (equityLog.ex; XU100 korumalı, faizsiz). Simülatör günlük veriyi 2 yıllık çeker → 5 yıl değil.
- TL faizi kaynağı yok (MCP tahvil boş, makro yalnız enflasyon) → /faiz ile kullanıcı girer.
- Test: smoke fetch sarmalayıcısı jsdom AbortSignal'ı süzer (Node fetch reddediyordu).

## 2026-12-01 — XU030 çok kısa vade + ENDEKS TARA'da BIST 30 (sw v146)
- Ölçüm (60 gün, 5 dk, XU030): RSI dönüşü / Bollinger bant dönüşü / EMA9/21 / RSI+BB → 15–60 dk ufukta isabet %43–54, üç dönemde tutarlı kazanç YOK → xiCore yalnız BİLGİ (Telegram/push al-sat bildirimi yok). xiStats haftalık (st.xiS) → site xu30.xs.
- live.json'a `xi` (XU030 5 dk durumu: RSI, Bollinger %, EMA9/21, son dönüş ≤1 saat) — 5 dk'da bir; uygulama/site dakikada bir okur. /viop ilk satırı.
- Uygulama: ENDEKS TARA başında XU30Card (MidasChart XU030 + çok kısa vade + motor/beklenen hareket + "Hisse gibi incele" → #/h/XU030). Site: VİOP bölümünde çok kısa vade satırı + bugünkü 15 dk SVG çizgi.
- Nötr strateji simülasyonu (2025-03→2026-11, 436 gün): sanal trader +%1,6 vs XU100 +%10,4; XU100 korumalı nötr −%7,8 (3 dönem de eksi, ort. pozisyon %10) → canlıya alınmadı.
- Düzeltme (bilgi): 30 Kasım XU030 "bayat" değildi — kapanış 13.763,81 ≈ Cuma 13.763,83 (rastlantı).

## 2026-12-01 — 🛟 Canlı fiyat yedeği: TradingView (sw v147)
- data.mjs fetchTV: scanner.tradingview.com/turkey/scan tek istekte 625 hisse (15 dk gecikmeli, Yahoo ile aynı fiyat — 30 Kasım: THYAO/ASELS/GARAN birebir). Resmi API değil; hata/bozuk → {}.
- liveSave: YALNIZ Yahoo <100 hisse dönerse; yalnız eksik hisseler doldurulur (kaynak karıştırılmaz), d[k][5]="tv", gövdede fb (yedekten gelen sayı). Yedek de çökerse eski dosya korunur. Gün içi seri yok → uygulama 1G kayıtlı son seansa düşer; XU030/metaller yedekte yok. Sinyal/trader/gün sonu/grafik hafızası etkilenmez (Yahoo günlük). Test: 4 durum (karne.test).

## 2026-12-01 — VİOP vade devri + site sekmeleri (sw v148)
- HATA: kod vade günü (30 Kasım) sonrası da 1126 gösteriyordu; uygulama rozeti dosyadaki eski kodu gösteriyordu. viopCodes: ayın son iş günü 18:15 sonrası bitmiş; 3 aktif vade (pay ardışık ay, XU030 çift ay). Uygulama _viopCodes, site VC her gün tarihten hesaplar. AL satırı: "F_THYAO1226 (sonraki 0127 · 0227)". Site verisi vade{pay,endeks}.
- Site sekmeleri ABD paneli gibi sade (emojisiz, hap biçimi, Mona Sans 13px).

## 2026-12-01 — Kapanış fiyatı hatası (sw v149)
- HATA: eagle_ohlc son seans taramasında (~17:45) kalıyordu → uygulama (günlük grafik son mumu, HİSSE TARA, hisse ekranı) 18:10 kapanışı yerine seans içi fiyat gösteriyordu (30 Kasım: 19 hissenin 15'inde fark, EREGL 30,62 vs 32,66). Düzeltme: gün sonu 18:20 → 18:40 (gate 1120, telafi 1120); gün sonunda syms günlük verisi tekrar çekilip ohlcSave; uygulama _ohlcLoad aynı günün son mumunu canlı dosyadaki daha yeni fiyatla düzeltir.
- BOT sekmesi simgesi 🦅 → 📱 (yalnız uygulamadaki BOT sekmesi; site başlığı 🦅 kaldı).

## 2026-12-01 gece — Veri yavaşlığı (sw v150)
- HATA: gistRaw'e 29 Kasım'da eklenen 5 sn zaman aşımı dosyanın İNİŞİNİ de kesiyordu → 2 MB eagle_ohlc yavaş bağlantıda yarıda kalıp GitHub API'ye (yavaş, saatte 60) düşüyordu; ayrıca kapanış düzeltmesi canlı dosyayı SIRAYLA bekliyordu. Ölçüm: 9,4 sn → 0,6–0,9 sn. Düzeltme: eagle_ohlc 30 sn / diğerleri 8 sn, eagle_ohlc için API yolu kapalı, _liveLoad paralel.

## 2026-12-01 — Hacim evreni 200 + VİOP sekmesi + grafik sadeleşme + uyumsuzluk (v9.03, sw v151)
- Tarama evreni: 20 g ort. işlem hacmi (TL) ilk 200, bot/excluded.json fon krizi listesi hariç (TLY/PHE ≥%1 pozisyonlar + krizde adı geçenler: DSTKF OZATD TEHOL TRHOL PEKGY ANELE SELEC BIGEN TERA HEDEF ODINE PASEU GUNDG KTLEV IEYHO VSNMD EDATA GRTHO KOCMT LIDER; GESAN, EUPWR istisna). symbols.json = başlangıç listesi; histSave haftada bir eagle_uni.json yazar, main() başında uniLoad syms'i yerinde günceller (poll/live hariç). TLY'nin %0,01–0,19'luk büyük hisse payları (THYAO, AKBNK…) dışlanmadı.
- XU030 çok kısa vade: paCore 5 dk mumlarda → xi.ew (Elliott); /viop, uygulama, site.
- Uygulama: mum/Heikin Ashi modları ve RSI/MACD grafik sekmeleri kaldırıldı (RSI 14 / MACD kartları kalır). Elliott + UYUMSUZLUK kartları İKİ gösterge satırına (o.signals ve B.signals; XU030 ekranı B satırını kullanıyordu → Elliott görünmüyordu).
- Bot divFlags: MACD(12/26) pozitif/negatif uyumsuzluk (RSI ile aynı dip/tepe + boyun kuralı; ölçülmedi → bilgi). h_SYM.dv {r,m}.
- 📑 VİOP sekmesi (tahterevalli SVG simgesi): aktif vadeler, BIST 30 kartı, pozisyonlar (feybot_paper fut/war, canlı), 47 pay vadeli (canlı, AL/SAT renk, dokun → hisse), bilanço haftası, hesaplayıcı. Site: ayrı "VİOP" sekmesi (VİOP endeks + bilanço haftası).
- Sürüm etiketi v9.03 (uygulama başlığı + site).

## 2026-12-01 — Faiz, VİOP AI TRADER, teminat, backtest, favoriler, SENKRON (sw v152)
- 🏦 Nakit faizi: CASH_RATE 0.39 (kullanıcı: bot kurulduğundan beri ort. %39). runPaper boştaki nakde günlük faiz (st.intEarned, st.lastIntDay); ilk çalışmada intRetro: işlem geçmişinden günlük yatırılmış tutar → geriye dönük faiz + equityLog düzeltmesi (gerçek veri: 18.06'dan beri +67.383₺). /performans, gün sonu, uygulama AI TRADER kutusu.
- 📑 Teminat: bot/teminat.json (Gedik Yatırım VİOP sayfası __NEXT_DATA__, Takasbank 30.11.2026 PSR; 60 kontrat; teminat = p × fiyat × s; XU030D s=10). temRefresh haftalık (st.tem). Uygulama VİOP sekmesi kontrat başı teminat (site verisi tem; yoksa gömülü kopya). Takasbank sitesi otomatik erişimi reddediyor.
- 📑 AI TRADER VİOP defteri (st.fpos): güven ≥80 AL + pay vadeli → uzun; risk %0,5, teminat tek ≤%15 / toplam ≤%30 / nakdin ≤%50, en çok 3; vadeli fiyat = spot×(1+%39×kalan gün/365); kapanış stop/hedef/SAT/vade ≤1 gün/teminat kaybı (uzun %90 #320, kısa %50). SAT ≥80 → kısa da açılır, AL'da kapanır (#319). Sermayeye futVal (bot + uygulama _fv). Hisse defteri değişmedi.
- 📐 Backtest: portfolio-sim --json → bot/btsave.mjs → eagle_backtest.json; backtest.yml (Pazar + kod değişince) gist anahtarlarıyla; site "Backtest" sekmesi.
- ⭐ /favoriler: uygulama 📬 → "Favorileri bota aktar" (kopyala → Telegram); takip uyarıları WATCH + st.favs.
- SENKRON sekmesi kaldırıldı: 📬 kutusu altında 🔔 Bildirim ayarları (NotifSetup) + Gelişmiş (gist kimliği); "Gist'ten yükle" kalktı (AI TRADER zaten otomatik).
- Kontrol: site testleri veri ucu ağ sınırındaysa atlanır (GitHub'da gist CDN sınırı; kod hatası değil).

## 2026-12-01 — Teminat kullanıcı listesiyle doğrulandı (sw v153)
- Kullanıcının Fintables VİOP listesi (spot, yakın vade, PSR, teminat, kaldıraç): teminat = PSR × YAKIN VADE fiyatı × büyüklük (33/33 birebir). Gedik oranları kurum ekli ve tutarsız (×1,0–2,7) → esas Takasbank PSR (src takasbank); liste HALKB'den başladığı için A–G 19 hisse geçici Gedik oranı (src kurum, *). Kurlar/diğer endeksler çıkarıldı; XU030D + XAUUSD/XAGUSD/XPDUSD/XPTUSD. temRefresh Gedik değişimini Takasbank oranına aynı oranda yansıtır. marginOf yakın vade (spot×(1+%39×kalan gün)) ile; metaller USD/spot. Fintables otomatik erişimi 403.

- 2026-12-01: A–G 19 hisse de kullanıcı listesinden Takasbank oranı (52/52 takasbank, formül birebir).

## 2026-12-03 — Eski görünüm düzeltmesi + kod inceleme becerisi (sw v155)
- HATA: telefonda ara ara VİOP'suz eski görünüm — iOS bellekteki eski sayfayı geri getiriyor, ağdan-önce stratejisi tarayıcı HTTP önbelleğini (GitHub Pages 10 dk) atlamıyordu. Düzeltme: sw HTML isteği cache:no-store; uygulama window.__BUILD ile yayındaki sw.js sürümünü öne gelince/5 dk'da bir karşılaştırır, farklıysa bir kez yenilenir; controllerchange'da bir kez yenileme; register updateViaCache none. tools/check.mjs: __BUILD = sw CACHE zorunlu.
- .claude/skills/kod-inceleme/SKILL.md: kullanıcı kuralları + geçmiş hatalardan kontrol listesi.

## 2026-12-03 — Bildirim düzeni + endeks SAT hatası
- HATA: xu30Watch satırına (30 Kasım bayat koruma) eklenen `//` yorumu aynı satırdaki "yön değişmediyse gönderme" kodunu yuttu → XU030 SAT önerisi her 15 dk geldi. xu30Gate: NÖTR bildirim üretmez; yalnız son bildirilen yönden farklı yön, 2 tarama teyit, ≥90 dk ara.
- Tarama raporu 30 → 90 dk (slot = dakika/90). qMsg/flushQ: yeni AL, tetik, endeks dönüşü, VİOP endeks, MA20 limit, AI TRADER işlemleri kuyrukta → 90 dk raporunda tek mesaj + tek push (gün sonunda da boşalır). Anında: /alarm, portföy stop/sert düşüş, VİOP/varant uyarıları.

## 2026-12-03 — Bildirime basınca kutu açılmıyordu (sw v156)
- Telefondaki bildirime dokununca anlık postMessage iOS'ta / sürüm yenilemesinde kayboluyordu, iOS #/bildirim adresini de düşürebiliyor. sw notificationclick artık feybot-inbox önbelleğine open.json {id,t} yazar; uygulama (InboxBtn) açılışta ve öne gelince okur (≤10 dk), kutuyu o bildirimle açar, siler. Test: sw.test + duman testi.

## 2026-12-03 — ABD'den kullanım kolaylıkları (sw v157)
- 🏠 BIST sekmesi ana sayfa: BIST 100 alfabetik (bot gün sonunda Borsa MCP'den xu100; yoksa hacimce ilk 100), sağda günlük değişim (canlı dosya), arama + Enter. Hisse ekranında "← Geri" (geldiği sekmeye / ana sayfaya) + telefonun geri hareketi (history.pushState/popstate).
- ⚡ Hızlı tarama: data.mjs fetchDaily EAGLE_CACHE_DIR (trade.yml /tmp/eagle_cache) varsa 2y günde 1 kez, sonra 5 gün birleştirme. 25 hissede motor çıktısı birebir aynı (0/25 fark), ~%30 hızlı.
- 🩺 Sistem sağlığı (st.health scan/cmd/eod) + seansta 35 dk tarama yoksa uyarı (2 sa'te 1, canlı modda). Bildirim teşhisi: st.pushLast (/durum, site, uygulama 📬 ayarları: "bu cihaz kayıtlı mı", izin kapalı uyarısı).
- ✈️ Tek dokunuş Telegram: bot getMe → site verisi bot; uygulama favorileri t.me/<bot>?start=fav_… (≤64 karakter ≈10 hisse); bot /start fav_ işler.
- 🏆 Strateji ligi (/lig, site Backtest: srcVerdict). 🗺 Tema ısı haritası (site Piyasa).
- Model portföy (aylık 8 + 3 aylık 10, Pazartesi) zaten Model 10 karşılığı; ABD'deki gerçek aracı kurum emri bizde yok.

- 2026-12-03: BIST 100 listesi açık kaynaktan: TradingView tarama servisi (symbolset SYML:BIST;XU100, 100 hisse). Bot ana kaynak bu (haftalık), Borsa MCP yedek; uygulamanın gömülü yedek listesi de gerçek BIST 100 (sw v158).

- 2026-12-03: Yazı tipi: uygulama+site tamamen Mona Sans (ABD paneli), tnum rakam; Inter/SF kaldırıldı. Beceriler + tools/rep.py (güvenli tam metin değiştirme) + tools/yayinla.sh (sürüm+test+commit tek komut).

- 2026-12-03: Yükleme/önbellek yazıları kaldırıldı (hisse ekranı sarı kutu, grafik yer tutucu, fiyat başlığı, uzun dönem, haberler, dayanak, AI TRADER kaydı, site meta/xu30).

- 2026-12-03: Yazı tipi gömülü: standalone/fonts/mona-latin(-ext).woff2 (OFL), head'de @font-face + preload; eski @import (JS ile geç yükleniyordu → telefonda önce sistem yazı tipi görünüyordu) kaldırıldı.

- 2026-12-03: Yazı tipi farkının asıl sebebi: genel stilde Inter'e özel font-feature-settings 'cv11','ss01','cv02' + letter-spacing -0.011em (Mona Sans'ta alternatif rakam/harf). Kaldırıldı; tnum yalnız .tnum sınıfında.

- 2026-12-03: Mona Sans: ABD ile aynı Google bağlantısı + gömülü dosya birlikte.

- 2026-12-03: En güçlü 5 AL / En zayıf 5 SAT kutuları ve 'TARA sekmesine git' ipucu kaldırıldı (Hisse Tara'da var).

- 2026-12-06: Sekme adları/sırası; trader kutusu taşındı; iOS iç içe kaydırma düzeltmesi (iframe postMessage yüksekliği, alt boşluk 110px); excluded.json 'kalici' listesi (Tera + sertifika/fon).

- 2026-12-06: Bildirim: bistSeans() kapısı (hafta sonu uyarısı bitti), anlık öneri metni (giriş/stop/hedef), yalnız hacimce ilk 150 + hacim sırası (uygulama+bot); bildirim kutusunda hisse düğmeleri; Telegram düğmeleri kaldırıldı.

- 2026-12-06: Hisse Tara/kart uyumu: _ohlcLoad canlıdan bugünün mumunu ekler (açılış=ilk fiyat, uçlar=gün içi, hacim=20g ort.×seans payı). Teknik kartlar 'TEKNİK SİNYALLER' iç sekmesinde (La).

- 2026-12-06: Adlar/logolar: tools/meta.mjs → standalone/meta.json (KAP bist-sirketler + TradingView logoid); standalone/logos/TRALT.png (turkaltinisletmeleri.com). Ana sayfa araması tüm hisselerde.

- 2026-12-06: Temel veri: fundRefresh (canlı modda günde 1, TradingView) + goldLink (XAUTRY=GC=F×TRY=X, 120 gün, korelasyon/beta) → gist eagle_fund.json; uygulama FundRow (FİYAT sekmesi, grafik altı).

- 2026-12-06: Ana sayfa endeks şeridi (HomeIdx); tahvil geçmişi tbHist (CNBC); XUTUM/USDTRY EXTRA'ya eklendi; PİYASA'dan XU30Card çıkarıldı

- 2026-12-06: Grafik saatleri yerel saat (O→O0+offset, gün içi etiket, kripto mum etiketleri)

- 2026-12-06: Kayan bant ABD paneli ölçüleri

- 2026-12-06: SektorRotasyon kaldırıldı (ısı haritası ile çakışıyordu)

- 2026-12-06: Eski Koza/İpek kodları kaldırıldı (src, standalone-crypto)

- 2026-12-06: Gösterge denetimi: tools/indcheck.mjs; TV-tipi ATR/StochRSI K=3 ölçüldü, düşürdü, alınmadı

- 2026-12-06: Stop kancası (.claude/settings.json) — check.mjs

- 2026-12-06: AI?/Anthropic, backtest, pozisyon aç, TG gönder kaldırıldı; TV logosu kapalı; başlık ABD ölçüsü; tools/rmel.py

- 2026-12-06: Kritikler K1–K4 + kilitler

- 2026-12-06: 2026-12-06 (4): Hisse Tara karar 15 dk, vade sınıfı günlük; GÜN İÇİ adı; kısa vadeli dönüş kutusu; risk senaryoları ölçüldü (değişiklik yok); kripto motoru; kancalar + live.mjs

- 2026-12-06: 2026-12-06 (5): kripto çıkarıldı (standalone-crypto/ + uygulamadaki ölü kripto sayfaları, -18 KB); kriptoIQ yalnız abd-bot panel/kripto/

- 2026-12-06: 5. istek: geçmiş evrenle yeni taban B +%45,44 / +%41,65 (sabit listeyle +%52,74 idi). Ölçülen bayraklar canlıda kapalı: BC/MS/RR/NS/KS/E reddedildi; WH (bekle → limit emir) ve pivot diverjans motoru iki yolda toplamda tabanı geçti, ters yol test diliminde hafif altında → kullanıcı onayı bekleniyor. Uzlaştırma: canlı 36 / sim 37 poz, birebir eşleşme yok. Eylül-Kasım boşluğu simde de var (rejim, cron değil).

- 2026-12-06: 6. istek: deney aracı WH ≈ (geçme olasılığı %82/%86, test %71/%50) ve pivot diverjans ≈ (%98/%94, ters test %7) → ikisi de BEKLEYEN.md'de onay bekliyor; canlı trade mantığı değişmedi.

- 2026-12-06: 2026-12-06 7. istek: uygulama görünür hataları (XTUMY, tahvil, USD/TRY, altın, grafik çift fiyat, 1G 5 dk, sabit menü, seans bandı), Hisse Tara kart kararı + süzgeç nedeni, Eylül 2026 öncü formasyon ölçümü (tepeden önce güvenilir işaret yok; hisse: Supertrend aşağı dönüşü; piyasa: dağıtım alarmı %75) bota yalnız bilgi olarak.

- 2026-12-06: 2026-12-06 Hisse Tara: süzgeç yazısı kaldırıldı; yavaşlama kökü saveCache tam yeniden yazım + iptal edilmeyen vekil istekleri; _f15 ve paket 12 geri alındı (kullanıcıya sorulmamıştı).

- 2026-12-06: 2026-12-06 seans bandından '10:00'da açılır / 18:10'da kapanır' yazısı kaldırıldı (yanlış bilgi); kilitli.

- 2026-12-06: 2026-12-06 fb: tarayıcıdan 7 CORS vekilinin hepsi veri vermiyor (429/403/askı) → Hisse Tara 3 dk'da 11 hisse; kalıcı çözüm (bot 15 dk dosyası) ONERILER.md'de onay bekliyor.

- 2026-12-06: 8. istek: gün içi mumlar bottan (ptr.rt aylık gist m15/m5, arşiv ptr.hist m15_<hafta>, 26 hafta), Hisse Tara 0,9 sn · gölge etiket kapısı (≥20+20, ≥0,5 puan → canlı, /kural) · endeks karnesi (h_<ENDEKS> ix). Simülatör B değişmedi (+%45,44).

- 2026-12-06: 9. istek: menü düğmesi, XTUMY bot dosyası, ABD düzeltmeleri 1/2/5/7 (sigClose+caSkip canlı, simülatörde taban aynı; rsCap kapalı)

- 2026-12-07: 10. istek: kart hatası (ResizeObserver), Panel/XTUMY/m15 veri modunda, 4 kaynak + ABD #6 deneyleri (canlı değişmedi)

- 2026-12-07: RR3 canlıya alındı (bayraklar.json minRR=3). Simülatör tabanı B artık RR3'ü taşır.

- 2026-12-07: Gemini denetimi: deneyler kapalı (stAvoid, scoreEr varsayılan false), canlı değişmedi

- 2026-12-07: Etiket kapısı: st.ruleOn (onay) + st.ruleAsk (bir kez öneri); ruleOff kaldırıldı

- 2026-12-07: Kullanıcı kararları 1 evet 2 kapat 3 açık 4 yalnız arşiv; puan denetimi: AL puanı 5 yılda kenarsız, yüksek puan = uzamış giriş

- 2026-12-07: Simülatör artık canlının gün içi girişini ölçüyor: gün içi taban +29,75/+26,50 (9 ay), kapanış girişi +37,67/+34,77. Yeni bayraklar entryClose, maxExt varsayılan kapalı.

- 2026-12-07: 2026-12-07: sekme başlıkları ABD gibi 900 kalın; yazı tipi kilidi sekme istisnasıyla

- 2026-12-07: 2026-12-07: ABD 1-2-3-6: backtest.yml SRC kodu; pos.t0/kay → atif kaymaKarne; kuralSatir haftalık karne; /endeks

- 2026-12-07: 2026-12-07: ORB/TTM etiketi scanOne (orb, ttm) → pos.feat gi/orb/ttm + ideas; cfg.orbReq/ttmReq deney; ölçüm: üçü de ≈ KP, plasebo 16–54

- 2026-12-07: 2026-12-07 fb: ORB dakika<630; ideas et:1; check kilidi

- 2026-12-08: 2026-12-08 fb: ideasAdd açık fikir tekrarı yok; backtest.yml SIMRC + bt.json kontrolü; BEKLEYEN: Yeni AL günlük tekrar, düşüş rejiminde Yeni AL

- 2026-12-08: 2026-12-08: applySplits (data.mjs) + _splitFix (uygulama); h_ sv:1; veri turunda h_CCOLA sv yoksa histSave; bot/split.test.mjs

- 2026-12-08: 2026-12-08: --alolc ölçümü BEKLEYEN

- 2026-12-08: 2026-12-08 15. istek: entryClose canlı; alPrev; x30Ayi; applySplits(rows,ev,daily); perfStats sharpeX/sortino/faizUstu/kal; st.atla; bildirim-olc; live ÇIKTI

- 2026-12-08: İstek zinciri kuruldu (tools/istek.mjs, ortak kod); 16-17. istek

- 2026-12-08: S1 pivot diverjans canlı (kullanıcı 2026-12-08)

- 2026-12-08: Açılış öncesi rapor: bot/run.mjs runPreopenMode + trade.yml 09:45 çağrısı; ölçüm bot/acilis-olc.mjs (acilis-olc.json)

- 2026-12-08: Eşlik testi bot/parity.test.mjs · site pre bölümü · istekOzet (/durum + sağlık) · AGENTS.md

- 2026-12-08: MCP ısınma · bot/kapi.mjs + deney kapı satırı · site d.msg (5 mesaj)

- 2026-12-08: Telegram onayının bilgisayar tarafı (tools/istek.mjs onay-tg) veri tazeleme hassas sözü bekliyor

- 2026-12-10: Eagle Trader 23 Kasım'dan beri kilitli: savunma yalnız dip + dip soğumada (23 Aralık'a kadar); ölçüm kuralı değiştirmeyi desteklemedi

- 2026-12-10: Ölçüm aracı _olcBind/_olcBox (MidasChart + LWChartC)

- 2026-12-10: DOCO adı düzeltildi

- 2026-12-10: buzYok canlı (kullanıcı hassas onayı 2026-12-10); ölçüm 12 ay = taban, kapalı dönem +8,37 / B +8,72

- 2026-12-10: kullanıcı 2026-12-10 'evet yalnız acil + akşam özeti yap'

- 2026-12-10: kullanıcı hassas onayı 2026-12-10; bugünün saatleri canlı 5 dk mumlarından eklenir

- 2026-12-10: ABD S3; bilgi, kararı değiştirmez

- 2026-12-10: ABD check.mjs 📝; 38 metin, 25 ölçüm kaydı

- 2026-12-10: ABD panel nSync(feed) ile aynı yöntem

- 2026-12-10: AES-256-GCM + gzip, PBKDF2 310.000 tur; çözülemeyen şifre READ_FAILED (kağıt hesap asla sıfırlanmaz); yerel araçlar PANEL_KEY ortam değişkeniyle

- 2026-12-10: kullanıcı 2026-12-10

- 2026-12-11: ONCSM %1200 bedelsiz Yahoo'da kayıtsız: bolunme.json + uygulama, yalnız ONCSM geçmişi bir kez yeniden çekilir · kilit: ATR > %30 fiyat, stop ≤ 0, hedef > 2× giriş → aday atlanır · akış gövdesi 1500 → 4000, satır sınırında

- 2026-12-11: borsa.surucu.dev 2026-12-11 HTTP 503 (no available server); dosya 39/111 ile baştan yazılıyordu

- 2026-12-11: taze < %80 → eksikler günün kaydında; günde en çok 1 ek deneme, yalnız eksikler

- 2026-12-11: kapanış noktalarına oturur; başlık tek satır, telefonda grafik kaymaz; mum grafiği ve Eagle Trader grafiği aynı

- 2026-12-11: 5 dk dosyası 35 dk gecikse de 15 dk'ya düşmez; site zaten dakikada bir yeniler

- 2026-12-11: Yalnız gösterim; Eagle Trader, Yeni AL bildirimi ve karne değişmez

- 2026-12-11: Karar etkisiz/yalnız ölçüm; canlı işlem kuralı değişmedi

- 2026-12-11: 1G önceki kapanış, sağlık bilgisi, boşluk ölçümü, dağıtım aracı

- 2026-12-11: öneri listesi

- 2026-12-11: 2026-12-11: #213–#230 (ölçümler, 52H Zirve 10 ayrı modül, site sadeleştirme, KAL/KAPAT 365 gün + geriye dönük, sol menü, ago; BMN süzgeç hatası bulundu, canlıya alınmadı)

- 2026-12-12: 2026-12-12: #231 işaretçi 3 px düz nokta, #232 ONERILER-KIRILIM-SWING.md

- 2026-12-12: Soğuma canlıda kapalı (bayraklar.json coolOff, SOG0). Site "soğumada" kilidi de gösterilmez (run.mjs LIVE_FLAGS.coolOff).
- 2026-12-12: gecAl canlı (bayraklar.json): scanOne geç giriş AL'ini gec işaretiyle döner (io.gecTut), canlı tarama listelerden ayırır, yalnız runPaper cfg.gecAl ile görür.

- 2026-12-12: 2026-12-12: coolOff + gecAl canlı (kullanıcı onayı), yıllık kapı, UT gölge etiket, ES/TICK deneyleri ✗, bayrak kanıtı 12 ay

- 2026-12-12: 2026-12-12: iki kart kaldırıldı; 9 yıl: gecAl ve soğuma kaldırma kazandırıyor

- 2026-12-12: 2026-12-12: günlük mum 5 dk dosyasından güncellenir

- 2026-12-12: 2026-12-12: çizgi grafiklerin son noktası 5 dk sonucundan

- 2026-12-13: 2026-12-13: site XU030 gün içi çizgisi m5.json; ONERILER-ABD.md

- 2026-12-13: İstek defteri temizliği (#265): istek.mjs eski + kabulsüz istek açılmaz

- 2026-12-13: Kök düzeni (#267): eski öneri/tablo/devir notları arsiv/ altında

- 2026-12-13: Ölçüm raporu kimliği (#266): node tools/olc-kos.mjs --ad AD -- <ölçüm komutu>

- 2026-12-13: Canlı kural kapısı (#268): Pazar 09:00 UTC kapi-research.yml → eagle_kapi.json

- 2026-12-13: Canlıya alma (#269): canlı = ONAYLI ∪ /kural ac − kapat − kapıda kanıtı düşen
- 2026-12-13 (#255, Codex denetimi): ölçüm kaydı `bot/olcum-meta.mjs` (her deney/yıllık çıktıda meta), gerçek pencere adı (deney 9,0 ay + 3 ay kapalı dönem), yıllık kapıda bileşik ve faiz dahil ayrı, kümeli bootstrap (`kapi.mjs kumeBoot`, genis-olc "küme" sütunu), hayatta kalma yanlılığı not edildi; bayrak notlarına ikinci tur (deney2) eklendi, canlı değer değişmedi.
- 2026-12-13 (#256 Gemini denetimi): avgR kökü piramit eklemesinin riski R paydasında yoktu → düzeltildi + test · FK 9 yıl ve ORB/TTM ikinci ölçüm "geçersiz ölçüm" işaretli · SKER0 geçişi hazır (onay bekliyor) · run.mjs ✗ deney dalları budandı (TICK, ESB, E200, MOMK, Z52) → 324.9 KB. (#257) SEK sekPri=20 canlı (kullanıcı onayı, ilk ölçüm ≈, 9 yıl bekleniyor). (#258) uzun deneyler GitHub Actions `deney.yml`'de (Mac'te koşu yok).

- 2026-12-13: 2026-12-13: denetim düzeltmeleri + SEK canlı + bulut deney

- 2026-12-13: SEK (#270): onaylı, ℹ kanıt zayıf, kapatma ölçütü önceden yazılı

- 2026-12-13: İstek aracı (#275): çok oturum + çakışma

- 2026-12-13: İşlem eşleşmesi (#276): değişen işlem 0 → geçersiz

- 2026-12-13: Dairesel plasebo (#277)

- 2026-12-13: Çoklu deneme kapısı (#278): 0/133 BH

- 2026-12-13: Canlı bayraklar yeni kapıdan (#279)

- 2026-12-13: Gölge çıkış/stop/hedef (#280)

- 2026-12-13: Eğitim kuralı çerçevesi (#281)

- 2026-12-13: Portföy riski gölgesi (#282)

- 2026-12-13: Piyasa etiketleri (#283)

- 2026-12-13: BIST olay ölçümü + XU100 alfası (#284)

- 2026-12-13: GEC0 sızıntısı kök nedeni (gecAl süzgeci scanMap'ten önce) sim tarafında düzeltildi; deney.mjs hata metni stdout kuyruğu + sızan URL'ler (#285)
- 2026-12-13: Eğitim argüman düzeltmesi (#281)

- 2026-12-13: Simülatör tam işlem listesi (#281)

- 2026-12-13: GARCH boyutlama deneyi (#294)

- 2026-12-14: 2026-12-14 (#304): denetim deney paketi CI'da (deney + yıllık), coklu-kapi aileler, temettü düzeltmesi doğrulandı (mekanik hata yok; bedelsizde 2/142 Yahoo hatası), ön kayıt tools/DENEY-ON-KAYIT-2026-12-14.md

- 2026-12-15: #308 STG2 canlı (kullanıcı onayı, kapı ✗ / 9 yıl 4/10 bilerek, ℹ kanıt zayıf): tara.mjs stage2() önceki günün kapanışıyla Stage-2 etiketi (st2, simülatörle aynı tanım) · bayraklar.json stg2 · Eagle Trader dip olmayan AL yalnız Stage-2 · geri alma 20 poz ort. R < −0,17

- 2026-12-17: VİOP bayat fiyat düzeltildi (#312): eldeki kontrat sinyalsiz günde eski fiyatla kalıyordu; 2026-12-17 öncesi simülatör VİOP kâr/zararı geçersiz
- 2026-12-18: #316 Hisse Tara onayı canlı (kullanıcı "hisse tara onayını ekle"; #315 ölçümü hisse bazında ✗ ve portföy kapısı ✗ bilerek, ℹ kanıt zayıf): bayraklar.json onay15 · günlük AL yalnız 15 dk kararı (k15) da AL ise alınır, dip dahil, veri yoksa uygulanmaz · simülatör B saatlik vekil taşır, kapalı hâli ONAY0 · geri alma 20 poz ort. R < −0,31 · kapatma: /kural ONAY kapat
- 2026-12-18: #317 Eagle Trader savunması kaldırıldı (kullanıcı "botun savunmasını kaldır"): bayraklar.json savYok · XU100 < MA200 ve AL oranı < %40 artık yalnız bilgi; kalkan etkiler: yalnız dip, 2 poz, yarım risk, yarım ekleme, VİOP yeni uzun yasağı · simülatör kapalı hâli SAVVAR · geri getirme: /kural SAVYOK kapat
- 2026-12-18: #319 (kullanıcı kararı): Stage-2 süzgeci kaldırıldı (stg2 → kapali) · günlük zarar freni %3 → %2 (gunFren) · VİOP kısa açık (viopKisa: günlük SAT ≥ 80) · Hisse Tara onayı VİOP'ta da (uzun 15 dk AL, kısa 15 dk SAT) · hata: toplam teminat %30 sınırı aynı taramada birden çok açılışta işlemiyordu, düzeltildi · simülatör kapalı hâlleri STG2, FREN3, VKISA0

- 2026-12-20: VTEM canlı (#320): VİOP uzun pozisyonda teminat kapanışı %90 (kısa %50 kalır), kapatma /kural VTEM kapat

- 2026-12-20: #321 ORBG/TTMG deney senaryoları; canlı motor değişmez
- 2026-12-20: #319 ölçüm sonucu (CI 50609385580, 21c0a8f, VTEM'siz, 8,9 ay, faiz dahil getiri, normal / ters yol): yeni taban +%46,30 / +%44,56, düşüş %2,5 · Stage-2 açık olsaydı +%37,66 / +%37,78, düşüş %1,6–1,7 (p 0,87; son %40'ta Stage-2 önde: 10,19 ↔ 9,00) · VİOP kısa kapalı +%44,66 / +%43,17, düşüş %3,9–4,0 (p 0,41) · fren %3 ↔ %2: 54 işlemin hiçbiri değişmedi, geçersiz ölçüm · hiçbiri istatistik kanıt değil

- 2026-12-20: #321 ORB/TTM gün içi girişle ✗; canlı değişmez

- 2026-12-20: #324 .claude/hooks/klasor-kilidi.mjs (ABD ile birebir aynı)

- 2026-12-20 · #331 denetim kusurları: hisse ekranı 15 dk mumla çalışır → `last.ma200` orada hep boş; MA200 kutusu/yazısı günlük 200 kapanıştan (`_gun200`, `_maYazi`). Yeni açılan sembolün fiyatı sonraki tazelemeyi beklemez (`_acFiyat`). Arama kutusu telefonda alt satırda (`.sy-hd`).
- 2026-12-20 · #332 kullanıcı kararı: günlük zarar freni %1 (`FREN1`, ters hâli `FREN2` %2); ONAY/SAVYOK/VKISA/VTEM canlı kalır. Haftalık kapı 12 kuralla 5 saati aştı (iş kesildi) → parçalı: her pazar sonucu en eski 6 kural (`KAPI.PARCA`, `kapiSec`/`kapiBirles`), tazelik kural başına (`kapiKurallar`), iş akışı dosyası aynı.
- 2026-12-20: #330 ABC tespiti canlı taramada (bot/abc.mjs → scan.abc → bot.html s-abc); son 10 işlem günü, yalnız gösterim, Eagle Trader okumaz
- 2026-12-21: Eagle Trader bölümü açık VİOP pozisyonlarını gösterir (bot/fpos-site.mjs → trader.fpos → bot.html s-trader); değer teminat + vadeli K/Z içerir; yalnız gösterim
- 2026-12-21: #336 `eagle_signals.json` trader alanı tek yerden (bot/trader-site.mjs `traderSite`); her tarama + gün sonu yazılır (önce yalnız 90 dk raporu) · `trader.t` = yazım anı
- 2026-12-21: #337 endeks taraması ana kaynağı TradingView, MCP yedek (bot/endeks-tara.mjs); eksik kalırsa sonraki raporda yeniden (`st.idxGun`), boş endeks eski listeyi silmez. Kök: MCP 503 + günde tek deneme
- 2026-12-21: #338 mesajlardaki hesap değeri tek yerden (`hesapDeger`, bot/fpos-site.mjs): VİOP teminatı + vadeli K/Z dahil; gün sonu/DURUM//durum açık VİOP satırlarını yazar. Kök: 3 mesaj değeri kendi hesaplıyor, fpos'u unutuyordu

- 2026-12-21: GitHub kotası hesap başına 5.000 istek/saat, iki bot + yerel gh aynı hakkı paylaşır (12-21'de üç kez bitti, asıl tüketen bulunamadı). Bot artık 403'te GitHub mesajını + kalan hakkı yazar, yan gist yazmaları kota yenilenene kadar bekler, her süreç sonunda "GitHub kotası: X/5000" satırı düşer (bot/ghlimit.mjs, #339)
- 2026-12-21 #340: `bot/rr.mjs`: `rrDuz` kuruş yuvarlamasını geri alır, `direncOf` en yakın direnç · elenen adayda gerçek `rr` + `kur` (eski kayıtlarda oran hep 2R görünüyordu) · canlı nakit faizi 2026-12-22'den TCMB (%36, `nakitFaiz`); VİOP taşıma ve simülatör %39 kalır · `tools/deney.mjs` ana ölçüt faiz hariç işlem kârı · deneyler KH / YH / YH15 · `tools/kontrol.mjs` tek salt okur kontrol · kuru koşu ağ yazmaları içerikle eşlenir · cihaz düşünce Telegram
- 2026-12-21 #341: canlı R:R süzgeci 3 → 1,5 (bayraklar.json minRR, kullanıcı "Süzgeç 1,5 canlıya al"); motorun en düşük katı 1,5 → fiilen yalnız TOBO gibi yapısal hedefli aday elenebilir
- 2026-12-21 #342: genel tarama. Yayın aracı `tools/*.test.mjs` hepsini koşar (2 dosya dışarıda kalıyordu). Süzgeç ölçümü (9 ay, faizsiz işlem kârı, normal / ters yol, taban 1,5): eşik 3 +%18,3 / +%18,0 ↔ 1,5 −%2,5 / −%5,5 (geçme olasılığı %97–98, işlem bazında kanıt sınırda: p 0,11 / 0,05) · KH −%7,0 / −%7,2 ✗ · YH −%1,4 / −%4,8 ≈ · YH15 ≈ 1,5 ile aynı. Yeni AL (2 yıl): düşüşte −0,50R (n 140, tek dönem), yükselişte +0,12R
- 2026-12-21 #343 (son build): ⚖ `suzkarne.mjs` (1,5 sonrası işlemler oran + kurulum, 20'de rapor) · 💼 `param.mjs` Param Nerede + 🔧 bakım + gün sonu ölçümleri · 🎯 `stopk.mjs` (ABD ile aynı dosya) · 🧺 `tools/faktor.mjs` ZİRVE 10 SEPETİ: TCMB faizi ve %0,4 maliyetle 4 yıl yıllık +%16,3 ↔ nakit +%44,1 → ✗ canlıya girmez (eski "kenar" yalnız XU100'e göreydi) · DEVIR.md
- 2026-12-21 #343 Zirve 10, 10 yıl (2017-12 → 2026-11, TCMB faizi + %0,4 maliyet, `bot/deney-ci/olay-FAKTOR-20261221-2004.txt`): sepet yıllık +%63,9 ↔ nakit +%27,8 ↔ XU100 +%29,7, plasebo %100, en büyük aylık düşüş −%48 · nakde karşı aylık fark dönemler +4,6 / +5,8 / −1,2 puan → son dönem eksi, kapı ✗. %30 sepet + %70 nakit: +%41,0, düşüş −%9. Sınır: evren bugünkü 365 hisse (borsadan çıkanlar yok, sonuç iyimser); aynı faktör önceki 10 yıllık koşuda brüt +%45,7, bu koşuda +%66,8 çıktı (ayın hangi günü değiştirildiğine ve veri aralığına duyarlı)
- 2026-12-21 #344 ASELS logosu: yeni amblem (Mayıs 2026) aselsan.com simgesinden, zemin saydam → `standalone/logos/ASELS.png`; TradingView eski logoyu veriyor. Logo/meta.json değişince sürüm artmalı (sw cache-first)
- 2026-12-21 #343 OT/KAD8/GG70 faizsiz ölçütle (9 ay, süzgeç 1,5 tabanı, `bot/deney-ci/deney-{OT,KAD8,GG70}-20261221-195*.txt`): taban işlem kârı −%2,48 / −%5,45 · KAD8 +%3,35 / +%1,28 ama test %40'ta tabandan kötü (−0,85 / −3,29), düşüş %8,0 (taban %5,3), son dönem eksi, olasılık %69/%65 → ✗ · GG70 −%11,20 / −%11,15 → ✗ · OT hiçbir işlemi değiştirmedi: gün içi giriş süzgeci, `entryClose=true` (KP) canlıda olduğu için etkisiz → gereksiz. Üçü de kapalı kalır
- 2026-12-22 #345 CANLI ↔ SİMÜLATÖR: 37 canlı hisse işleminin 35'i bugünkü kurallardan (2026-12-08) önce açılmış; bugünkü kurallı simülatörle eşleşen 0/35 → eski zarar bugünkü motorun kanıtı değil. Simülatörün kendi isabeti de %16 (canlı %20), kâr az sayıda büyük kazançtan. 2026-09-03 → 11-23 arası hiç işlem yok (veri kaynağı bozuktu, 11-22'de onarıldı); ALBRK stopu bu yüzden geç → 🩺 fiyatsız pozisyon uyarısı · 🗓 `karartakvim.mjs`

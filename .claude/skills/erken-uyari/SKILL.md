---
name: erken-uyari
description: EAGLE EYE bistIQ erken uyarı — "düşüşü/yükselişi önceden yakalayabilir miyiz", "hangi formasyon önden haber verdi", "akıllı para çıkıyor mu", "piyasa dönüyor mu", "çöküşten önce ne görüldü", yeni öncü formasyon ekleme. Tek komut: node tools/erken-olc.mjs.
---
Dosyalar: `bot/erken-uyari.mjs` (saf dedektörler: DUSUS 14, YUKSELIS 6, genişlik uyumsuzluğu, `piyasaAlarm`) · `tools/erken-olc.mjs` (ölçüm) · `bot/erken-uyari.json` (sonuç; bot okur).
Ölçüm: XTUMY ≈ TradingView tüm hisseler − piyasa değeri ilk 100. Olay: 2026-08-28 tepe → 2026-11-02 dip (−%54). Hisse düzeyi göreli: en kötü üçte bir ↔ en iyi üçte bir, pencere olaydan 15 gün önce → 8 gün sonra, taban orana göre kaldıraç + 10 gün ileri getiri 3 dönem. Piyasa düzeyi: dedektörün tetiklendiği hisse oranı ≥ 2 × 2 yıllık ortalama = alarm, 20 gün sonra XTUMY.
Bulgular (2026-12-06):
- Tepeden ÖNCE güvenilir uyaran formasyon YOK; düşüş alarmlarının çakışması 2 yılda 22 kez = gürültü. "Kimse görmeden" tepe yakalamak bu veride kanıtlanmadı.
- Hisse: Supertrend aşağı dönüşü en çok düşenleri ayırdı (%45 ↔ %21, kendi tepesinden ~7 gün sonra, ana düşüş bacağından önce), 3 dönem 10 gün kenarı. Göreli güç kırılımı +9 ayırt. Hacimsiz zirve TERS çalışıyor.
- Piyasa: dağıtım günleri alarmı 5 kez, isabet %75, 20 günde XTUMY −%13,5. Supertrend yukarı alarmı 17 kez, %65, +%3,5 (11-04 dip teyidi). RSI pozitif uyumsuzluk dipten ~9 gün önce hisselerin %72'sinde ama alarm 20 günde −%5: erken = bıçak yakalama.
Botta (yalnız BİLGİ, run.mjs): `scanOne` → `ew:"stDonus"`; `/hisse` notu; rapordaki Rejim satırına `ewLine()` (isabet ≥65, 20 gün yön ≥2 puan, tarama ≥100 hisse). Yeni mesaj yok (bildirim-politikasi).
Kural: dedektör trade mantığına girmez. Önce cfg bayrağı + SCEN → `deney` → BEKLEYEN.md → kullanıcı onayı → `canliya-al`. Yeni dedektör: `DUSUS`/`YUKSELIS`'e tek satır, sonra `node tools/erken-olc.mjs` (bot/erken-uyari.json yenilenir). Yeni bir çöküş/ralli olunca olay tarihlerini değiştirip yeniden ölç.
- 2026-12-06: Bulgular gölge etiket olarak Eagle'a bağlandı (st = Supertrend aşağı dönüşü, dag = dağıtım alarmı; `/kural`). Canlıda kanıtlanırsa kendiliğinden devreye girer.

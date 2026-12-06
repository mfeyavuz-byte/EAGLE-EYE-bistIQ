---
name: olcum
description: Yeni sinyal, strateji, filtre ya da bildirim kuralı canlıya alınmadan önce ölçüm. Kural ancak üç dönemde aynı yönde, maliyet sonrası pozitif VE plasebonun %95 üstündeyse canlıya girer; değilse "bilgi / kenar yok" olarak gösterilir.
---
- Veri: Yahoo 5y (ya da ne varsa) günlük; `bot/data.mjs`. **Evren GEÇMİŞE GÖRE** (hayatta kalma yanlılığı yok): her hafta o günkü 20 g TL hacmiyle ilk 200, `bot/allsymbols.json` (607) − `bot/excluded.json`. Bugünkü listeyi (`symbols.json`) geçmişe uygulamak sonradan yükselenleri geçmişe taşır: 12 ay portföy testinde +%52,7 → +%45,4 (2026-12-06).
- Yöntem: dönemi 3'e böl; her dönemde isabet %, ortalama getiri (kayma ≈ %0.2 gidiş-dönüş düş; komisyon YOK, kullanıcı ödemiyor), XU100'e göre fazla getiri.
- **Plasebo zorunlu:** aynı dönemde rastgele giriş (500–1000 tekrar) → kuralın yüzdeliği ≥95 değilse "şanstan ayrışmıyor" (3 dönemde + olsa bile). Kenarı olmayan kuralın 3 dönemde de + çıkma şansı ~%12,5.
- **Kural sayımı:** `bot/kural-defteri.json` (ölçülen her kural bir satır). Yeni ölçümü `--kaydet="ad"` ile ekle; raporda "N kural → ~N×%12,5 şansla tutarlı" yaz.
- **Faiz engeli:** portföy kuralında pozisyon × gün × %39 (nakit faizi) ile işlem K/Z kıyaslanır (`bot/atif.mjs` `hurdle`). Engeli geçmeyen kural "nakit daha iyi".
- Portföy etkisi: `bot/portfolio-sim.mjs` (12ay --saatlik, iki yol: normal + `--ters-yol`; eğitim %60 / TEST %40). Yeni ayar `runPaper` cfg bayrağı olarak eklenir (varsayılan kapalı), SCEN'e satır; **iki yolda da B'yi geçmezse canlıya girmez** ve kullanıcıya sorulur.
- Sonuç kaydı: `bot/btsave.mjs` → gist `eagle_backtest.json` (site Backtest: faiz hariç, plasebo, evren, puan → isabet). Karşılaştırma tabanı: hafıza `measurement-baseline`.

## Hızlı şablon
`tools/olc-sablon.mjs` → `KURAL(d,i)` yaz → `node tools/olc-sablon.mjs --y=5y --h=5,10 --maliyet=0.2 [--evren=pit] [--kaydet="kural adı"]`. Çıktı: 3 dönem, plasebo yüzdeliği, "✓ TUTARLI" ya da "kenar yok", kural sayımı. 15 dk / kaynak bazlı: `bot/src-backtest.mjs` (plasebo + puan dilimleri + sayım dahil).

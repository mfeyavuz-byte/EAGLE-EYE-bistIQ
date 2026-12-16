# Deney ön kaydı · 2026-12-17 · hacimli sert düşüş süzgeci · sonuç GÖRÜLMEDEN yazıldı
Kullanıcı: "Evet, ölç". Yalnız ölçüm: canlı bayrak ve canlı davranış değişmez, ağır koşu yalnız CI.

**Nereden:** ABD #97 hunisi. Orada yalnız bu süzgeçte elenen hisseler işlem başı −%1,19, geçenler +%0,48 (o gün S&P evreni). ABD'de portföy katkısı ayrıca ölçülmedi. Orada çalışması burada çalışacağını göstermez.

**Tanım (ABD canlısından aynen, BIST'e göre ayar YOK):** son 10 günde hacmi önceki 50 gün ortalamasının ≥ 3 katı olan günler içinde mutlak en büyük hareket ≤ −%5.

| Senaryo | Ne |
|---|---|
| SOK (asıl) | Dip olmayan AL, süzgeç varsa alınmaz |
| SOKD (ikincil) | Dip AL'de de alınmaz |

| Ölçüm | Koşu | Geçme şartı |
|---|---|---|
| Portföy | deney SOK, SOKD | `tools/deney.mjs` kapısı: iki yol, değişen işlem ≥ 10, BH, DSR |
| 9 yıl | yillik SOK, SOKD | ≥ 6/10 yıl taban üstü, toplam büyük, düşüş ≤ taban + 3 puan |
| Hisse olayı | olc GENIS | "Motor AL trend + hacimli sert düşüş" farkı, "yok" olandan seçim ve sınama döneminde düşük olmalı |

- Üçü birden tutarsa "kapıyı geçti". Portföy geçmez ama hisse olayı tutarsa yalnız etiket önerilir. Değişen işlem < 10 → ölçülemedi.
- İki yeni deneme sayılır. Eşik sonuçtan sonra değişirse yeni ad + yeni deneme. Canlıya alma yalnız kullanıcı onayıyla.
- Sınır: BIST'te −%10 taban sınırı var, sert haber birkaç güne yayılabilir. Evrende borsadan çıkan hisse yok (iyimser).

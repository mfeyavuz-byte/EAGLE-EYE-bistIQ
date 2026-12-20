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

## SONUÇ (2026-12-20, CI koşuları 2026-12-16) · canlı değişmedi
| Ölçüm | SOK (asıl, dip olmayan AL) | SOKD (ikincil, dip AL de) |
|---|---|---|
| Portföy, 9 ay | +%45,65 ↔ taban +%45,57 · değişen işlem 21, fark −184₺ · p 0,49 · DSR %1 → geçmedi | +%46,38 ↔ taban +%45,57 · değişen işlem 27, fark +3.234₺ · p 0,07 · DSR %11 → kapıdan geçmedi |
| 9 yıl | ✗ 1/10 yıl (128,4 ↔ 128,5) | ✓ 8/10 yıl (132,3 ↔ 128,5) |
| Hisse olayı (olc GENIS, ilk tablo) | trend AL: seçim +0,14 · sınama +0,49 → zarar yok, süzgeç gereksiz | dip AL: seçim −1,03 · sınama −0,64 · plasebo 0 → kaçın |

- SOK: üç ölçümde de dayanağı yok. ABD'deki etki BIST'in trend alımlarında görülmedi.
- SOKD: hisse olayı ve 9 yıl tuttu, portföy kapısı tutmadı (deflated Sharpe %11 < %95). Ön kayda göre yalnız etiket: dip AL uyarısı #313 ile eklendi, alım kararı değişmez.

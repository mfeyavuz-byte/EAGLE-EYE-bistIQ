---
name: uygulama-duzenle
description: Sıkıştırılmış tek dosya uygulama (standalone/index.html, ~1 MB) ve site (standalone/bot.html) üzerinde güvenli, az token'lı düzenleme. Dosyayı asla baştan okuma; grep ile yeri bul, tools/rep.py ile tam metin değiştir.
---
1. Bul (az çıktı): `grep -o ".\{0,80\}ARANAN.\{0,80\}" standalone/index.html | head -3` (Türkçe karakter: `ı` gibi kaçışlı da olabilir).
2. Değiştir (eşleşme sayısı tutmazsa yazmaz):
```bash
python3 tools/rep.py standalone/index.html 1 <<'X'
ESKİ METİN
===>
YENİ METİN
X
```
Kurallar:
- `//` yorumu kodu yutar → `/* */`. Yeni hook koşullu `return`'den önce. Yeni bileşen `function SigCard` önüne kardeş olarak.
- Hisse ekranında iki gösterge satırı var (`o.signals`, `B.signals`) → ikisine de ekle. Menü iki yerde (masaüstü + mobil) → ADET 2.
- Hisse açan yeni yol `go()` üzerinden (geri yığını). Yazı tipi `T.font`/`T.fontD` (Mona Sans, ABD paneliyle aynı); sabit yazı tipi yazma.
- Uygulama/site gist'e yazmaz. Bitince `yayinla` becerisi.

## Cerrah (2026-12-06, tercih edilen yol)
`python3 tools/cerrah.py rep|sil|ekle|geri DOSYA …`: sayım doğrulama + otomatik yedek + blok sınırı denetimi. `sil` KOŞUL&& bitişinden keser, IIFE `()` dahil; sonu `,`/`)` değilse yazmaz. Sonra `node tools/check.mjs`. Elle end_of çağırma (iki kez yanlış sınır oldu).

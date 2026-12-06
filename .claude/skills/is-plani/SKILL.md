---
name: is-plani
description: EAGLE EYE bistIQ'da çok maddeli / büyük her istekte (mega mesaj, "hepsini yap", "devam", birden çok konu) İLK adım — isteği maddelere böl, IS-LISTESI.md'ye yaz, yan panelde göster, her maddeyi doğru beceri + dosyaya eşle, sırayla bitir, sonunda kanıt tablosu ver.
---
# İş planı (mega istek)
1. İsteği tek tek maddelere böl → `IS-LISTESI.md` (Kritik · Ana sayfa/hisse · Hisse Tara · PİYASA/VİOP/Site · Motor · Süreç). Her madde tek satır, `- [ ] K1. …`.
2. `SendUserFile` ile `IS-LISTESI.md`'yi **render** olarak gönder (kullanıcı sağ panelde görür). Her grup bitince işaretle (`- [x]`) ve yeniden gönder.
3. Her maddeyi beceriye eşle: arayüz → `uygulama-duzenle` + `ui-bilesen` · yeni kural/sinyal → `olcum` · bildirim → `bildirim-politikasi` · veri → `veri-kaynaklari` · yer bulma → `proje-hafizasi`.
4. Sıra: kullanıcıyı en çok kızdıran (görünür hata) → kritik → küçük metin işleri (toplu, tek betik) → motor (ölçerek) → süreç.
5. Benzer metin silme/değiştirmeleri TEK python betiğinde topla (`rep(a,b,n)` sayım kontrollü); React öğesi silmek için `tools/rmel.py` (`end_of`).
6. Her grup sonunda: `node tools/check.mjs` + duman testi → `tools/yayinla.sh "mesaj"` (commit). Push'u kullanıcı yapar.
7. **Kapanış rutini (kullanıcı 2026-12-06, her büyük işte kendiliğinden, sormadan):** commit öncesi `fb` (kod-inceleme: değişen dosyalar + kuru tarama) → `cd` (`node tools/live.mjs`) → kısa beceri önerisi (oneri: yalnız bu işte yaşanan sürtünmeden, kanıtlı, en fazla 3; önceki listeleri tekrar etme) ONERILER.md'ye → hepsi AYNI commit'te (ONERILER.md, BEKLEYEN.md dahil; çalışma ağacında commit edilmemiş dosya bırakma).
8. Bitişte **kanıt tablosu**: madde · ne yapıldı · commit · doğrulama (test/ölçüm sayısı). Yapılamayan varsa açıkça yaz.
Token: dosyayı baştan okuma (grep/`ff.py`), aynı yeri iki kez okuma, ara rapor kısa.

## Kalıcılık (2026-12-06)
Mega mesajı İLK yanıtta IS-LISTESI.md'ye yaz (sohbet özetlenince kaybolmasın). Her commit'te biten maddeleri [x] yap ve commit'e dahil et. "devam" = listede [ ] kalan her şey. Son rapor: madde → kanıt (commit, test sayısı, ölçüm sayısı) tablosu + `git push` komutu.

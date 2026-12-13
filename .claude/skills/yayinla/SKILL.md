---
name: yayinla
description: EAGLE EYE bistIQ'da her iş bitiminde commit hazırlama. Sürüm artırma (sw CACHE + __BUILD), tüm testler, PROJECT.md notu ve commit tek komutta; sonra kullanıcıya git push komutu. "commit", "bitir", "yayınla" veya bir iş tamamlandığında kullan.
---
Tek komut (kendi kendine sürüm artırır, test düşerse commit etmez):
```bash
tools/yayinla.sh "emoji + kısa Türkçe başlık · madde · madde" "PROJECT.md için tek satır not"
```
- Bot kodu değiştiyse önce kuru tarama: `env -u GH_GIST_TOKEN -u GIST_ID -u TG_TOKEN -u TG_CHAT EAGLE_CACHE_DIR=/tmp/ec EAGLE_MODE=manual timeout 400 node bot/run.mjs 2>&1 | grep -ci "TypeError\|ReferenceError\|is not a function"` → 0.
- jsdom yoksa: `npm i --prefix <scratchpad>/jd jsdom@24` ve `JSDOM_DIR` ver.
- **Push'u kullanıcı yapar.** Son mesaj: yapılanlar (kısa), doğrulanamayanlar, ve `cd ~/Desktop/bist-bot && git push` (bash bloğu).


## İstek zinciri (2026-12-08)
Komut artık `ISTEK=<no[,no]> tools/yayinla.sh "mesaj" "not"` — istek no yoksa commit YOK. Kapsam dışı dosya varsa `DISI="gerekçe"` (rapora en üste yazılır). Hassas bölge (canlı akış dosyaları, sırlar, iş akışı izinleri, kilit dosyaları) yalnız `--hassas` işaretli istekle. Commit sonrası `node tools/istek.mjs teslim N`; onayı yalnız kullanıcı verir.

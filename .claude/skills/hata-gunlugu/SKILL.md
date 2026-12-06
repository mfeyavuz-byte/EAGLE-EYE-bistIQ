---
name: hata-gunlugu
description: EAGLE EYE bistIQ'da bir hata düzeltildiğinde (her "fix", "bozuk", "çalışmıyor", "yine olmuş" sonrası) kökünü tek satırla kod-inceleme kontrol listesine ve PROJECT.md'ye ekle; mümkünse tools/check.mjs'e kilit yaz — aynı hata bir daha olmasın.
---
1. Kök neden tek cümle (belirti değil): örn. "Hisse Tara günlük mum, kart 15 dk → AL/SAT uyuşmazlığı".
2. `.claude/skills/kod-inceleme/SKILL.md` kontrol listesine `- [ ] <kök> → <nasıl kontrol edilir>` ekle.
3. Tekrar edebilecekse `tools/check.mjs` "KULLANICI KİLİTLERİ" bloğuna regex kilidi ekle (geri gelirse commit edilemez).
4. `tools/yayinla.sh "…" "PROJECT.md notu"` ile commit (2. argüman PROJECT.md'ye tarihli satır ekler).

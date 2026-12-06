---
name: ui-bilesen
description: EAGLE EYE bistIQ uygulama/site arayüz kalıpları — yeni kart, liste satırı, iç sekme, rozet, grafik, alt bilgi eklerken tek stil. Sade, şık, açık tema (ABD / The New Money ile aynı).
---
Renk: metin #231F20 · ikincil #6B6768 · soluk #A3A0A1 · çizgi #E2E2E2 / #F1F1F0 · zemin #F6F6F5 · AL #387744 (zemin #EAF4EA) · SAT #D54D4D (zemin #FBEAEA) · vurgu #9BCD9D · altın #E0A800.
Yazı: Mona Sans 15px/1.45 400; etiket 600; başlık en çok 700 (800/900 YASAK, kilitli). Satır: ad 15px kalın + alt satır 12px ikincil.
Kalıplar: kart `{background:"#fff",border:"1px solid #E2E2E2",borderRadius:8,padding:"10px 12px"}` · iç sekme = büyük harf başlık, seçili altı 2px çizgi · rozet = AL/SAT + "%güven" · grafik = `MidasChart` (hd:1 hisse ekranında başlık tekrarı yok) · alt bilgi = `AppFoot` (her sayfada tek).
Yasak: ' — ' (':' ya da ','), 🤖 (🦾), satırda 🔥/⚡ yığını, statik kalıp uyarı (dinamik değilse koyma), "yükleniyor…" yazıları.
Dokunulabilir her sembol → `_openH(sym)` (uygulama) / `openSym` (site).

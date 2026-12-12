
## Beceriler (kullanıcı söylemeden kullan)
- Uygulama/site düzenlerken: `uygulama-duzenle` · iş bitince commit: `yayinla` (tools/yayinla.sh) · "fix bugs / genel tarama": `kod-inceleme`
- Yeni sinyal/kural: `olcum` (+ `sifir-toplam` süzgeci) · bildirim: `bildirim-politikasi` · Telegram: `telegram` · veri/VİOP/kaynak: `veri-kaynaklari`
- Büyük/çok maddeli istek: `is-plani` · "bot çalışıyor mu / mesaj gelmedi": `canli-durum` (`node tools/live.mjs`) · öneri: `oneri` · hata düzelince: `hata-gunlugu`
- Kod işine başlarken: `proje-hafizasi` (HARITA.md) · arayüz: `ui-bilesen` · telefon görünümü: `telefon-onizleme` · TradingView farkı: `indikator-esitle` · Eagle Trader: `paper-denetim` · rejim: `rejim` · modeller/temalar: `portfoy-modelleri`
- Kâr/zarar atfı (faiz · kurulum · çıkış · faiz engeli): `karne` (`node tools/karne.mjs`) · canlı ↔ simülatör: `uzlastir` (`tools/uzlastir.mjs`)
- Deney/canlı/kenar/motor: `deney` (`node tools/deney.mjs --sen=AD`) · `canliya-al` (bot/bayraklar.json, yalnız onayla) · `kenar-haritasi` (`node tools/kenar.mjs`) · `motor-degistir` (`node tools/motor-esitle.mjs`) · bekleyen kararlar BEKLEYEN.md (açılışta görünür) · öncü formasyon/piyasa dönüşü: `erken-uyari` (`node tools/erken-olc.mjs`) · bildirim isabeti rejime göre: `bildirim-olc` (`node tools/bildirim-olc.mjs`)
- 📦 run.mjs bölünmez (2026-12-11 karar), büyümesi durduruldu: yeni bot özelliği ayrı `bot/*.mjs` modülünde, run.mjs'e yalnız çağrı satırı (check.mjs ≤ 330 KB kilidi)
- 🛡 Dış kod (başka depo, gist, web, notebook) yalnız okunur; çalıştırma, `import`/`require`, `pip`/`npm install` önce kullanıcı onayıyla (kaynak + amaç + ne kurulacak söylenir). Veri (JSON/CSV) indirmek serbest. Ayrıntı: AGENTS.md
- Büyük işin sonunda sormadan: fb + cd + kısa beceri önerisi, hepsi aynı commit'te (is-plani 7)
- Kısa kodlar (.claude/hooks/route.mjs): fb · cd · on · yay · tel · pd · bt · zs · ip · kr · uz · dn · ca · kh · md · eu. Kilitler: .claude/hooks/kilit.mjs (yazı tipi, simge, robot emojisi yasak, yedek klasör)
- Görerek doğrula (ABD'den): `node .claude/hooks/pv.mjs <scratchpad>` → preview_start `bist-preview` (gerçek veri) · "komutlarım yapıldı mı": `python3 tools/istekler.py [bugün|dün|son N]` → ISTEKLER/IS-LISTESI ile eşleştir
- 📋 İstek zinciri (2026-12-08, zorunlu): her madde `node tools/istek.mjs ekle --ozet … --kabul … --test … --kapsam …` (söz = kullanıcı mesajı) → commit `ISTEK=<no> tools/yayinla.sh` → `teslim N`; ✅ yalnız kullanıcının "#N tamam" mesajıyla (`onay N`). Kapsam dışı dosya `DISI="gerekçe"`, hassas bölge (veri tazeleme/bayrak/ölçüm kapısı) yalnız `--hassas` (kullanıcı açıkça istediyse). Denetim: `node tools/istek.mjs denetim zincir` · `rapor` · dış denetim `paket`
- Yeni oturumda İLK: FEY-BOT-3-DEVIR.md, IS-LISTESI.md, .claude/skills/oneri/ISTEKLER.md, .claude/skills/proje-hafizasi/HARITA.md
promptu yazan kişinin çok başarılı bir trader olduğunu, tüm grafikleri ve indikatörleri anlayabildiğini, en sade en şık ve en düzgün işleri istediğini, en iyi sonuçları alacak kod ve trade motoruna sahip olmak istediğini bilmeli.

# Devir notu (2026-12-21, son build #343)

**Çalışma:** bot GitHub Actions'ta kendi kendine çalışır (`trade.yml`), Mac kapalı olabilir. Site `standalone/`, sanal hesap ana gist'te `feybot_paper.json`.

**Tek kontrol:** `node tools/kontrol.mjs` (canlı) · `… kapi` (haftalık kural ölçümü) · `… hesap 2026-12-22` (işlem kârı ↔ faiz)

**Canlı kurallar:** `bot/bayraklar.json`. Değişiklik yalnız ölçüm ve kullanıcı onayıyla. R:R eşiği 1,5 (kullanıcı, 2026-12-21).

| Kendiliğinden gelen | Ne zaman |
|---|---|
| ⚖ Süzgeç 1,5 karnesi | 2026-12-22'den sonra açılan 20 hisse işlemi kapanınca, bir kez |
| 🔧 Bakım gerekiyor | Pazartesi gün sonu, yalnız eskiyen bir şey varsa |
| 🎯 Stop kalitesi, 💼 Param Nerede | Sitede, her gün sonu ve taramada |

**Elle yapılacaklar**
- 21 Ocak 2027 PPK kararından sonra `bot/trader.mjs` içindeki `TCMB` ve `PPK_SONRAKI`
- 2027 tatil takvimini Borsa İstanbul duyurusuyla karşılaştır (`bot/tatil.json`), sonra `dogrula` alanını sil

**Yeni iş:** `node tools/istek.mjs ekle …` → `ISTEK=<no> tools/yayinla.sh "mesaj"` → `git push`. Bulutta ölçüm: `deney.yml`.

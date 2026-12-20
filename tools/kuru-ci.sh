#!/bin/bash
# 🧪 KURU KOŞU (bulut, #291): bir bot modunu ÖNCEKİ commit'in koduyla kaydet + oynat, YENİ commit'in koduyla aynı okumaları oynat, karşılaştır.
# Veri dosyaları (bot/*.json, defter…) iki tarafta da önceki commit'inki → yalnız kod farkı ölçülür. Ağ yazması / Telegram / gist yazımı yok (tools/kuru.mjs).
# Okumalar runner dışına çıkmaz (artifact yok). Kullanım: tools/kuru-ci.sh <mod> <önceki-commit>   (mod: summary|preopen|portfolio|data|live|cmd|poll|manual|komut)
set -o pipefail; M=$1; BASE=$2; H=$PWD; T=${RUNNER_TEMP:-/tmp}/kuru-$M; rm -rf $T; mkdir -p $T/kc
git worktree add -q --detach $T/a $BASE || exit 1
cp -R $T/a $T/b   # b = önceki commit (veri) + yeni commit'in bot kodu
for f in $H/bot/*.mjs; do case $f in *.test.mjs) ;; *) cp $f $T/b/bot/ ;; esac; done
for d in a b; do cp $H/tools/kuru.mjs $H/tools/kuru-karsilastir.mjs $T/$d/tools/; done
KM='/yardim|/durum|/hisse THYAO|/karne|/karnem|/perf|/piyasa|/endeks|/viop|/altin|/metaller|/faiz|/model|/takvim|/tema|/portfoy|/pozisyonlar|/haftaozet|/lig|/kural|/alarmlar|/favoriler|/bildirim|/vadeli|/varant|/yorum THYAO|/takip|/ekle ASELS|/cikar ASELS|/alarm THYAO 300|/push|/komutlar'
EM=$M; KK=""; [ $M = komut ] && { EM=cmd; KK=$KM; }
kos() {   # $1=kaydet|oynat $2=dizin $3=etiket
  ( cd $T/$2 && env -i HOME=$HOME PATH=$PATH TZ=Europe/Istanbul KURU=$1 KURU_GH_TOKEN="$( [ $1 = kaydet ] && echo "$KURU_GH_TOKEN" )" KURU_KOMUT="$KK" \
    KURU_DOSYA=$T/oku.json KURU_CIKTI=$T/$3.json EAGLE_MODE=$EM EAGLE_CACHE_DIR=$T/kc GH_GIST_TOKEN=kuru GIST_ID="$GIST_ID" TG_TOKEN=kuru TG_CHAT=0 \
    timeout 1500 node --import ./tools/kuru.mjs bot/run.mjs > $T/$3.log 2>&1 ); echo "$3 ($1, $2) çıkış=$? · $(wc -l < $T/$3.log) log satırı"; }
kos kaydet a A; kos oynat a A2; kos oynat b B
# 📝 #333 BEYANLI FARK: yeni commit mesajında "KURU-FARK: komut,manual" (ya da "KURU-FARK: hepsi") → o modlardaki fark bilinçli sayılır (log'da ⚠, iş yeşil)
KURU_BEYAN="$(git -C $H log -1 --format=%B | grep -oE 'KURU-FARK: *[a-z,]+' | head -1 | sed 's/KURU-FARK: *//')" KURU_MOD=$M node $H/tools/kuru-karsilastir.mjs $T/A2.json $T/B.json | tail -12 | cut -c1-600

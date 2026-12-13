#!/bin/bash
# Kullanım: ISTEK=<no[,no]> [DISI="gerekçe"] tools/yayinla.sh "commit mesajı" ["PROJECT.md notu"]   — sürüm artırır (uygulama/site değiştiyse), tüm testler, commit. Push'u kullanıcı yapar.
set -e; cd "$(dirname "$0")/.."; J=${JSDOM_DIR:-$HOME/.cache/eagle-jsdom}
# 📋 İSTEK ZİNCİRİ (2026-12-08): her commit deftere bağlı (söz + kabul + kapsam + kanıt) · kapsam dışı dosya DISI beyanı ister · hassas bölge yalnız açık istekle · bakım: ISTEK=- (rapora "isteksiz commit" diye düşer)
[ -z "$ISTEK" ] && { echo "❌ ISTEK=<no> gerekli — önce: node tools/istek.mjs ekle --ozet … --kabul … --test … --kapsam …  (bakım: ISTEK=-)"; exit 1; }
TR=""; if [ "$ISTEK" != "-" ]; then node tools/istek.mjs kontrol "$ISTEK" || exit 1; TR="İstek: $(echo "$ISTEK" | tr ', ' '\n\n' | grep . | sed 's/^#*/#/' | tr '\n' ' ' | sed 's/ $//')"; fi
if git status --porcelain standalone | grep -qE "index.html|bot.html"; then o=$(grep -oE "feysbot-v[0-9]+" standalone/sw.js|head -1); v=feysbot-v$(( ${o#feysbot-v} + 1 ))
  git diff HEAD -- standalone/sw.js | grep -q "^+.*CACHE" || { sed -i '' "s/$o/$v/" standalone/sw.js; sed -i '' "s/window.__BUILD='$o'/window.__BUILD='$v'/" standalone/index.html; sed -i '' "s/var SITEV='$o'/var SITEV='$v'/" standalone/bot.html; echo "sürüm $v"; }; fi
node tools/check.mjs | tail -1
# testler tek komutta, paralel (node --test her dosyayı kendi sürecinde koşar: run.mjs durumu dosyalar arasında karışmaz) · 2026-12-13: 86 sn → ~11 sn
node --test --test-reporter=tap bot/*.test.mjs tools/sw.test.mjs >/tmp/t.log 2>&1 || { grep -E "✗|^not ok" /tmp/t.log; exit 1; }; echo "testler ✓ ($(grep -c '^ok ' /tmp/t.log) dosya)"
if git status --porcelain | grep -q standalone/ && [ -d "$J" ]; then JSDOM_DIR=$J timeout 150 node tools/smoke.mjs >/tmp/s.log 2>&1; grep -q "✗" /tmp/s.log && { grep "✗" /tmp/s.log; exit 1; }; echo "duman ✓ ($(grep -c "✓" /tmp/s.log))"; fi
for f in .github/workflows/*.yml; do ruby -ryaml -e "YAML.load_file('$f')" || exit 1; done
[ -n "$2" ] && printf '\n- %s: %s\n' "$(date +%F)" "$2" >> PROJECT.md
git checkout -- .claude/launch.json 2>/dev/null; git add -A && git commit -qm "$1
${TR:+
$TR}

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git log --oneline -1 | cut -c1-8 && git status -sb | head -1

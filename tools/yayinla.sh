#!/bin/bash
# Kullanım: tools/yayinla.sh "commit mesajı" ["PROJECT.md notu"]   — sürüm artırır (uygulama/site değiştiyse), tüm testler, commit. Push'u kullanıcı yapar.
set -e; cd "$(dirname "$0")/.."; J=${JSDOM_DIR:-/private/tmp/claude-501/-Users-fey-Desktop-bist-bot/4f430827-59a5-462f-862c-b192dfa6655f/scratchpad/jd}
if git status --porcelain standalone | grep -qE "index.html|bot.html"; then o=$(grep -oE "feysbot-v[0-9]+" standalone/sw.js|head -1); v=feysbot-v$(( ${o#feysbot-v} + 1 ))
  git diff HEAD -- standalone/sw.js | grep -q "^+.*CACHE" || { sed -i '' "s/$o/$v/" standalone/sw.js; sed -i '' "s/window.__BUILD='$o'/window.__BUILD='$v'/" standalone/index.html; echo "sürüm $v"; }; fi
node tools/check.mjs | tail -1
for t in bot/*.test.mjs; do node "$t" >/tmp/t.log 2>&1 || { echo "FAIL $t"; grep "✗" /tmp/t.log; exit 1; }; done; echo "bot testleri ✓"
node tools/sw.test.mjs >/tmp/t.log 2>&1 && echo "sw ✓" || { tail -5 /tmp/t.log; exit 1; }
if git status --porcelain | grep -q standalone/ && [ -d "$J" ]; then JSDOM_DIR=$J timeout 150 node tools/smoke.mjs >/tmp/s.log 2>&1; grep -q "✗" /tmp/s.log && { grep "✗" /tmp/s.log; exit 1; }; echo "duman ✓ ($(grep -c "✓" /tmp/s.log))"; fi
for f in .github/workflows/*.yml; do ruby -ryaml -e "YAML.load_file('$f')" || exit 1; done
[ -n "$2" ] && printf '\n- %s: %s\n' "$(date +%F)" "$2" >> PROJECT.md
git add -A && git commit -qm "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git log --oneline -1 | cut -c1-8 && git status -sb | head -1

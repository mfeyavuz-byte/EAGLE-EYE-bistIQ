#!/usr/bin/env python3
"""CERRAH: sıkıştırılmış tek dosyada güvenli düzenleme (rep.py + rmel.py birleşik). Her işlemde: sayım doğrulama, otomatik yedek, sınır denetimi.
  python3 tools/cerrah.py rep DOSYA ADET   <<< 'ESKİ\n===>\nYENİ'     tam metin değiştir (ADET tutmazsa yazmaz)
  python3 tools/cerrah.py sil DOSYA 'KOŞUL&&' ['ARDINDAN_GELEN']       ,KOŞUL&&<element|IIFE()> bloğunu sil (öndeki virgülle)
  python3 tools/cerrah.py ekle DOSYA 'ÇAPA' önce|sonra <<< 'METİN'     tekil çapanın önüne/arkasına ekle
  python3 tools/cerrah.py geri DOSYA                                   son yedeği geri yükle
Kurallar: sil'de end_of KOŞULDAN SONRAKİ konumla çağrılır (element ortasından değil — 2026-12-06 hatası); IIFE'nin '()' kısmı da silinir;
silinen bloğun ardından ',' ya da ')' gelmezse yazmaz. Sonra: node tools/check.mjs"""
import sys, os, shutil
sys.path.insert(0, os.path.dirname(__file__)); from rmel import end_of
BK = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'cerrah-yedek')
def yedek(p): os.makedirs(BK, exist_ok=True); shutil.copy(p, os.path.join(BK, os.path.basename(p)))
def oku(p): return open(p, encoding='utf-8').read()
def yaz(p, s): yedek(p); open(p, 'w', encoding='utf-8').write(s)
if len(sys.argv) < 3: sys.exit(__doc__)
k, p = sys.argv[1], sys.argv[2]
if k == 'geri': shutil.copy(os.path.join(BK, os.path.basename(p)), p); sys.exit("geri yüklendi")
s = oku(p)
if k == 'rep':
    n = int(sys.argv[3]); old, new = sys.stdin.read().rstrip('\n').split('\n===>\n', 1); c = s.count(old)
    if c != n: sys.exit(f"HATA: {c} eşleşme (beklenen {n}), yazılmadı")
    tail = new.split('//')[-1] if '//' in new else ''
    if tail.strip() and '\n' not in tail and p.endswith(('.html', '.mjs', '.js')): print("UYARI: '//' satır ortasında olabilir → /* */ kullan")
    yaz(p, s.replace(old, new)); print(f"tamam: {c} yer")
elif k == 'sil':
    cond, after = sys.argv[3], (sys.argv[4] if len(sys.argv) > 4 else '')
    key = cond + after; c = s.count(key)
    if c != 1: sys.exit(f"HATA: '{key[:60]}' {c} kez geçiyor (1 olmalı)")
    i = s.find(key); lead = 1 if s[i - 1] == ',' else 0
    e = end_of(s, i + len(cond))
    if s[e:e + 2] == '()': e += 2
    if s[e] not in ',)': sys.exit(f"HATA: blok sonu şüpheli: …{s[e - 40:e]}|{s[e:e + 30]}… yazılmadı")
    print(f"siliniyor {e - i} karakter · son: …{s[e - 50:e]} | sonra: {s[e:e + 25]}"); yaz(p, s[:i - lead] + s[e:])
elif k == 'ekle':
    anc, yer = sys.argv[3], sys.argv[4]; c = s.count(anc); txt = sys.stdin.read().rstrip('\n')
    if c != 1: sys.exit(f"HATA: çapa {c} kez geçiyor (1 olmalı)")
    i = s.find(anc) + (len(anc) if yer == 'sonra' else 0); yaz(p, s[:i] + txt + s[i:]); print("eklendi")
else: sys.exit(__doc__)

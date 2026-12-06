#!/usr/bin/env python3
"""React.createElement(...) öğesini etiket metninden bulup TAMAMEN siler (parantez/dize/şablon eşleştirmeli).
Kullanım: python3 tools/rmel.py DOSYA 'etiket metni' [beklenen_adet]  — öğenin önündeki virgül de silinir."""
import sys
def end_of(s,i):
    d=0;j=i;st=[]
    while j<len(s):
        c=s[j]
        if st and st[-1] in '"\'':
            if c=='\\': j+=2; continue
            if c==st[-1]: st.pop()
        elif st and st[-1]=='`':
            if c=='\\': j+=2; continue
            if c=='`': st.pop()
            elif s.startswith('${',j): st.append('{'); j+=2; continue
        else:
            if c in '"\'`': st.append(c)
            elif c=='{' and st: st.append('{')
            elif c=='}' and st and st[-1]=='{': st.pop()
            elif c=='(': d+=1
            elif c==')':
                d-=1
                if d==0: return j+1
        j+=1
    raise SystemExit('eşleşme yok')
def remove(s,label):
    k=s.find(label)
    if k<0: return s,False
    # etiketi içeren en içteki createElement: geriye doğru adayları dene
    p=k
    while True:
        p=s.rfind('React.createElement(',0,p)
        if p<0: raise SystemExit('öğe bulunamadı')
        e=end_of(s,p+len('React.createElement'))
        if e>k: break
    a=p
    import re as _re
    m=_re.search(r'[!\w.?]+&&$',s[max(0,a-40):a])
    if m: a-=len(m.group(0))   # 'kosul&&' öneki de gider
    if s[a-1]==',': a-=1
    elif s[e]==',': e+=1
    return s[:a]+s[e:],True
if __name__=='__main__':
  p,label=sys.argv[1],sys.argv[2]; n=int(sys.argv[3]) if len(sys.argv)>3 else 1
  s=open(p,encoding='utf-8').read(); c=0
  while c<n:
      s,ok=remove(s,label)
      if not ok: break
      c+=1
  if c!=n or label in s: raise SystemExit(f'HATA: {c} silindi (beklenen {n}), kalan {s.count(label)} — yazılmadı')
  open(p,'w',encoding='utf-8').write(s); print(f'silindi: {c} × {label[:40]}')

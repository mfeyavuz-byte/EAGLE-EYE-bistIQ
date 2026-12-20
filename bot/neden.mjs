/* 🔎 NEDEN İŞLEM YOK (kullanıcı 2026-12-17): son tarama gününde elenen AL adayları, gerçek karar kaydından (st.atla: aday günde bir kez, ilk takıldığı süzgeçle). Yalnız yazı. O gün işlem açıldıysa null */
const NEDEN = { "rejim": "aday dip alımı değil (savunmada yalnız dip alınır)", "soğuma": "adayın kurulumu soğumada", "bozuk seviye": "adayın fiyat verisi bozuk", "Stage-2 dışı": "aday uzun vadeli yükselişte değil", "ca": "adayda bölünme/bedelsiz boşluğu var", "etiket": "aday olumsuz etiketli", "faiz": "adayın beklenen kazancı faizin altında", "uzama": "aday ortalamasından çok uzak", "Hisse Tara onayı yok": "adayda Hisse Tara (15 dk) AL demiyor" };
export function nedenYok(st, now = Date.now()) {
  const ist = t => new Date(t + 3 * 3600e3).toISOString(), t0 = st?.lastScan?.t; if (!t0) return null;
  const gun = ist(t0).slice(0, 10), bugun = ist(now).slice(0, 10) === gun, erken = bugun && ist(t0).slice(11, 16) < "17:30";
  if ([...Object.values(st.pos || {}), ...Object.values(st.fpos || {})].some(p => p.date === gun) || (st.trades || []).some(x => x.open === gun)) return null;
  const C = {}; for (const a of st.atla || []) if (a.d === gun) C[a.why] = (C[a.why] || 0) + 1;
  const n = Object.values(C).reduce((a, b) => a + b, 0), son = (st.aday?.[gun] || []).length, bas = bugun ? (erken ? "Bugün şimdiye kadar" : "Bugün") : `Son seans (${gun.slice(8)}.${gun.slice(5, 7)})`;
  const P = Object.entries(C).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${NEDEN[k] || (/^RR<\d/.test(k) ? `adayda kazanç/risk düşük (en az ${k.slice(3)} olmalı)` : `aday: ${k}`)}`);
  if (son) P.push(`${son} aday süzgeçleri geçti ama pozisyon, sektör, nakit ya da günlük zarar sınırına takıldı`);
  return `${bas} işlem yok: ${P.length ? P.join(" · ") : "uygun AL adayı çıkmadı"}${erken ? " · yeni giriş yalnız 17:30 sonrası" : ""}`;
}

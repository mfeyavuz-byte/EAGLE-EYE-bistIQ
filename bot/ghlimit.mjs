// GitHub API yazma bütçe sayacı (abd-bot bot/ghlimit.mjs karşılığı, saf yardımcı)
export const GH = { SOFT: 400, HARD: 500 };

export function ghBudget(count, { soft = GH.SOFT, hard = GH.HARD } = {}) {
  const n = Math.max(0, +count || 0);
  const pct = +(n / hard * 100).toFixed(1);
  return { count: n, soft, hard, pct, level: n >= hard ? "hard" : n >= soft ? "soft" : "ok" };
}

export const ghCanWrite = (count, hard = GH.HARD) => (+count || 0) < hard;
export const ghNote = b => (!b ? "" : `GH bütçe: ${b.count}/${b.hard} (%${b.pct}) · ${b.level}`);

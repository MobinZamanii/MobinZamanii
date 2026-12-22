import { rect, text } from "../utils/svg.mjs";

export const id = "stats";

const COLS = 3, ROWS = 8, CAP = COLS * ROWS;
/** Log scale 0..1000 -> 0..CAP squares, so towers stay comparable between runs. */
export const towerSquares = (v) => (v > 0 ? Math.max(1, Math.min(CAP, Math.round((CAP * Math.log10(v + 1)) / Math.log10(1001)))) : 0);

export function build({ data, theme }) {
  const width = 630, height = 300;
  const stats = [
    ["REPOS", data.repos],
    ["CONTRIBS", data.contributions],
    ["PRS", data.pullRequests],
    ["ISSUES", data.issues],
    ["STARS", data.stars],
    ["FOLLOWERS", data.followers],
  ];
  let body = text(24, 36, "GITHUB ACTIVITY", { size: 14, fill: theme.accent, weight: 700, spacing: 1 });
  const pitch = 17, size = 14, colW = (width - 48) / stats.length, baseY = 226;
  stats.forEach(([label, value], i) => {
    const cx = 24 + i * colW + (colW - (COLS * pitch - 3)) / 2;
    const known = Number.isFinite(value);
    const n = known ? towerSquares(value) : 0;
    body += text(cx + (COLS * pitch - 3) / 2, 78, known ? String(value) : "n/a", { size: 17, fill: theme.text, weight: 700, anchor: "middle" });
    for (let k = 0; k < CAP; k++) {
      const row = Math.floor(k / COLS), col = k % COLS;
      const y = baseY - (row + 1) * pitch + 3;
      const filled = k < n;
      body += rect(cx + col * pitch, y, size, size, filled ? theme.shades[Math.min(4, 1 + Math.floor(row / 2))] : theme.empty, { rx: 1, cls: filled ? "a" : "", delay: filled ? 0.05 * row + i * 0.08 : null, opacity: filled ? null : 0.55 });
    }
    body += text(cx + (COLS * pitch - 3) / 2, 248, label, { size: 10, fill: theme.muted, anchor: "middle", weight: 600 });
  });
  body += text(24, 276, "Repos, PRs, issues, stars, followers: public data only. Contributions: last 12 months,", { size: 9.5, fill: theme.muted });
  body += text(24, 289, "incl. anonymous private counts only if enabled on the profile. Tower scale: log (1 → 1000).", { size: 9.5, fill: theme.muted });
  return {
    width, height, body, sample: data.sample,
    title: "GitHub statistics",
    desc: stats.map(([l, v]) => `${l}: ${Number.isFinite(v) ? v : "unavailable"}`).join(", ") + (data.sample ? " (sample data)" : ""),
  };
}

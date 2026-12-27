import { rect, pixelText, text, squareGroup } from "../utils/svg.mjs";

export const id = "stats";
export const alt = "GitHub statistics";

const W = 830, P = 24;
const COLS = 3, ROWS = 6;
export const CAP = COLS * ROWS;
/** Log scale 0..1000 -> 0..CAP squares, so towers stay comparable between runs. */
export const towerSquares = (v) => (v > 0 ? Math.max(1, Math.min(CAP, Math.round((CAP * Math.log10(v + 1)) / Math.log10(1001)))) : 0);

const fmt = (v) => (Number.isFinite(v) ? v.toLocaleString("en-US") : "N/A");

export function build({ data, theme }) {
  const stats = [
    ["PUBLIC REPOS", data.repos],
    ["CONTRIBUTIONS", data.contributions],
    ["PULL REQUESTS", data.pullRequests],
    ["ISSUES", data.issues],
    ["STARS RECEIVED", data.stars],
    ["FOLLOWERS", data.followers],
  ];
  let body = rect(P, 22, 10, 10, theme.accent, { rx: 1 }) + pixelText(P + 20, 20, "GITHUB ACTIVITY", { cell: 2, fill: theme.text });
  const gap = 16, tileW = (W - P * 2 - gap * 2) / 3, tileH = 112, top = 60;
  const pitch = 13, size = 10;
  stats.forEach(([label, value], i) => {
    const x = P + (i % 3) * (tileW + gap), y = top + Math.floor(i / 3) * (tileH + gap);
    body += rect(x, y, tileW, tileH, theme.panel, { rx: 8, stroke: theme.border });
    body += pixelText(x + 18, y + 18, label, { cell: 2, fill: theme.secondary });
    body += pixelText(x + 18, y + 54, fmt(value), { cell: 4, fill: theme.text });
    const known = Number.isFinite(value);
    const n = known ? towerSquares(value) : 0;
    const tx = x + tileW - 18 - (COLS * pitch - 3), baseY = y + tileH - 18;
    const on = [], off = [];
    for (let k = 0; k < CAP; k++) {
      const row = Math.floor(k / COLS), col = k % COLS;
      const sq = { x: tx + col * pitch, y: baseY - (row + 1) * pitch + 3, s: size };
      if (k < n) on.push({ ...sq, fill: theme.shades[1 + Math.floor(row / 2)] });
      else off.push({ ...sq, fill: theme.empty, opacity: 0.6 });
    }
    body += squareGroup(off) + squareGroup(on, { cls: "r", delay: i * 0.08 });
  });
  const ny = top + 2 * tileH + gap + 28;
  body += text(P, ny, "Repositories, pull requests, issues, stars and followers are public data only.", { size: 12.5, fill: theme.muted });
  body += text(P, ny + 19, "Contributions cover the last 12 months and may include anonymous private counts if enabled on the profile.", { size: 12.5, fill: theme.muted });
  body += text(P, ny + 38, "Tower height uses a logarithmic scale (1 to 1,000).", { size: 12.5, fill: theme.muted });
  return {
    width: W, height: ny + 38 + 24, body, sample: data.sample,
    title: "GitHub statistics",
    desc: stats.map(([l, v]) => `${l}: ${Number.isFinite(v) ? v : "unavailable"}`).join(", ") + (data.sample ? " (sample data)" : ""),
  };
}

import { rect, text, pixelText, pixelWidth, squareGroup } from "../utils/svg.mjs";
import { calendarGrid, computeStreaks, contributionLevel, lastYearTotal } from "../utils/data.mjs";

export const id = "streak";
export const alt = "Contribution calendar and streaks";

const W = 830, P = 24;

export function build({ data, theme }) {
  const grid = calendarGrid(data.days, 53);
  const streaks = computeStreaks(data.days);
  const totalYear = lastYearTotal(data.days);
  let body = rect(P, 22, 10, 10, theme.accent, { rx: 1 }) + pixelText(P + 20, 20, "CONTRIBUTION CALENDAR", { cell: 2, fill: theme.text });

  // Three headline numbers.
  const r = streaks.longestRange;
  const blocks = [
    ["CONTRIBUTIONS", totalYear.toLocaleString("en-US"), "", "last 12 months"],
    ["CURRENT STREAK", String(streaks.current), "DAYS", "consecutive days"],
    ["LONGEST STREAK", String(streaks.longest), "DAYS", r ? `${r.start} → ${r.end}` : "no streak yet"],
  ];
  blocks.forEach(([label, value, unit, sub], i) => {
    const x = P + i * 270;
    body += pixelText(x, 58, label, { cell: 2, fill: theme.secondary });
    body += pixelText(x, 82, value, { cell: 4, fill: theme.text });
    if (unit) body += pixelText(x + pixelWidth(value, 4) + 12, 96, unit, { cell: 2, fill: theme.muted });
    body += text(x, 134, sub, { size: 12.5, fill: theme.muted });
  });

  // Calendar: columns = weeks, rows = weekdays (Sunday first).
  const gx = 58, gy = 178, pitch = (W - P - gx) / 53, size = pitch - 2.7;
  for (const m of grid.months) body += text(gx + m.col * pitch, gy - 9, m.label, { size: 11.5, fill: theme.muted });
  [["Mon", 1], ["Wed", 3], ["Fri", 5]].forEach(([d, rr]) => (body += text(P, gy + rr * pitch + size - 1, d, { size: 11.5, fill: theme.muted })));
  const byWeek = new Map();
  for (const c of grid.cells) {
    const known = c.count !== null;
    const lvl = known ? contributionLevel(c.count, grid.max) : 0;
    if (!byWeek.has(c.col)) byWeek.set(c.col, []);
    byWeek.get(c.col).push({ x: gx + c.col * pitch, y: gy + c.row * pitch, s: size, fill: theme.shades[lvl], opacity: known ? undefined : 0.4 });
  }
  for (const [col, squares] of [...byWeek].sort((a, b) => a[0] - b[0])) body += squareGroup(squares, { cls: "r", delay: col * 0.02 });
  const ly = gy + 7 * pitch + 14;
  body += text(gx, ly + 11, "Less", { size: 12, fill: theme.muted });
  theme.shades.forEach((c, i) => (body += rect(gx + 38 + i * 17, ly, 12, 12, c, { rx: 2, stroke: i === 0 ? theme.border : null })));
  body += text(gx + 38 + 5 * 17 + 6, ly + 11, "More", { size: 12, fill: theme.muted });

  return {
    width: W, height: Math.round(ly + 40), body, sample: data.sample,
    title: "Contribution calendar and streaks",
    desc: `${totalYear} contributions in the last 12 months; current streak ${streaks.current} days; longest streak ${streaks.longest} days.` + (data.sample ? " (sample data)" : ""),
  };
}

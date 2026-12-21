import { rect, text } from "../utils/svg.mjs";
import { calendarGrid, computeStreaks, contributionLevel, lastYearTotal } from "../utils/data.mjs";

export const id = "streak";

export function build({ data, theme }) {
  const width = 1280, height = 236;
  const pitch = 17, size = 14, gx = 72, gy = 74;
  const grid = calendarGrid(data.days, 53);
  const streaks = computeStreaks(data.days);
  let body = text(34, 36, "CONTRIBUTION CALENDAR", { size: 14, fill: theme.accent, weight: 700, spacing: 1 });
  for (const m of grid.months) body += text(gx + m.col * pitch, 62, m.label, { size: 10, fill: theme.muted });
  [["Mon", 1], ["Wed", 3], ["Fri", 5]].forEach(([d, r]) => (body += text(34, gy + r * pitch + 11, d, { size: 10, fill: theme.muted })));
  for (const c of grid.cells) {
    const known = c.count !== null;
    const lvl = known ? contributionLevel(c.count, grid.max) : 0;
    body += rect(gx + c.col * pitch, gy + c.row * pitch, size, size, theme.shades[lvl], { rx: 1, cls: known && lvl ? "a" : "", delay: known && lvl ? c.col * 0.02 : null, opacity: known ? null : 0.4 });
  }
  // legend
  const ly = gy + 7 * pitch + 14;
  body += text(gx, ly + 11, "Less", { size: 10, fill: theme.muted });
  theme.shades.forEach((c, i) => (body += rect(gx + 34 + i * pitch, ly, size, size, c, { rx: 1 })));
  body += text(gx + 34 + 5 * pitch + 6, ly + 11, "More", { size: 10, fill: theme.muted });

  const sx = 1040;
  const block = (y, value, label, sub) =>
    text(sx, y, String(value), { size: 26, fill: theme.text, weight: 700 }) +
    text(sx, y + 18, label, { size: 10.5, fill: theme.muted, weight: 600, spacing: 0.5 }) +
    (sub ? text(sx, y + 33, sub, { size: 9.5, fill: theme.accent }) : "");
  const totalYear = lastYearTotal(data.days);
  body += block(84, totalYear, "CONTRIBUTIONS · LAST 12 MONTHS");
  body += block(140, `${streaks.current} d`, "CURRENT STREAK");
  const r = streaks.longestRange;
  body += block(196, `${streaks.longest} d`, "LONGEST STREAK", r ? `${r.start} → ${r.end}` : "");
  return {
    width, height, body, sample: data.sample,
    title: "Contribution calendar and streaks",
    desc: `${totalYear} contributions in the last 12 months; current streak ${streaks.current} days; longest streak ${streaks.longest} days.` + (data.sample ? " (sample data)" : ""),
  };
}

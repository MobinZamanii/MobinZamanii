import { rect, text, pixelText, pixelWidth } from "../utils/svg.mjs";
import { researchMetrics } from "../utils/research.mjs";

export const id = "metrics";
export const alt = "Research metrics";

const W = 830, P = 24;

/** Largest pixel cell (4, 3 or 2) at which `s` still fits in `maxW`. */
export const fitCell = (s, maxW) => [4, 3, 2].find((c) => pixelWidth(s, c) <= maxW) ?? 2;

export function build({ config, data, theme }) {
  const metrics = researchMetrics(config, data);
  const gap = 10, tileW = (W - P * 2 - gap * (metrics.length - 1)) / metrics.length, tileH = 122, top = 60;
  let body = rect(P, 22, 10, 10, theme.accent, { rx: 1 }) + pixelText(P + 20, 20, "RESEARCH METRICS", { cell: 2, fill: theme.text });
  metrics.forEach((m, i) => {
    const x = P + i * (tileW + gap), y = top;
    body += rect(x, y, tileW, tileH, theme.panel, { rx: 8, stroke: theme.border });
    m.label.forEach((l, k) => (body += text(x + 14, y + 26 + k * 16, l, { size: 12.5, fill: theme.secondary, weight: 600 })));
    const v = m.value === null ? "N/A" : m.value.toLocaleString("en-US");
    const cell = fitCell(v, tileW - 28);
    body += pixelText(x + 14, y + 64 + (4 - cell) * 3.5, v, { cell, fill: m.value === null ? theme.muted : theme.text });
    body += text(x + 14, y + tileH - 14, m.value === null && m.note ? m.note : m.source, { size: 11.5, fill: theme.muted });
  });
  const ny = top + tileH + 26;
  body += text(P, ny, "GitHub numbers come live from the GitHub API. Projects, papers and manuscripts come from profile/config.json.", { size: 12.5, fill: theme.muted });
  body += text(P, ny + 19, "Paper counts appear only after the publication status is confirmed; N/A means not confirmed, never zero.", { size: 12.5, fill: theme.muted });
  return {
    width: W, height: ny + 19 + 24, body, sample: data.sample,
    title: "Research metrics",
    desc: metrics.map((m) => `${m.label.join(" ")}: ${m.value === null ? "not available" : m.value}`).join(", ") + (data.sample ? " (sample data)" : ""),
  };
}

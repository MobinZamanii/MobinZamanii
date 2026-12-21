import { rect, text, fitText } from "../utils/svg.mjs";
import { languageColor } from "../utils/colors.mjs";
import { normalizeLanguages, largestRemainder } from "../utils/data.mjs";

export const id = "languages";

export function build({ data, theme }) {
  const width = 630, height = 300;
  const langs = normalizeLanguages(data.languages, 5);
  let body = text(24, 36, "LANGUAGES", { size: 14, fill: theme.accent, weight: 700, spacing: 1 });
  // 100 squares; each = 1 % of language bytes (integers sum to exactly 100).
  const cells = [];
  langs.forEach((l, i) => { for (let k = 0; k < l.percent; k++) cells.push(i); });
  for (let i = 0; i < 100; i++) {
    const idx = cells[i];
    const fill = idx === undefined ? theme.empty : languageColor(langs[idx].name);
    body += rect(24 + (i % 10) * 20, 54 + Math.floor(i / 10) * 20, 16, 16, fill, { rx: 1, cls: idx === undefined ? "" : "a", delay: idx === undefined ? null : i * 0.012, opacity: idx === undefined ? 0.55 : null });
  }
  if (!langs.length) body += text(260, 100, "No language data available", { size: 12, fill: theme.muted });
  langs.forEach((l, i) => {
    const y = 72 + i * 28;
    body += rect(260, y - 10, 12, 12, languageColor(l.name), { rx: 1 });
    body += text(282, y, fitText(l.name, 12, 220), { size: 12, fill: theme.text, weight: 600 });
    body += text(width - 24, y, `${l.percent}%`, { size: 12, fill: theme.muted, anchor: "end", weight: 600 });
  });
  body += text(24, 282, "Share of bytes in public, non-fork repositories — not coding time or proficiency", { size: 9.5, fill: theme.muted });
  return {
    width, height, body, sample: data.sample,
    title: "Programming languages",
    desc: langs.length ? langs.map((l) => `${l.name} ${l.percent}%`).join(", ") + " of repository bytes" : "No language data available",
  };
}

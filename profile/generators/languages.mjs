import { rect, text, pixelText, fitText } from "../utils/svg.mjs";
import { languageColor } from "../utils/colors.mjs";
import { normalizeLanguages } from "../utils/data.mjs";

export const id = "languages";

const W = 830, P = 24;

export function build({ data, theme }) {
  const langs = normalizeLanguages(data.languages, 5);
  let body = rect(P, 22, 10, 10, theme.accent, { rx: 1 }) + pixelText(P + 20, 20, "LANGUAGES", { cell: 2, fill: theme.text });
  // 100 squares; each = 1 % of language bytes (integers sum to exactly 100).
  const cells = [];
  langs.forEach((l, i) => { for (let k = 0; k < l.percent; k++) cells.push(i); });
  for (let i = 0; i < 100; i++) {
    const idx = cells[i];
    body += rect(P + (i % 10) * 22, 60 + Math.floor(i / 10) * 22, 18, 18, idx === undefined ? theme.empty : languageColor(langs[idx].name), { rx: 2, cls: idx === undefined ? "" : "a", delay: idx === undefined ? null : i * 0.012, opacity: idx === undefined ? 0.6 : null });
  }
  if (!langs.length) body += text(300, 100, "No language data available", { size: 15, fill: theme.muted });
  langs.forEach((l, i) => {
    const cy = 60 + i * 37;
    body += rect(300, cy + 8, 14, 14, languageColor(l.name), { rx: 2 });
    body += text(324, cy + 21, fitText(l.name, 16, 300, 0.58), { size: 16, fill: theme.text, weight: 600 });
    body += pixelText(W - P, cy + 6, `${l.percent}%`, { cell: 3, fill: theme.text, anchor: "end" });
    if (i < langs.length - 1) body += rect(300, cy + 34, W - P - 300, 1, theme.borderSoft);
  });
  body += text(P, 314, "Share of repository bytes in public, non-fork repositories. This is not coding time or proficiency.", { size: 12.5, fill: theme.muted });
  return {
    width: W, height: 338, body, sample: data.sample,
    title: "Programming languages",
    desc: langs.length ? langs.map((l) => `${l.name} ${l.percent}%`).join(", ") + " of repository bytes" : "No language data available",
  };
}

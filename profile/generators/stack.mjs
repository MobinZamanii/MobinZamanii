import * as icons from "simple-icons";
import { rect, text, fitText, num, esc } from "../utils/svg.mjs";
import { layoutPixelText } from "../utils/typography.mjs";

export const id = "stack";

/** Logo from Simple Icons (CC0 data, brand marks belong to their owners); falls back to a pixel-font initial. */
function logo(item, x, y, theme, delay) {
  const icon = item.icon ? icons[item.icon] : null;
  const color = theme.highlight;
  if (icon) return `<path d="${icon.path}" transform="translate(${num(x)} ${num(y)}) scale(1.5)" fill="${color}" class="a" style="animation-delay:${num(delay)}s"/>`;
  const { cells, cols } = layoutPixelText((item.glyph ?? item.label[0]).slice(0, 2));
  const s = 4.4, ox = x + (36 - cols * s) / 2, oy = y + (36 - 7 * s) / 2;
  return cells.map((c) => rect(ox + c.col * s, oy + c.row * s, s - 0.8, s - 0.8, color, { rx: 0.5, cls: "a", delay })).join("");
}

export function build({ config, theme }) {
  const items = config.stack;
  const cell = 88, gap = 12, left = 34, top = 62;
  const perRow = Math.floor((1280 - left * 2 + gap) / (cell + gap));
  const rows = Math.ceil(items.length / perRow);
  const width = 1280, height = top + rows * (cell + gap) + 18;
  let body = text(34, 36, "TECH STACK", { size: 14, fill: theme.accent, weight: 700, spacing: 1 });
  items.forEach((item, i) => {
    const x = left + (i % perRow) * (cell + gap), y = top + Math.floor(i / perRow) * (cell + gap);
    body += rect(x, y, cell, cell, theme.panel, { rx: 4, stroke: theme.border });
    body += logo(item, x + (cell - 36) / 2, y + 14, theme, 0.1 + i * 0.07);
    body += text(x + cell / 2, y + 71, fitText(item.label, 10.5, cell - 8), { size: 10.5, fill: theme.text, anchor: "middle", weight: 600 });
  });
  return {
    width, height, body,
    title: "Technology stack",
    desc: "Tools used: " + items.map((s) => esc(s.label)).join(", ") + ". No proficiency levels are implied.",
  };
}

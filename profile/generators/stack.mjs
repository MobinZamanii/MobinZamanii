import * as icons from "simple-icons";
import { rect, text, pixelText, pixelWidth, pixelHeight, fitText, num, esc } from "../utils/svg.mjs";

export const id = "stack";

const W = 830, P = 24;

/** Logo from Simple Icons (CC0 data, brand marks belong to their owners); falls back to pixel-font initials. */
function logo(item, cx, y, theme, delay) {
  const icon = item.icon ? icons[item.icon] : null;
  const size = 44;
  if (icon) {
    const s = size / 24;
    return `<path d="${icon.path}" transform="translate(${num(cx - size / 2)} ${num(y)}) scale(${num(s)})" fill="${theme.highlight}" class="a" style="animation-delay:${num(delay)}s"/>`;
  }
  const initials = (item.glyph ?? item.label[0]).slice(0, 2);
  const cell = 4;
  return pixelText(cx - pixelWidth(initials, cell) / 2, y + (size - pixelHeight(cell)) / 2, initials, { cell, fill: theme.highlight, cls: "a", delay });
}

export function build({ config, theme }) {
  const items = config.stack;
  const tile = 112, gap = 22, top = 60;
  const perRow = Math.max(1, Math.floor((W - P * 2 + gap) / (tile + gap)));
  const rows = Math.ceil(items.length / perRow);
  const height = top + rows * (tile + gap) - gap + P;
  let body = rect(P, 22, 10, 10, theme.accent, { rx: 1 }) + pixelText(P + 20, 20, "TECH STACK", { cell: 2, fill: theme.text });
  items.forEach((item, i) => {
    const x = P + (i % perRow) * (tile + gap), y = top + Math.floor(i / perRow) * (tile + gap);
    body += rect(x, y, tile, tile, theme.panel, { rx: 8, stroke: theme.border });
    body += logo(item, x + tile / 2, y + 20, theme, 0.1 + i * 0.07);
    body += text(x + tile / 2, y + 93, fitText(item.label, 14, tile - 12, 0.58), { size: 14, fill: theme.text, anchor: "middle", weight: 600 });
  });
  return {
    width: W, height, body,
    title: "Technology stack",
    desc: "Tools used: " + items.map((s) => esc(s.label)).join(", ") + ". No proficiency levels are implied.",
  };
}

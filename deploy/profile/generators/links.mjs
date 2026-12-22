import * as icons from "simple-icons";
import { rect, text, fitText, num } from "../utils/svg.mjs";
import { layoutPixelText } from "../utils/typography.mjs";

export const id = "links";

const display = (url) => url.replace(/^mailto:/, "").replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");

export function build({ config, theme }) {
  const links = config.links;
  const width = 1280, gap = 16, left = 34, tileW = (width - left * 2 - gap * (links.length - 1)) / links.length, tileH = 96;
  const height = 56 + tileH + 24;
  const color = theme.highlight;
  let body = text(34, 36, "CONTACT & LINKS", { size: 14, fill: theme.accent, weight: 700, spacing: 1 });
  links.forEach((l, i) => {
    const x = left + i * (tileW + gap), y = 56;
    body += rect(x, y, tileW, tileH, theme.panel, { rx: 4, stroke: theme.border });
    body += rect(x + 16, y + 16, 64, 64, theme.card, { rx: 2, stroke: theme.border });
    const icon = l.icon ? icons[l.icon] : null;
    if (icon) body += `<path d="${icon.path}" transform="translate(${num(x + 28)} ${num(y + 28)}) scale(1)" fill="${color}"/>`;
    else {
      const { cells, cols } = layoutPixelText((l.glyph ?? l.label).slice(0, 2));
      const s = 5, ox = x + 16 + (64 - cols * s) / 2, oy = y + 16 + (64 - 7 * s) / 2;
      cells.forEach((c) => (body += rect(ox + c.col * s, oy + c.row * s, s - 1, s - 1, color, { rx: 0.5 })));
    }
    body += text(x + 96, y + 42, l.label, { size: 16, fill: theme.text, weight: 700 });
    body += text(x + 96, y + 64, fitText(display(l.url), 11, tileW - 112), { size: 11, fill: theme.accent });
  });
  return { width, height, body, title: "Contact and links", desc: links.map((l) => `${l.label}: ${display(l.url)}`).join(". ") };
}

import * as icons from "simple-icons";
import { rect, text, pixelText, pixelWidth, pixelHeight, fitText, num } from "../utils/svg.mjs";

export const id = "links";
export const alt = "Contact and links";

const W = 830, P = 24;

/** Short, readable handle: host + path, or just the path when that would be too long. */
export function display(url, max = 28) {
  const bare = url.replace(/^mailto:/, "").replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");
  if (bare.length <= max || !bare.includes("/")) return bare;
  return bare.slice(bare.indexOf("/"));
}

export function build({ config, theme }) {
  const links = config.links;
  const gap = 16, tileW = (W - P * 2 - gap * (links.length - 1)) / links.length, tileH = 112, top = 60;
  let body = rect(P, 22, 10, 10, theme.accent, { rx: 1 }) + pixelText(P + 20, 20, "CONTACT & LINKS", { cell: 2, fill: theme.text });
  links.forEach((l, i) => {
    const x = P + i * (tileW + gap), y = top;
    body += rect(x, y, tileW, tileH, theme.panel, { rx: 8, stroke: theme.border });
    body += rect(x + 18, y + 18, 48, 48, theme.bg, { rx: 6, stroke: theme.border });
    const icon = l.icon ? icons[l.icon] : null;
    if (icon) body += `<path d="${icon.path}" transform="translate(${num(x + 18 + 10)} ${num(y + 18 + 10)}) scale(1.1667)" fill="${theme.highlight}"/>`;
    else {
      const g = (l.glyph ?? l.label).slice(0, 2);
      body += pixelText(x + 18 + 24 - pixelWidth(g, 3) / 2, y + 18 + 24 - pixelHeight(3) / 2, g, { cell: 3, fill: theme.highlight });
    }
    body += text(x + 82, y + 49, l.label, { size: 18, fill: theme.text, weight: 700 });
    body += text(x + 18, y + 94, fitText(display(l.url), 13, tileW - 36, 0.58), { size: 13, fill: theme.accent, weight: 500 });
  });
  return { width: W, height: top + tileH + P, body, title: "Contact and links", desc: links.map((l) => `${l.label}: ${display(l.url, 99)}`).join(". ") };
}

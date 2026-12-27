import { rect, text, pixelText, squareGroup } from "../utils/svg.mjs";
import { layoutPixelText } from "../utils/typography.mjs";
import { GRID, levelToColor } from "../utils/pixel-grid.mjs";

export const id = "header";
export const alt = "Pixel-art profile header";

const W = 830;
const CHIP_RATIO = 0.57; // average glyph width / font size for semibold UI fonts

export function build({ config, theme, avatar }) {
  // Portrait: 40x40 squares, one per pixel (unchanged algorithm, new palette).
  const pitch = 5.8, cell = 4.7, ax = 28, ay = 50;
  let body = pixelText(28, 22, `GITHUB PROFILE / ${config.username}`, { cell: 2, fill: theme.muted });
  for (let y = 0; y < GRID; y++) {
    const row = [];
    for (let x = 0; x < GRID; x++) row.push({ x: ax + x * pitch, y: ay + y * pitch, s: cell, fill: levelToColor(avatar.levels[y * GRID + x], theme) });
    body += squareGroup(row, { cls: "r", delay: y * 0.022 }); // one fade per row: 40 animations instead of 1,600
  }

  // Headline in the 5x7 pixel typeface, drawn as separate squares.
  const px = 292, py = 56, size = 12, step = 15;
  const cols = new Map();
  for (const c of layoutPixelText(config.headline).cells) {
    if (!cols.has(c.col)) cols.set(c.col, []);
    cols.get(c.col).push({ x: px + c.col * step, y: py + c.row * step, s: size, fill: theme.highlight });
  }
  for (const [col, squares] of [...cols].sort((a, b) => a[0] - b[0])) body += squareGroup(squares, { cls: "r", delay: 0.4 + col * 0.025 });

  body += text(px, 214, config.name, { size: 30, fill: theme.text, weight: 700 });
  // contribution-scale legend, right-aligned beside the name
  theme.shades.forEach((c, i) => (body += rect(W - 28 - 5 * 18 + 4 + i * 18, 192, 14, 14, c, { rx: 2, cls: "a", delay: 1.2 + i * 0.1, stroke: i === 0 ? theme.border : null })));

  // Subtitle as chips (config.subtitle is "A | B | C"); wraps to more rows if needed.
  const chips = config.subtitle.split("|").map((s) => s.trim()).filter(Boolean);
  let cx = px, cy = 234;
  const maxX = W - 20;
  for (const label of chips) {
    const w = Math.ceil(label.length * 13.5 * CHIP_RATIO + 28);
    if (cx + w > maxX && cx > px) { cx = px; cy += 38; }
    body += rect(cx, cy, w, 30, theme.panel, { rx: 6, stroke: theme.border });
    body += text(cx + w / 2, cy + 20, label, { size: 13.5, fill: theme.text, weight: 600, anchor: "middle" });
    cx += w + 10;
  }
  const locY = cy + 30 + 26;
  if (config.location) {
    body += rect(px, locY - 9, 9, 9, theme.accent, { rx: 1 });
    body += text(px + 16, locY, config.location, { size: 14.5, fill: theme.accent, weight: 600 });
  }
  const bottom = config.location ? locY : cy + 30; // no location configured: nothing is drawn and no gap is left
  const tagY = Math.max(ay + GRID * pitch, bottom) + 24;
  const height = Math.round(tagY + 14 + 24);
  body += pixelText(28, tagY, config.tagline ?? "EVERY CONTRIBUTION IS A SQUARE", { cell: 2, fill: theme.muted });

  return {
    width: W, height, body,
    title: `${config.name} — GitHub profile header`,
    desc: `Pixel-art portrait made of a ${GRID} by ${GRID} grid of squares, the name ${config.headline} in pixel typography, and the subtitle ${config.subtitle}.`,
  };
}

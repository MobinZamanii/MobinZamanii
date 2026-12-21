import { rect, text, fitText } from "../utils/svg.mjs";
import { layoutPixelText } from "../utils/typography.mjs";
import { GRID, levelToColor } from "../utils/pixel-grid.mjs";

export const id = "header";

export function build({ config, theme, avatar }) {
  const width = 1280, height = 420;
  const pitch = 7.2, cell = 5.6, ax = 34, ay = 56;
  let body = text(34, 32, `GITHUB PROFILE / ${config.username}`, { size: 12, fill: theme.muted, weight: 600, spacing: 1 });

  // 40x40 portrait: one square per pixel.
  for (let y = 0; y < GRID; y++)
    for (let x = 0; x < GRID; x++) {
      const fill = levelToColor(avatar.levels[y * GRID + x], theme);
      body += rect(ax + x * pitch, ay + y * pitch, cell, cell, fill, { rx: 1, cls: "a", delay: (x + y) * 0.012 });
    }

  // Headline in the custom 5x7 pixel typeface.
  const px = 380, py = 96, size = 10, step = 13;
  const { cells } = layoutPixelText(config.headline);
  const fill = theme.highlight;
  for (const c of cells) body += rect(px + c.col * step, py + c.row * step, size, size, fill, { rx: 1, cls: "a", delay: 0.4 + c.col * 0.025 });

  const textX = px;
  body += text(textX, 232, config.name, { size: 22, fill: theme.text, weight: 700 });
  body += text(textX, 264, fitText(config.subtitle, 15, 840), { size: 15, fill: theme.muted });
  if (config.location) body += text(textX, 292, config.location, { size: 13, fill: theme.accent, weight: 600 });
  // Contribution-scale legend: the design language in five squares.
  theme.shades.forEach((c, i) => (body += rect(textX + i * 20, 318, 14, 14, c, { rx: 1, cls: "a", delay: 1.2 + i * 0.1 })));
  body += text(34, 396, config.tagline ?? "EVERY CONTRIBUTION IS A SQUARE", { size: 12, fill: theme.muted, weight: 600, spacing: 1 });

  return {
    width, height, body,
    title: `${config.name} — GitHub profile header`,
    desc: `Pixel-art portrait made of a ${GRID} by ${GRID} grid of squares, the name ${config.headline} in pixel typography, and the subtitle ${config.subtitle}.`,
  };
}

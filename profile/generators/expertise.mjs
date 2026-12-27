import { rect, text, pixelText, pixelWidth, wrapText } from "../utils/svg.mjs";

export const id = "expertise";
export const alt = "Research expertise";

const W = 830, P = 24;

export function build({ config, theme }) {
  const areas = config.research.areas;
  const gap = 16, cols = 4, tileW = (W - P * 2 - gap * (cols - 1)) / cols, tileH = 112, top = 60;
  let body = rect(P, 22, 10, 10, theme.accent, { rx: 1 }) + pixelText(P + 20, 20, "RESEARCH EXPERTISE", { cell: 2, fill: theme.text });
  const tiles = [...areas.map((a) => ({ area: a })), ...(areas.length < cols * 2 ? [{ mark: true }] : [])];
  tiles.forEach((t, i) => {
    const x = P + (i % cols) * (tileW + gap), y = top + Math.floor(i / cols) * (tileH + gap);
    body += rect(x, y, tileW, tileH, theme.panel, { rx: 8, stroke: t.mark ? theme.accent : theme.border });
    if (t.mark) {
      body += pixelText(x + 16, y + 28, "AI", { cell: 3, fill: theme.highlight });
      body += pixelText(x + 16 + pixelWidth("AI ", 3), y + 28, "×", { cell: 3, fill: theme.accent2 });
      body += pixelText(x + 16, y + 62, "BIOLOGY", { cell: 3, fill: theme.accent });
      return;
    }
    body += pixelText(x + 16, y + 14, String(i + 1).padStart(2, "0"), { cell: 2, fill: theme.accent });
    for (let k = 0; k < 3; k++) body += rect(x + tileW - 16 - 24 + k * 9, y + 17, 6, 6, theme.shades[1 + ((i + k) % 4)], { rx: 1 });
    wrapText(t.area, 15.5, tileW - 32, 3, 0.58).forEach((l, k) => (body += text(x + 16, y + 56 + k * 20, l, { size: 15.5, fill: theme.text, weight: 700 })));
  });
  const rows = Math.ceil(tiles.length / cols);
  return {
    width: W, height: top + rows * (tileH + gap) - gap + P, body,
    title: "Research expertise",
    desc: "Research areas: " + areas.join(", ") + ".",
  };
}

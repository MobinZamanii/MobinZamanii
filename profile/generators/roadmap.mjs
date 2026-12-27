import { rect, text, pixelText, wrapText } from "../utils/svg.mjs";

export const id = "roadmap";
export const alt = "Research roadmap";

const W = 830, P = 24;

export function build({ config, theme }) {
  const steps = config.research.roadmap;
  let body = rect(P, 22, 10, 10, theme.accent, { rx: 1 }) + pixelText(P + 20, 20, "RESEARCH ROADMAP", { cell: 2, fill: theme.text });
  const colW = (W - P * 2) / steps.length, ly = 88;
  body += rect(P, ly + 6, W - P * 2, 2, theme.borderSoft);
  steps.forEach((s, i) => {
    const x = P + i * colW;
    body += rect(x, ly, 14, 14, theme.shades[Math.min(4, 1 + i)], { rx: 2, cls: "a", delay: 0.2 + i * 0.15 });
    body += pixelText(x, ly - 26, String(i + 1).padStart(2, "0"), { cell: 2, fill: theme.muted });
    wrapText(s, 15.5, colW - 28, 2, 0.58).forEach((l, k) => (body += text(x, ly + 44 + k * 20, l, { size: 15.5, fill: theme.text, weight: 700 })));
  });
  return { width: W, height: 176, body, title: "Research roadmap", desc: "Long-term direction: " + steps.join(" → ") + "." };
}

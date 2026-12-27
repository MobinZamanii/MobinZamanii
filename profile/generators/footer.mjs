import { rect, text } from "../utils/svg.mjs";

export const id = "footer";
export const alt = "Git push footer";

const W = 830, P = 24;

export function build({ theme, config }) {
  const msg = config.footerText ?? "Building something new...";
  let body = text(P, 40, "$ git push origin main", { size: 16, fill: theme.accent, weight: 700, mono: true });
  const by = 62;
  body += text(P, by + 17, "[", { size: 22, fill: theme.muted, weight: 700, mono: true });
  for (let i = 0; i < 10; i++) body += rect(P + 16 + i * 24, by, 18, 18, theme.shades[Math.min(4, 1 + Math.floor(i / 3))], { rx: 2, cls: "p", delay: i * 0.18 });
  const endX = P + 16 + 10 * 24;
  body += text(endX, by + 17, "]", { size: 22, fill: theme.muted, weight: 700, mono: true });
  const tx = endX + 28;
  const msgW = msg.length * 16 * 0.6;
  body += text(tx, by + 15, msg, { size: 16, fill: theme.text, mono: true, length: msgW });
  body += rect(tx + msgW + 8, by - 1, 10, 19, theme.accent, { cls: "cur" });
  return { width: W, height: 112, body, title: "Footer", desc: "A git push progress bar: Building something new." };
}

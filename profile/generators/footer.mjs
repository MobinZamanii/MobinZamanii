import { rect, text } from "../utils/svg.mjs";

export const id = "footer";

export function build({ theme, config }) {
  const width = 1280, height = 118;
  let body = text(34, 42, `$ git push origin main`, { size: 15, fill: theme.accent, weight: 700 });
  body += text(34, 86, "[", { size: 18, fill: theme.muted, weight: 700 });
  for (let i = 0; i < 10; i++) body += rect(54 + i * 22, 72, 16, 16, theme.shades[Math.min(4, 1 + Math.floor(i / 3))], { rx: 1, cls: "p", delay: i * 0.18 });
  body += text(54 + 10 * 22 + 2, 86, "]", { size: 18, fill: theme.muted, weight: 700 });
  body += text(54 + 10 * 22 + 30, 86, config.footerText ?? "Building something new...", { size: 14, fill: theme.text });
  body += rect(54 + 10 * 22 + 30 + (config.footerText ?? "Building something new...").length * 8.4 + 6, 72, 9, 17, theme.accent, { cls: "cur" });
  return { width, height, body, title: "Footer", desc: "A git push progress bar: Building something new." };
}

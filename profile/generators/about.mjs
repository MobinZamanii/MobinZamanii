import { rect, text, fitText } from "../utils/svg.mjs";

export const id = "about";

/** Deterministic 7-char "commit hash" for decoration. */
function hash(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(16).padStart(8, "0").slice(0, 7);
}

export function build({ config, theme }) {
  const width = 1280, lineH = 36;
  const height = 120 + config.bio.length * lineH;
  let body = rect(1, 1, width - 2, 36, theme.panel, { rx: 9 });
  [theme.shades[1], theme.shades[2], theme.shades[3]].forEach((c, i) => (body += rect(20 + i * 20, 13, 11, 11, c, { rx: 1 })));
  body += text(width / 2, 24, `${config.username}@github: ~/about`, { size: 12, fill: theme.muted, anchor: "middle", weight: 600 });
  body += text(30, 74, "$ git log --oneline", { size: 16, fill: theme.accent, weight: 700 });
  config.bio.forEach((line, i) => {
    const y = 112 + i * lineH;
    const ref = i === 0 ? "(HEAD -> main) " : "";
    body += rect(30, y - 11, 11, 11, theme.shades[Math.min(4, 4 - (i % 3))], { rx: 1, cls: "a", delay: 0.2 + i * 0.15 });
    body += text(54, y, hash(line), { size: 14, fill: theme.accent, weight: 600 });
    const used = ref ? 54 + 8 * 14 * 0.6 + ref.length * 14 * 0.6 + 12 : 0;
    if (ref) body += text(54 + 8 * 14 * 0.6, y, ref, { size: 14, fill: theme.highlight, weight: 700 });
    const x = ref ? used - 12 + 4 : 54 + 8 * 14 * 0.6;
    body += text(x, y, fitText(line, 14, width - x - 30), { size: 14, fill: theme.text });
  });
  const endY = 112 + config.bio.length * lineH;
  body += text(30, endY, "$", { size: 16, fill: theme.accent, weight: 700 });
  body += rect(48, endY - 14, 9, 17, theme.accent, { cls: "cur" });
  return {
    width, height, body,
    title: "About, shown as a git log",
    desc: config.bio.join(". "),
  };
}

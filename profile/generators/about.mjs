import { rect, text, wrapText } from "../utils/svg.mjs";

export const id = "about";
export const alt = "About me, shown as a git log";

/** Deterministic 7-char "commit hash" for decoration. */
function hash(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(16).padStart(8, "0").slice(0, 7);
}

const W = 830, MONO_W = 0.6;

export function build({ config, theme }) {
  let body = rect(1, 1, W - 2, 40, theme.panel, { rx: 11 }) + rect(1, 22, W - 2, 19, theme.panel);
  [theme.shades[1], theme.shades[2], theme.shades[3]].forEach((c, i) => (body += rect(22 + i * 18, 15, 10, 10, c, { rx: 1 })));
  body += text(W / 2, 26, `${config.username}@github: ~/about`, { size: 13, fill: theme.muted, anchor: "middle", weight: 600, mono: true });
  body += text(24, 80, "$ git log --oneline", { size: 16, fill: theme.accent, weight: 700, mono: true });

  let y = 120;
  config.bio.forEach((line, i) => {
    const hashW = 7 * 14 * MONO_W;
    const ref = i === 0 ? "(HEAD -> main)" : "";
    const refW = ref ? (ref.length + 1) * 14 * MONO_W : 0;
    const msgX = 24 + 20 + hashW + 14 + refW;
    const lines = wrapText(line, 14.5, W - 24 - msgX, 2, MONO_W);
    body += rect(24, y - 10, 10, 10, theme.shades[Math.min(4, 4 - (i % 3))], { rx: 1, cls: "a", delay: 0.2 + i * 0.15 });
    body += text(44, y, hash(line), { size: 14, fill: theme.accent, weight: 600, mono: true });
    if (ref) body += text(44 + hashW + 14, y, ref, { size: 14, fill: theme.highlight, weight: 700, mono: true });
    lines.forEach((l, k) => (body += text(msgX, y + k * 21, l, { size: 14.5, fill: theme.text, mono: true })));
    y += 12 + lines.length * 21 + 8;
  });
  body += text(24, y + 2, "$", { size: 16, fill: theme.accent, weight: 700, mono: true });
  body += rect(42, y - 13, 10, 18, theme.accent, { cls: "cur" });
  return { width: W, height: y + 34, body, title: "About, shown as a git log", desc: config.bio.join(". ") };
}

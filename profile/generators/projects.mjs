import { rect, text, wrapText, fitText, pixelText } from "../utils/svg.mjs";
import { languageColor } from "../utils/colors.mjs";

export const id = "projects";
export const alt = "More repositories on GitHub";

const W = 830, P = 24, SANS_W = 0.58;

export function build({ data, theme }) {
  const projects = data.projects;
  const gap = 16, cardW = (W - P * 2 - gap) / 2, cardH = 168, top = 60;
  const rows = Math.max(1, Math.ceil(projects.length / 2));
  const unverified = projects.some((p) => p.source === "config");
  const height = top + rows * (cardH + gap) - gap + (unverified ? 46 : 24);
  let body = rect(P, 22, 10, 10, theme.accent, { rx: 1 }) + pixelText(P + 20, 20, "MORE ON GITHUB", { cell: 2, fill: theme.text });
  if (!projects.length) body += text(P, 90, "No public repositories found yet.", { size: 15, fill: theme.muted });
  projects.forEach((p, i) => {
    const x = P + (i % 2) * (cardW + gap), y = top + Math.floor(i / 2) * (cardH + gap);
    const inner = cardW - 44;
    body += rect(x, y, cardW, cardH, theme.panel, { rx: 8, stroke: theme.border });
    body += rect(x, y + 14, 4, cardH - 28, theme.accent);
    body += text(x + 22, y + 34, fitText(p.name, 17, inner, SANS_W), { size: 17, fill: theme.text, weight: 700 });
    const desc = p.description ?? "No description on GitHub";
    wrapText(desc, 13.5, inner, 3, SANS_W).forEach((line, k) => (body += text(x + 22, y + 60 + k * 20, line, { size: 13.5, fill: p.description ? theme.secondary : theme.muted })));
    let bx = x + 22;
    const by = y + 134;
    if (p.language) {
      body += rect(bx, by - 11, 12, 12, languageColor(p.language), { rx: 2 });
      body += text(bx + 19, by, p.language, { size: 13, fill: theme.text, weight: 600 });
      bx += 19 + p.language.length * 13 * SANS_W + 20;
    }
    if (Number.isFinite(p.stars)) {
      body += rect(bx, by - 11, 12, 12, theme.accent2, { rx: 2 });
      body += text(bx + 19, by, `${p.stars} ${p.stars === 1 ? "star" : "stars"}`, { size: 13, fill: theme.text, weight: 600 });
    }
    // Full URL when it fits; otherwise drop the host prefix rather than cutting the repo name.
    let shown = p.url.replace("https://", "");
    if (shown.length * 12 * 0.6 > inner) shown = shown.replace(/^github\.com\//, "");
    body += text(x + 22, y + cardH - 12, fitText(shown, 12, inner, 0.6), { size: 12, fill: theme.accent, mono: true });
  });
  if (unverified) body += text(P, height - 22, "Descriptions come from config.json and have not been checked against GitHub yet.", { size: 12.5, fill: theme.muted });
  return {
    width: W, height, body, sample: data.sample,
    title: "More repositories on GitHub",
    desc: projects.map((p) => `${p.name}${p.description ? ": " + p.description : ""}`).join(". "),
  };
}

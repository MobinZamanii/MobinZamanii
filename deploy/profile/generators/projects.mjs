import { rect, text, wrapText, fitText } from "../utils/svg.mjs";
import { languageColor } from "../utils/colors.mjs";

export const id = "projects";

export function build({ data, theme }) {
  const projects = data.projects;
  const cardW = 598, cardH = 128, gapX = 16, gapY = 16, left = 34, top = 56;
  const rows = Math.max(1, Math.ceil(projects.length / 2));
  const unverified = projects.some((p) => p.source === "config");
  const width = 1280, height = top + rows * (cardH + gapY) + (unverified ? 14 : 4);
  let body = text(34, 36, "SELECTED PROJECTS", { size: 14, fill: theme.accent, weight: 700, spacing: 1 });
  if (!projects.length) body += text(34, 90, "No public repositories found yet.", { size: 13, fill: theme.muted });
  projects.forEach((p, i) => {
    const x = left + (i % 2) * (cardW + gapX), y = top + Math.floor(i / 2) * (cardH + gapY);
    body += rect(x, y, cardW, cardH, theme.panel, { rx: 4, stroke: theme.border });
    body += rect(x, y, 6, cardH, theme.accent);
    body += text(x + 24, y + 28, fitText(p.name, 16, cardW - 48), { size: 16, fill: theme.text, weight: 700 });
    const desc = p.description ?? "No description on GitHub";
    wrapText(desc, 11.5, cardW - 48, 2).forEach((line, k) => (body += text(x + 24, y + 52 + k * 17, line, { size: 11.5, fill: p.description ? theme.muted : theme.border })));
    let bx = x + 24;
    const by = y + 92;
    if (p.language) {
      body += rect(bx, by - 10, 11, 11, languageColor(p.language), { rx: 1 });
      body += text(bx + 17, by, p.language, { size: 11, fill: theme.text, weight: 600 });
      bx += 17 + p.language.length * 6.6 + 18;
    }
    if (Number.isFinite(p.stars)) {
      body += rect(bx, by - 10, 11, 11, theme.shades[3], { rx: 1 });
      body += text(bx + 17, by, `${p.stars} ${p.stars === 1 ? "star" : "stars"}`, { size: 11, fill: theme.text, weight: 600 });
    }
    body += text(x + 24, y + 116, fitText(p.url.replace("https://", ""), 10, cardW - 48), { size: 10, fill: theme.accent });
  });
  if (unverified) body += text(34, height - 8, "Descriptions come from config.json and have not been checked against GitHub yet.", { size: 10, fill: theme.muted });
  return {
    width, height, body, sample: data.sample,
    title: "Selected projects",
    desc: projects.map((p) => `${p.name}${p.description ? ": " + p.description : ""}`).join(". "),
  };
}

import { rect, text, pixelText, wrapText, fitText, textWidth } from "../utils/svg.mjs";
import { languageColor } from "../utils/colors.mjs";
import { STATUS, statusOf, repoUrl } from "../utils/research.mjs";

export const id = "featured";
export const alt = "Featured research projects";

const W = 830, P = 24, SANS = 0.58;

function chipRow(items, x0, y, maxX, theme, style) {
  let out = "", x = x0, rows = 1;
  for (const label of items) {
    const w = Math.ceil(textWidth(label, 12, 0.57)) + 22;
    if (x + w > maxX && x > x0) { x = x0; y += 30; rows++; }
    out += rect(x, y, w, 24, style === "tech" ? theme.bg : theme.panel, { rx: 5, stroke: style === "tech" ? theme.accent2 : theme.border });
    out += text(x + w / 2, y + 16.5, label, { size: 12, fill: style === "tech" ? theme.text : theme.secondary, weight: 600, anchor: "middle" });
    x += w + 8;
  }
  return { svg: out, rows };
}

export function build({ config, data, theme }) {
  const projects = config.research.projects;
  const top = 60, blockGap = 16;
  let y = top, body = rect(P, 22, 10, 10, theme.accent, { rx: 1 }) + pixelText(P + 20, 20, "FEATURED RESEARCH", { cell: 2, fill: theme.text });
  projects.forEach((p, i) => {
    const x = P, w = W - P * 2, tx = x + 84, textW = w - 84 - 24;
    const status = STATUS[statusOf(p)];
    const url = repoUrl(config, p);
    const live = p.repo ? data.researchRepos?.[p.repo] : null;
    // A status pill is shown only when a status is known; "unknown" makes no claim either way.
    const showPill = statusOf(p) !== "unknown";
    const label = status.label, pw = showPill ? Math.ceil(label.length * 11 * 0.68) + 24 : 0;
    const titleLines = wrapText(p.title, 18, textW - (showPill ? pw + 16 : 0), 2, SANS);
    const ex = (titleLines.length - 1) * 22; // a long title wraps to two lines and pushes the rest down
    // The description shown on GitHub (live API data) wins; config.json is the fallback for previews.
    const rawDesc = (live?.description || p.description || "").trim();
    const desc = rawDesc ? wrapText(rawDesc[0].toUpperCase() + rawDesc.slice(1), 13.5, textW, 3, SANS) : [];
    let cy = y + 62 + ex + Math.max(0, desc.length - 1) * 20 + 18;
    const tech = p.tech?.length ? chipRow(p.tech, tx, cy, x + w - 20, theme, "tech") : null;
    if (tech) cy += tech.rows * 30;
    const methods = p.methods?.length ? chipRow(p.methods, tx, cy, x + w - 20, theme, "method") : null;
    if (methods) cy += methods.rows * 30;
    const h = cy - y + 38;
    body += rect(x, y, w, h, theme.panel, { rx: 8, stroke: theme.border });
    body += rect(x, y + 14, 4, h - 28, theme.accent);
    body += pixelText(x + 24, y + 22, String(i + 1).padStart(2, "0"), { cell: 4, fill: theme.accent });
    // status pill (right aligned)
    if (showPill) {
      body += rect(x + w - 20 - pw, y + 18, pw, 24, "none", { rx: 5, stroke: theme[status.tone] });
      body += text(x + w - 20 - pw / 2, y + 34, label, { size: 11, fill: theme[status.tone], weight: 700, anchor: "middle", spacing: 0.8 });
    }
    titleLines.forEach((l, k) => (body += text(tx, y + 36 + k * 22, l, { size: 18, fill: theme.text, weight: 700 })));
    desc.forEach((l, k) => (body += text(tx, y + 62 + ex + k * 20, l, { size: 13.5, fill: theme.secondary })));
    if (tech) body += tech.svg;
    if (methods) body += methods.svg;
    // footer: repository (+ live stats) and paper
    const fy = y + h - 14;
    if (url) {
      body += text(tx, fy, fitText(url.replace("https://", ""), 12, 430, 0.6), { size: 12, fill: theme.accent, mono: true });
      let sx = tx + Math.min(430, url.replace("https://", "").length * 7.2) + 20;
      if (live?.language) {
        body += rect(sx, fy - 11, 11, 11, languageColor(live.language), { rx: 2 });
        body += text(sx + 17, fy, live.language, { size: 12.5, fill: theme.text, weight: 600 });
        sx += 17 + live.language.length * 12.5 * SANS + 18;
      }
      if (Number.isFinite(live?.stars)) {
        body += rect(sx, fy - 11, 11, 11, theme.accent2, { rx: 2 });
        body += text(sx + 17, fy, `${live.stars} ${live.stars === 1 ? "star" : "stars"}`, { size: 12.5, fill: theme.text, weight: 600 });
      }
    } else body += text(tx, fy, "Repository: not linked yet", { size: 12.5, fill: theme.muted });
    if (p.publication?.url) body += text(x + w - 20, fy, fitText("Paper: " + p.publication.url.replace("https://", ""), 12, 300, 0.6), { size: 12, fill: theme.accent, mono: true, anchor: "end" });
    else if (p.publication?.source && statusOf(p) !== "unknown") body += text(x + w - 20, fy, `status source: ${p.publication.source}`, { size: 12, fill: theme.muted, anchor: "end" });
    y += h + blockGap;
  });
  return {
    width: W, height: y - blockGap + P, body,
    title: "Featured research projects",
    desc: projects.map((p) => `${p.title}${statusOf(p) !== "unknown" ? " (" + STATUS[statusOf(p)].label.toLowerCase() + ")" : ""}${p.description ? ": " + p.description : ""}`).join(" "),
  };
}

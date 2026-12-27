import * as icons from "simple-icons";
import { rect, text, pixelText, pixelWidth, pixelHeight, num, esc } from "../utils/svg.mjs";
import { skillUsage } from "../utils/research.mjs";

export const id = "stack";
export const alt = "Technical skills by category";

const W = 830, P = 24, SLOT = 16, CHIP_H = 32, GAP = 8, ROW = CHIP_H + GAP, FONT = 13.5, RATIO = 0.6;

/**
 * How a skill is drawn inside its fixed 16px slot, so every chip aligns the same way:
 *  logo     - Simple Icons path (CC0 data; brand marks belong to their owners)
 *  monogram - one pixel-font letter in a small tile (tools without a logo)
 *  marker   - a small square (conceptual skills such as "Genomics")
 * A configured icon that does not exist falls back to a monogram and is reported as a warning.
 */
export function resolveGlyph(item, warnings = []) {
  if (item.icon) {
    const icon = icons[item.icon];
    if (icon?.path) return { kind: "logo", path: icon.path };
    warnings.push(`icon "${item.icon}" for "${item.label}" was not found in simple-icons; using a monogram`);
    return { kind: "monogram", letter: (item.glyph ?? item.label[0]).toUpperCase() };
  }
  if (item.glyph) return { kind: "monogram", letter: item.glyph.toUpperCase() };
  return { kind: "marker" };
}

export const chipWidth = (label, used) => 12 + SLOT + 8 + Math.ceil(label.length * FONT * RATIO) + (used ? 26 : 14);

function drawSlot(g, x, y, theme, delay) {
  if (g.kind === "logo") return `<path d="${g.path}" transform="translate(${num(x)} ${num(y)}) scale(${num(SLOT / 24)})" fill="${theme.highlight}" class="ic" style="animation-delay:${num(delay)}s"/>`;
  if (g.kind === "monogram")
    return `<g class="ic" style="animation-delay:${num(delay)}s">${rect(x, y, SLOT, SLOT, theme.bg, { rx: 3, stroke: theme.border })}${pixelText(x + (SLOT - pixelWidth(g.letter, 2)) / 2, y + (SLOT - pixelHeight(2)) / 2, g.letter, { cell: 2, fill: theme.highlight })}</g>`;
  return rect(x + 4.5, y + 4.5, 7, 7, theme.shades[3], { rx: 1 });
}

export function build({ config, theme, warnings = [] }) {
  const usage = skillUsage(config);
  let body = rect(P, 22, 10, 10, theme.accent, { rx: 1 }) + pixelText(P + 20, 20, "TECH STACK", { cell: 2, fill: theme.text });
  let y = 62, n = 0;
  for (const cat of config.skills) {
    body += pixelText(P, y, cat.category, { cell: 2, fill: theme.secondary });
    y += 14 + 14;
    let x = P;
    for (const item of cat.items) {
      const used = usage.get(item.label.toLowerCase()) ?? [];
      const w = chipWidth(item.label, used.length > 0);
      if (x + w > W - P && x > P) { x = P; y += ROW; }
      const tip = `${item.label} — ${cat.category}` + (used.length ? ` · used in: ${used.join("; ")}` : "");
      body += `<g class="chip"><title>${esc(tip)}</title>` + rect(x, y, w, CHIP_H, theme.panel, { rx: 7, stroke: used.length ? theme.accent2 : theme.border, cls: "cb" });
      body += drawSlot(resolveGlyph(item, warnings), x + 12, y + (CHIP_H - SLOT) / 2, theme, Math.min(0.1 + n * 0.03, 1));
      body += text(x + 12 + SLOT + 8, y + 21, item.label, { size: FONT, fill: theme.text, weight: 600 });
      if (used.length) body += rect(x + w - 18, y + (CHIP_H - 6) / 2, 6, 6, theme.accent2, { rx: 1 });
      body += "</g>";
      x += w + GAP;
      n++;
    }
    y += ROW + 16;
  }
  body += rect(P, y - 4, 8, 8, theme.accent2, { rx: 1 }) + text(P + 16, y + 5, "Used in a featured research project below (derived from the project list, not self-rated)", { size: 12.5, fill: theme.muted });
  return {
    width: W, height: y + 28, body,
    title: "Technical skills by category",
    desc: config.skills.map((c) => `${c.category}: ${c.items.map((i) => esc(i.label)).join(", ")}`).join(". ") + ". No proficiency levels are implied.",
  };
}

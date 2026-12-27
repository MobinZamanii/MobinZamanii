// Small, dependency-free SVG helpers shared by all card generators.
import { layoutPixelText, GLYPH_H } from "./typography.mjs";

// Typography: bitmap (pixel) type for display text, clean system fonts for reading text.
// Web fonts cannot load inside an <img> SVG on GitHub, so only system stacks are used.
export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';
export const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const FONT = MONO; // backwards compatible name

export const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** Round to 2 decimals so floating point noise never changes the output. */
export const num = (v) => String(Math.round(v * 100) / 100);

export function rect(x, y, w, h, fill, { rx = 0, cls = "", delay = null, stroke = null, opacity = null } = {}) {
  const a = [`x="${num(x)}"`, `y="${num(y)}"`, `width="${num(w)}"`, `height="${num(h)}"`, `fill="${fill}"`];
  if (rx) a.push(`rx="${num(rx)}"`);
  if (stroke) a.push(`stroke="${stroke}" stroke-width="1"`);
  if (opacity !== null) a.push(`opacity="${opacity}"`);
  if (cls) a.push(`class="${cls}"`);
  if (delay !== null) a.push(`style="animation-delay:${num(delay)}s"`);
  return `<rect ${a.join(" ")}/>`;
}

export function text(x, y, s, { size = 14, fill, weight = 400, anchor = null, cls = "", spacing = null, mono = false, length = null } = {}) {
  const a = [`x="${num(x)}"`, `y="${num(y)}"`, `font-family='${mono ? MONO : SANS}'`, `font-size="${size}"`, `fill="${fill}"`];
  if (weight !== 400) a.push(`font-weight="${weight}"`);
  if (anchor) a.push(`text-anchor="${anchor}"`);
  if (spacing) a.push(`letter-spacing="${spacing}"`);
  if (length) a.push(`textLength="${num(length)}" lengthAdjust="spacing"`); // pins the width so neighbours (cursors) stay aligned
  if (cls) a.push(`class="${cls}"`);
  return `<text ${a.join(" ")}>${esc(s)}</text>`;
}

/** Width in px of `s` set in the pixel font at `cell` px per square. */
export const pixelWidth = (s, cell) => layoutPixelText(s).cols * cell;
export const pixelHeight = (cell) => GLYPH_H * cell;

/**
 * Pixel-font text as ONE <path> (horizontal runs of squares merged), so it stays crisp and tiny.
 * `y` is the top of the glyph box. Letters are uppercase only.
 */
export function pixelText(x, y, s, { cell = 2, fill, anchor = "start", cls = "", delay = null } = {}) {
  const { cells, cols } = layoutPixelText(String(s).toUpperCase());
  const w = cols * cell;
  const x0 = anchor === "end" ? x - w : anchor === "middle" ? x - w / 2 : x;
  const rows = new Map();
  for (const c of cells) (rows.get(c.row) ?? rows.set(c.row, []).get(c.row)).push(c.col);
  let d = "";
  for (const [row, colsArr] of [...rows].sort((a, b) => a[0] - b[0])) {
    colsArr.sort((a, b) => a - b);
    let start = colsArr[0], prev = start;
    const flush = () => { d += `M${num(x0 + start * cell)} ${num(y + row * cell)}h${num((prev - start + 1) * cell)}v${num(cell)}h${num(-(prev - start + 1) * cell)}z`; };
    for (const col of colsArr.slice(1)) {
      if (col === prev + 1) prev = col;
      else { flush(); start = prev = col; }
    }
    flush();
  }
  const attrs = [`d="${d}"`, `fill="${fill}"`];
  if (cls) attrs.push(`class="${cls}"`);
  if (delay !== null) attrs.push(`style="animation-delay:${num(delay)}s"`);
  return `<path ${attrs.join(" ")}/>`;
}

/**
 * Squares as compact paths: one <path> per fill (and opacity), every square its own sub-path.
 * Rounded corners come from a 1.2px round-join stroke (set by squareGroup), so each square keeps
 * its outer size `s`. Typically 3-5x smaller than one <rect> per square.
 * squares: [{x, y, s, fill, opacity?}]
 */
export function squarePaths(squares) {
  const r2 = (v) => Math.round(v * 100) / 100;
  const groups = new Map();
  for (const q of squares) {
    const k = `${q.fill}|${q.opacity ?? ""}`;
    if (!groups.has(k)) groups.set(k, { fill: q.fill, opacity: q.opacity, list: [] });
    groups.get(k).list.push(q);
  }
  let out = "";
  for (const g of groups.values()) {
    let d = "", px = 0, py = 0;
    g.list.forEach((q, i) => {
      const x = r2(q.x + 0.6), y = r2(q.y + 0.6), w = r2(q.s - 1.2);
      d += i === 0 ? `M${x} ${y}` : `m${r2(x - px)} ${r2(y - py)}`;
      px = x; py = y;
      d += `h${w}v${w}h${r2(-w)}z`;
    });
    out += `<path fill="${g.fill}" stroke="${g.fill}" d="${d}"${g.opacity != null ? ` opacity="${g.opacity}"` : ""}/>`;
  }
  return out;
}

/** A group of squarePaths with shared stroke settings and an optional fade-in class + delay. */
export function squareGroup(squares, { cls = "", delay = null } = {}) {
  if (!squares.length) return "";
  const a = ['stroke-width="1.2"', 'stroke-linejoin="round"'];
  if (cls) a.push(`class="${cls}"`);
  if (delay !== null) a.push(`style="animation-delay:${num(delay)}s"`);
  return `<g ${a.join(" ")}>${squarePaths(squares)}</g>`;
}

/** Card heading: a small accent square plus pixel-font title. */
export function cardTitle(x, y, title, theme) {
  return rect(x, y + 2, 10, 10, theme.accent, { rx: 1 }) + pixelText(x + 20, y, title, { cell: 2, fill: theme.text });
}

/** Estimated text width. ratio = average glyph width / font size (mono 0.6, sans ~0.58 as a safe upper bound). */
export const textWidth = (s, size, ratio = 0.6) => String(s).length * size * ratio;

export function fitText(s, size, maxWidth, ratio = 0.6) {
  const max = Math.max(1, Math.floor(maxWidth / (size * ratio)));
  const str = String(s);
  return str.length <= max ? str : str.slice(0, Math.max(1, max - 1)).trimEnd() + "…";
}

/** Greedy word wrap into at most `maxLines`; the last line gets an ellipsis if text was cut. */
export function wrapText(s, size, maxWidth, maxLines, ratio = 0.6) {
  const max = Math.max(1, Math.floor(maxWidth / (size * ratio)));
  const lines = [];
  let line = "";
  for (const word of String(s).split(/\s+/).filter(Boolean)) {
    if (!line) line = word;
    else if ((line + " " + word).length <= max) line += " " + word;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines.map((l) => (l.length > max ? fitText(l, size, maxWidth, ratio) : l));
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1];
  kept[maxLines - 1] = (last.length >= max ? last.slice(0, max - 1).trimEnd() : last) + "…";
  return kept;
}

// Animations are decorative and "from"-only: the static SVG is always the complete picture, so a
// renderer without animation support (or reduced motion) shows everything immediately.
//  .cf = whole-card fade   .a/.r = squares/rows fade   .ic = icons fade + 4px rise (subtle)
const STYLE = `
@keyframes fade{from{opacity:0}}
@keyframes rise{from{opacity:0;transform:translateY(4px)}}
@keyframes blink{50%{opacity:0}}
@keyframes pulse{0%,100%{opacity:.3}50%{opacity:1}}
.cf{animation:fade .45s ease-out backwards}
.a,.r{animation:fade .6s ease-out backwards}
.ic{animation:rise .7s ease-out backwards}
.cur{animation:blink 1.1s steps(1) infinite}
.p{animation:pulse 2.4s ease-in-out infinite}
.chip:hover .cb{stroke:#36CFC4}
@media (prefers-reduced-motion:reduce){.cf,.a,.r,.ic,.cur,.p{animation:none}}`.trim();

/** Wrap a card body in a complete, self-contained SVG document. */
export function card({ width, height, theme, title, desc, body, sample = false }) {
  const label = sample
    ? rect(width - 142, 14, 118, 26, "none", { rx: 4, stroke: theme.warn }) +
      text(width - 83, 32, "SAMPLE DATA", { size: 12, fill: theme.warn, anchor: "middle", weight: 700, spacing: 1 })
    : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t d">` +
    `<title id="t">${esc(title)}</title><desc id="d">${esc(desc)}</desc>` +
    `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${theme.bgTop}"/><stop offset="1" stop-color="${theme.bg}"/></linearGradient></defs>` +
    `<style>${STYLE}</style>` +
    rect(0.5, 0.5, width - 1, height - 1, "url(#bg)", { rx: 12, stroke: theme.border }) +
    `<g class="cf">${body}${label}</g>` +
    `</svg>\n`
  );
}

/**
 * Structural validation (no XML library needed): balanced tags, one root, and
 * nothing GitHub would strip or that could break self-containment.
 */
export function validateSvg(svg) {
  const problems = [];
  if (!svg.startsWith("<svg ")) problems.push("must start with <svg");
  if (!/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg)) problems.push("missing SVG xmlns");
  for (const [re, msg] of [
    [/<script/i, "contains <script>"],
    [/<foreignObject/i, "contains <foreignObject>"],
    [/\son[a-z]+\s*=/i, "contains an event handler attribute"],
    [/@import/i, "contains @import"],
    [/(href|src)\s*=\s*["']\s*(https?:)?\/\//i, "references an external resource"],
    [/url\(\s*["']?\s*(https?:)?\/\//i, "uses an external url()"],
    [/\b(NaN|undefined|Infinity)\b/, "contains NaN/undefined/Infinity"],
  ])
    if (re.test(svg)) problems.push(msg);

  const stack = [];
  const re = /<(\/?)([A-Za-z][\w:-]*)([^>]*?)(\/?)>/g;
  let m;
  while ((m = re.exec(svg))) {
    const [, close, name, , self] = m;
    if (self) continue;
    if (close) {
      if (stack.pop() !== name) {
        problems.push(`unbalanced </${name}>`);
        break;
      }
    } else stack.push(name);
  }
  if (stack.length) problems.push(`unclosed <${stack.at(-1)}>`);
  if (!svg.trimEnd().endsWith("</svg>")) problems.push("must end with </svg>");
  return problems;
}

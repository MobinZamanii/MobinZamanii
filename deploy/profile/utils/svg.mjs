// Small, dependency-free SVG helpers shared by all card generators.
export const FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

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

export function text(x, y, s, { size = 14, fill, weight = 400, anchor = null, cls = "", spacing = null } = {}) {
  const a = [`x="${num(x)}"`, `y="${num(y)}"`, `font-family='${FONT}'`, `font-size="${size}"`, `fill="${fill}"`];
  if (weight !== 400) a.push(`font-weight="${weight}"`);
  if (anchor) a.push(`text-anchor="${anchor}"`);
  if (spacing) a.push(`letter-spacing="${spacing}"`);
  if (cls) a.push(`class="${cls}"`);
  return `<text ${a.join(" ")}>${esc(s)}</text>`;
}

/** Monospace width estimate (0.6em per character). */
export const textWidth = (s, size) => String(s).length * size * 0.6;

export function fitText(s, size, maxWidth) {
  const max = Math.max(1, Math.floor(maxWidth / (size * 0.6)));
  const str = String(s);
  return str.length <= max ? str : str.slice(0, Math.max(1, max - 1)).trimEnd() + "…";
}

export function wrapText(s, size, maxWidth, maxLines) {
  const max = Math.max(1, Math.floor(maxWidth / (size * 0.6)));
  const lines = [];
  let line = "";
  for (const word of String(s).split(/\s+/).filter(Boolean)) {
    if (!line) line = word;
    else if ((line + " " + word).length <= max) line += " " + word;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = fitText(kept[maxLines - 1] + "…", size, maxWidth - size * 0.6).replace(/…?$/, "") + "…";
    return kept;
  }
  return lines;
}

const STYLE = `
@keyframes pop{from{opacity:0;transform:scale(.4)}}
@keyframes blink{50%{opacity:0}}
@keyframes pulse{0%,100%{opacity:.3}50%{opacity:1}}
.a{animation:pop .45s ease-out backwards;transform-box:fill-box;transform-origin:center}
.cur{animation:blink 1.1s steps(1) infinite}
.p{animation:pulse 2.4s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.a,.cur,.p{animation:none}}`.trim();

/** Wrap a card body in a complete, self-contained SVG document. */
export function card({ width, height, theme, title, desc, body, sample = false }) {
  const label = sample
    ? text(width - 24, 28, "SAMPLE DATA", { size: 11, fill: theme.muted, anchor: "end", weight: 600, spacing: 1 })
    : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t d">` +
    `<title id="t">${esc(title)}</title><desc id="d">${esc(desc)}</desc>` +
    `<style>${STYLE}</style>` +
    rect(0.5, 0.5, width - 1, height - 1, theme.card, { rx: 10, stroke: theme.border }) +
    body +
    label +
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

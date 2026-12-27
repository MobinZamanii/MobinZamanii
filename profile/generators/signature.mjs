import { rect, text, num, pixelText, pixelWidth, squareGroup, squarePaths } from "../utils/svg.mjs";

export const id = "signature";
export const alt = "AI × Biology: a DNA double helix that turns into a neural network";

const W = 830;
const CY = 118; // vertical centre of the artwork
const q = (v, step = 0.1) => Math.round(v / step) * step; // quantise to keep the number of paths small
const r2 = (v) => Math.round(v * 100) / 100;

/** Helix points (two strands, depth-shaded). Deterministic maths only. */
export function helixSquares(theme) {
  const out = [];
  for (let i = 0; i <= 66; i++) {
    const x = 40 + i * 6, th = i * 0.27;
    const taper = x < 300 ? 1 : Math.max(0.12, 1 - (x - 300) / 150);
    for (const [phase, fill] of [[1, theme.accent], [-1, theme.accent2]]) {
      const z = Math.cos(th) * phase; // -1 (back) .. 1 (front)
      const s = r2(5.4 + 2.6 * z);
      const y = CY + phase * 46 * Math.sin(th);
      out.push({ i, x: r2(x - s / 2), y: r2(y - s / 2), s, fill, opacity: r2(Math.max(0.1, q((0.55 + 0.45 * ((z + 1) / 2)) * taper))) });
    }
  }
  return out;
}

const hex = (cx, cy, r) => Array.from({ length: 6 }, (_, k) => [r2(cx + r * Math.cos(Math.PI / 6 + (k * Math.PI) / 3)), r2(cy + r * Math.sin(Math.PI / 6 + (k * Math.PI) / 3))]);
const poly = (pts) => "M" + pts.map((p) => p.join(" ")).join("L") + "Z";

export function build({ config, theme }) {
  const height = 326;
  let body = "";

  // faint lab-paper grid
  const grid = [];
  for (let gx = 36; gx <= 794; gx += 24) for (let gy = 30; gy <= 206; gy += 24) grid.push({ x: gx, y: gy, s: 3, fill: theme.accent2, opacity: 0.1 });
  body += `<g class="a" stroke-width="1.2" stroke-linejoin="round">${squarePaths(grid)}</g>`;

  // DNA double helix: rungs first (behind), then strands sweeping in left to right
  let rungs = "";
  for (let i = 1; i <= 62; i += 3) {
    const s = Math.sin(i * 0.27);
    if (Math.abs(s) < 0.3) continue;
    const x = 40 + i * 6;
    rungs += `M${x} ${r2(CY - 46 * s)}V${r2(CY + 46 * s)}`;
  }
  body += `<path class="a" d="${rungs}" fill="none" stroke="${theme.accent}" stroke-opacity=".28" stroke-width="1.5" style="animation-delay:.3s"/>`;
  const helix = helixSquares(theme);
  for (let g = 0; g < 10; g++) body += squareGroup(helix.filter((p) => Math.floor(p.i / 6.7) === g), { cls: "r", delay: 0.1 + g * 0.08 });

  // base letters under the helix (decorative sequence)
  body += `<g opacity=".6">${pixelText(40, 200, "ATGGCCATTGTAATGGGCCGCTGAAAGGG", { cell: 2, fill: theme.muted, cls: "a", delay: 0.9 })}</g>`;

  // neural network: 4 layers of square nodes, all-to-all links, one highlighted path
  const xs = [478, 572, 666, 760], counts = [4, 5, 5, 3], active = [1, 2, 1, 1];
  const pos = counts.map((n, L) => Array.from({ length: n }, (_, j) => [xs[L], r2(CY + (j - (n - 1) / 2) * 34)]));
  let faint = "", strong = "", feed = "";
  for (let L = 0; L < 3; L++) for (const a of pos[L]) for (const b of pos[L + 1]) faint += `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
  for (let L = 0; L < 3; L++) strong += `M${pos[L][active[L]].join(" ")}L${pos[L + 1][active[L + 1]].join(" ")}`;
  for (const b of pos[0]) feed += `M452 ${CY}L${b[0]} ${b[1]}`;
  body += `<path class="a" d="${feed}" fill="none" stroke="${theme.accent2}" stroke-opacity=".2" stroke-width="1" style="animation-delay:.8s"/>`;
  body += `<path class="a" d="${faint}" fill="none" stroke="${theme.accent}" stroke-opacity=".2" stroke-width="1" style="animation-delay:.9s"/>`;
  body += `<path class="a" d="${strong}" fill="none" stroke="${theme.highlight}" stroke-opacity=".9" stroke-width="1.6" style="animation-delay:1.1s"/>`;
  pos.forEach((layer, L) =>
    layer.forEach(([x, y], j) => {
      const on = j === active[L];
      body += rect(x - 6, y - 6, 12, 12, on ? theme.highlight : theme.bg, { rx: 2, stroke: on ? theme.highlight : theme.accent2, cls: "a", delay: 0.9 + L * 0.12 });
    }),
  );
  body += pixelText(478, 200, "Y = F(X)", { cell: 2, fill: theme.muted, cls: "a", delay: 1.3 });

  // molecular rings (fused) with a substituent, and a cell: kept faint and small
  const h1 = hex(318, 44, 13), h2 = hex(318 + 13 * Math.sqrt(3), 44, 13);
  body += `<g class="a" style="animation-delay:1.2s" fill="none" stroke="${theme.accent2}" stroke-opacity=".6" stroke-width="1.4" stroke-linejoin="round"><path d="${poly(h1)}${poly(h2)}"/><path d="M${h2[0].join(" ")}L${r2(h2[0][0] + 14)} ${r2(h2[0][1] - 8)}"/></g>`;
  body += squareGroup([...h1.slice(0, 3), ...h2.slice(3, 5)].map(([x, y]) => ({ x: x - 2.5, y: y - 2.5, s: 5, fill: theme.highlight })), { cls: "a", delay: 1.3 });
  body += `<g class="a" style="animation-delay:1.3s" fill="none" stroke="${theme.accent}" stroke-opacity=".55" stroke-width="1.4"><circle cx="770" cy="44" r="20"/><circle cx="770" cy="44" r="7" fill="${theme.accent}" fill-opacity=".25"/></g>`;
  body += squareGroup([[758, 36], [782, 52], [764, 58], [780, 30]].map(([x, y]) => ({ x, y, s: 3, fill: theme.accent2, opacity: 0.7 })), { cls: "a", delay: 1.4 });

  // title block
  const x0 = 28, ty = 236;
  body += pixelText(x0, ty, "AI", { cell: 5, fill: theme.highlight });
  body += pixelText(x0 + pixelWidth("AI ", 5), ty, "×", { cell: 5, fill: theme.accent2 });
  body += pixelText(x0 + pixelWidth("AI × ", 5), ty, "BIOLOGY", { cell: 5, fill: theme.accent });
  body += text(x0, ty + 35 + 28, config.subtitle.split("|").map((s) => s.trim()).join("   |   "), { size: 15, fill: theme.secondary, weight: 500 });

  return {
    width: W, height, body,
    title: "AI × Biology",
    desc: "Signature artwork: a DNA double helix of squares that dissolves into a layered neural network, with faint molecular rings, a cell and a DNA letter sequence. " + config.subtitle,
  };
}

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { renderAll, generators, cardFile } from "../profile/render.mjs";
import { loadConfig } from "../profile/utils/config.mjs";
import { sampleData } from "../profile/utils/data.mjs";
import { theme, languageColors } from "../profile/utils/colors.mjs";
import { contrast } from "../profile/utils/contrast.mjs";
import { pixelText, pixelWidth } from "../profile/utils/svg.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const profile = path.join(root, "profile");
const WIDTH = 830; // GitHub's README column: cards are drawn at display size, so 13px text shows as 13px

async function renderSample() {
  const config = await loadConfig(path.join(profile, "config.json"));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "design-"));
  await renderAll({ config, data: sampleData(config), outDir: dir, avatarFile: path.join(profile, config.avatar) });
  return dir;
}

test("text colours meet WCAG AA (4.5:1) on every surface they sit on", () => {
  const surfaces = [theme.bgTop, theme.bg, theme.panel];
  for (const name of ["text", "secondary", "muted", "accent", "accent2", "highlight", "warn"])
    for (const s of surfaces) assert.ok(contrast(theme[name], s) >= 4.5, `${name} ${theme[name]} on ${s}: ${contrast(theme[name], s).toFixed(2)}`);
  assert.ok(contrast(theme.text, theme.panel) >= 7, "primary text should reach AAA");
  assert.ok(contrast(theme.secondary, theme.panel) >= 7, "secondary text should reach AAA");
});

test("language colours are visible against the card surface (3:1 for graphics)", () => {
  for (const [name, c] of Object.entries(languageColors)) assert.ok(contrast(c, theme.bg) >= 3, `${name} ${c}`);
});

test("palette uses the requested navy / teal / blue family", () => {
  assert.equal(theme.accent, "#36CFC4");
  assert.equal(theme.accent2, "#5AA9E6");
  assert.equal(theme.highlight, "#8BE9DF");
  assert.equal(theme.text, "#F1F5F9");
  assert.equal(theme.panel, "#16263A");
});

test("every card is 830px wide and no text is smaller than 11px", async () => {
  const dir = await renderSample();
  for (const g of generators) {
    const svg = await fs.readFile(path.join(dir, cardFile(g.id)), "utf8");
    assert.match(svg, /width="830"/, g.id);
    for (const m of svg.matchAll(/<text [^>]*font-size="([\d.]+)"/g)) assert.ok(Number(m[1]) >= 11, `${g.id}: font-size ${m[1]}`);
  }
});

test("estimated text extents stay inside the card (no horizontal overflow)", async () => {
  const dir = await renderSample();
  for (const g of generators) {
    const svg = await fs.readFile(path.join(dir, cardFile(g.id)), "utf8");
    const width = Number(svg.match(/<svg [^>]*width="(\d+)"/)[1]);
    for (const m of svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)) {
      const attr = (k) => m[1].match(new RegExp(`${k}="([^"]*)"`))?.[1];
      const size = Number(attr("font-size")), x = Number(attr("x"));
      const mono = /monospace/.test(attr("font-family") ?? "");
      const content = m[2].replace(/&amp;|&lt;|&gt;|&quot;/g, "x");
      const w = attr("textLength") ? Number(attr("textLength")) : content.length * size * (mono ? 0.6 : 0.56);
      const anchor = attr("text-anchor") ?? "start";
      const x0 = anchor === "end" ? x - w : anchor === "middle" ? x - w / 2 : x;
      assert.ok(x0 >= 8 && x0 + w <= width - 8, `${g.id}: "${content}" spans ${x0.toFixed(0)}-${(x0 + w).toFixed(0)} of ${width}`);
    }
  }
});

test("rendered pixels never touch the side/bottom margins (nothing clipped or overflowing)", async () => {
  const dir = await renderSample();
  for (const g of generators) {
    const { data, info } = await sharp(path.join(dir, cardFile(g.id))).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const bright = (x, y) => { const i = (y * info.width + x) * 3; return Math.max(data[i], data[i + 1], data[i + 2]); };
    for (let y = 8; y < info.height - 8; y++) for (const x of [7, 8, 12, 16, info.width - 8, info.width - 12, info.width - 16])
      assert.ok(bright(x, y) < 60, `${g.id}: content in side margin at ${x},${y}`);
    for (let x = 8; x < info.width - 8; x++) for (const y of [info.height - 8, info.height - 12])
      assert.ok(bright(x, y) < 60, `${g.id}: content in bottom margin at ${x},${y}`);
  }
});

test("pixel text: width maths, anchors, and well-formed single path", () => {
  assert.equal(pixelWidth("A", 2), 10);
  assert.equal(pixelWidth("A B", 2), (5 + 1 + 3 + 5) * 2);
  const p = pixelText(100, 10, "HELLO", { cell: 3, fill: "#fff", anchor: "end" });
  assert.match(p, /^<path d="M[^"]+" fill="#fff"\/>$/);
  assert.ok(!/NaN|undefined/.test(p));
  const xs = [...p.matchAll(/M(-?[\d.]+) /g)].map((m) => Number(m[1]));
  assert.ok(Math.max(...xs) < 100, "end-anchored text must not extend past x");
  assert.throws(() => pixelText(0, 0, "ñ", { fill: "#fff" }), /no glyph/);
});

test("every label used by the generators exists in the pixel font", async () => {
  const config = await loadConfig(path.join(profile, "config.json"));
  for (const s of ["PUBLIC REPOS", "CONTRIBUTIONS", "PULL REQUESTS", "STARS RECEIVED", "FOLLOWERS", "CURRENT STREAK", "LONGEST STREAK", "CONTACT & LINKS", "SELECTED PROJECTS", "CONTRIBUTION CALENDAR", "TECH STACK", "LANGUAGES", "GITHUB ACTIVITY", `GITHUB PROFILE / ${config.username}`, config.tagline, "72%", "1,234", "N/A", "DAYS"])
    assert.doesNotThrow(() => pixelText(0, 0, s, { fill: "#fff" }), s);
});

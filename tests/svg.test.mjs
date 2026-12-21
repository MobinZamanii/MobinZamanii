import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { esc, validateSvg, wrapText, fitText, card, rect } from "../profile/utils/svg.mjs";
import { layoutPixelText, glyph } from "../profile/utils/typography.mjs";
import { theme, languageColor } from "../profile/utils/colors.mjs";
import { rampColor } from "../profile/utils/pixel-grid.mjs";

test("esc escapes XML special characters", () => {
  assert.equal(esc(`a&b<c>"d"`), "a&amp;b&lt;c&gt;&quot;d&quot;");
  assert.equal(esc(null), "");
});

test("validateSvg accepts a good card and rejects bad ones", () => {
  const good = card({ width: 10, height: 10, theme: theme, title: "t", desc: "d", body: rect(1, 1, 2, 2, "#fff") });
  assert.deepEqual(validateSvg(good), []);
  assert.ok(validateSvg(good.replace("</svg>\n", "")).length);
  assert.ok(validateSvg(good.replace("<rect", "<script></script><rect")).some((p) => /script/.test(p)));
  assert.ok(validateSvg(good.replace("<rect", '<image href="https://x.y/a.png"/><rect')).some((p) => /external/.test(p)));
  assert.ok(validateSvg(good.replace('width="10"', 'width="NaN"')).some((p) => /NaN/.test(p)));
});

test("pixel font: every glyph is 5x7 and MOBIN renders", () => {
  for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-./ ") {
    const g = glyph(ch);
    assert.equal(g.length, 7);
    assert.ok(g.every((r) => r.length === 5), ch);
  }
  const { cols, rows, cells } = layoutPixelText("MOBIN");
  assert.equal(cols, 5 * 5 + 4);
  assert.equal(rows, 7);
  assert.ok(cells.length > 40);
  assert.throws(() => glyph("ñ"), /no glyph/);
});

test("text helpers never exceed their limits", () => {
  const lines = wrapText("one two three four five six seven eight nine ten eleven twelve", 10, 120, 2);
  assert.ok(lines.length <= 2);
  assert.ok(lines.at(-1).endsWith("…"));
  assert.ok(fitText("abcdefghijklmnop", 10, 60).length <= 10);
});

test("colour helpers are stable", () => {
  assert.equal(rampColor(theme.shades, 0), theme.shades[0]);
  assert.equal(rampColor(theme.shades, 1), theme.shades[4]);
  assert.equal(languageColor("Python"), languageColor("Python"));
  assert.match(languageColor("Zig"), /^#[0-9A-Fa-f]{6}$/);
});

test("sharp can parse a generated card (true XML check)", async () => {
  const svg = card({ width: 40, height: 20, theme: theme, title: "t", desc: "d", body: rect(2, 2, 10, 10, "#35B8B0") });
  const meta = await sharp(Buffer.from(svg)).metadata();
  assert.equal(meta.width, 40);
});

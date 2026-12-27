import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { renderAll, generators, buildReadme, cardFile, toAscii, writeReadme } from "../profile/render.mjs";
import { loadConfig } from "../profile/utils/config.mjs";
import { sampleData } from "../profile/utils/data.mjs";
import { validateSvg } from "../profile/utils/svg.mjs";
import { theme } from "../profile/utils/colors.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const profile = path.join(root, "profile");

async function renderTo(dir, data, config) {
  config ??= await loadConfig(path.join(profile, "config.json"));
  data ??= sampleData(config);
  return renderAll({ config, data, outDir: path.join(dir, "cards"), readmePath: path.join(dir, "README.md"), avatarFile: path.join(profile, config.avatar) });
}

test("renders exactly one dark-mode card per generator, all valid, all parseable", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "cards-"));
  const { written } = await renderTo(dir);
  assert.deepEqual(written, generators.map((g) => cardFile(g.id)));
  assert.ok(written.every((n) => n.endsWith("-dark.svg")));
  assert.deepEqual((await fs.readdir(path.join(dir, "cards"))).sort(), [...written].sort());
  for (const name of written) {
    const svg = await fs.readFile(path.join(dir, "cards", name), "utf8");
    assert.deepEqual(validateSvg(svg), [], name);
    const meta = await sharp(Buffer.from(svg)).metadata();
    assert.ok(meta.width > 0 && meta.height > 0, name);
    assert.match(svg, /prefers-reduced-motion/, `${name} must respect reduced motion`);
    assert.match(svg, /fill="url\(#bg\)"/, `${name} must use the dark gradient card surface`);
    assert.ok(svg.includes(theme.bgTop) && svg.includes(theme.bg), `${name} must use the navy palette`);
  }
});

test("no light-mode artefacts: stale light cards are removed, README has no theme switching", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "cards-"));
  await fs.mkdir(path.join(dir, "cards"));
  await fs.writeFile(path.join(dir, "cards", "header-light.svg"), "<svg/>");
  await fs.writeFile(path.join(dir, "cards", "notes.txt"), "keep me"); // non-SVG files are never touched
  const res = await renderTo(dir);
  assert.deepEqual(res.removed, ["header-light.svg"]);
  const files = await fs.readdir(path.join(dir, "cards"));
  assert.ok(!files.some((f) => f.includes("light")));
  assert.ok(files.includes("notes.txt"));
  const readme = await fs.readFile(path.join(dir, "README.md"), "utf8");
  for (const banned of ["<picture", "<source", "prefers-color-scheme", "-light.svg", "light"]) assert.ok(!readme.includes(banned), `README must not contain "${banned}"`);
});

test("output is deterministic", async () => {
  const a = await fs.mkdtemp(path.join(os.tmpdir(), "cards-"));
  const b = await fs.mkdtemp(path.join(os.tmpdir(), "cards-"));
  const { written } = await renderTo(a);
  await renderTo(b);
  for (const name of written) assert.equal(await fs.readFile(path.join(a, "cards", name), "utf8"), await fs.readFile(path.join(b, "cards", name), "utf8"), name);
  assert.equal(await fs.readFile(path.join(a, "README.md"), "utf8"), await fs.readFile(path.join(b, "README.md"), "utf8"));
});

test("sample data is labelled on every data-driven card, real data is not", async () => {
  const config = await loadConfig(path.join(profile, "config.json"));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "cards-"));
  await renderTo(dir, sampleData(config), config);
  for (const id of ["stats", "languages", "streak", "metrics"]) assert.match(await fs.readFile(path.join(dir, "cards", `${id}-dark.svg`), "utf8"), /SAMPLE DATA/, id);
  const real = { ...sampleData(config), sample: false, projects: [] };
  await renderTo(dir, real, config);
  for (const id of ["stats", "languages", "streak", "metrics"]) assert.doesNotMatch(await fs.readFile(path.join(dir, "cards", `${id}-dark.svg`), "utf8"), /SAMPLE DATA/, id);
});

test("missing statistics render as n/a, never as invented numbers", async () => {
  const config = await loadConfig(path.join(profile, "config.json"));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "cards-"));
  await renderTo(dir, { ...sampleData(config), sample: false, followers: undefined, stars: null }, config);
  const svg = await fs.readFile(path.join(dir, "cards", "stats-dark.svg"), "utf8");
  assert.match(svg, /FOLLOWERS: unavailable/);
  assert.match(svg, /STARS RECEIVED: unavailable/);
  assert.doesNotMatch(svg, /undefined|NaN|null/);
});

test("a missing avatar falls back with a warning instead of crashing", async () => {
  const config = await loadConfig(path.join(profile, "config.json"));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "cards-"));
  const res = await renderAll({ config, data: sampleData(config), outDir: path.join(dir, "cards"), avatarFile: path.join(dir, "nope.jpg") });
  assert.equal(res.avatarSource, "fallback");
  assert.ok(res.warnings.some((w) => /avatar not found/.test(w)));
});

test("empty data (no languages, no projects, no days) still renders", async () => {
  const config = await loadConfig(path.join(profile, "config.json"));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "cards-"));
  const res = await renderTo(dir, { sample: false, repos: 0, contributions: 0, pullRequests: 0, issues: 0, stars: 0, followers: 0, days: [], languages: [], projects: [] }, config);
  assert.equal(res.written.length, generators.length);
});

test("README: every image is a plain <img> pointing to an existing dark card", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "cards-"));
  const config = await loadConfig(path.join(profile, "config.json"));
  await renderTo(dir, null, config);
  const readme = await fs.readFile(path.join(dir, "README.md"), "utf8");
  const refs = [...readme.matchAll(/<img src="(profile\/cards\/[^"]+)"/g)].map((m) => m[1]);
  assert.equal(refs.length, generators.length);
  assert.ok(refs.every((r) => r.endsWith("-dark.svg")), "only dark cards may be referenced");
  assert.equal((readme.match(/<img /g) ?? []).length, generators.length);
  for (const ref of refs) await fs.access(path.join(dir, ref.replace(/^profile\//, "")));
  for (const l of config.links) assert.ok(readme.includes(`href="${l.url}"`), l.url);
});

const HOW_TO_FIX = "README.md and profile/cards/ are GENERATED from the generator registry in profile/render.mjs. Never edit them by hand: run `npm run readme` (README only) or `npm run render` (README + cards), or `git restore README.md`.";

test("the repository's own README.md is dark-only and points to existing cards", async () => {
  const readme = await fs.readFile(path.join(root, "README.md"), "utf8");
  const refs = [...readme.matchAll(/<img src="(profile\/cards\/[^"]+)"/g)].map((m) => m[1]);
  const expected = generators.map((g) => `profile/cards/${cardFile(g.id)}`);
  assert.deepEqual(refs, expected, `README image references differ from the registered generators.\nextra in README: ${refs.filter((r) => !expected.includes(r))}\nmissing from README: ${expected.filter((r) => !refs.includes(r))}\n${HOW_TO_FIX}`);
  assert.equal(refs.length, generators.length, HOW_TO_FIX);
  assert.ok(!/<picture|<source|prefers-color-scheme|-light\.svg/.test(readme));
  for (const ref of refs) {
    assert.ok(ref.endsWith("-dark.svg"), ref);
    await fs.access(path.join(root, ref)).catch(() => assert.fail(`README references ${ref} but the file does not exist. ${HOW_TO_FIX}`));
  }
  const onDisk = (await fs.readdir(path.join(profile, "cards"))).filter((f) => f.endsWith(".svg")).sort();
  const wanted = expected.map((r) => path.basename(r)).sort();
  assert.deepEqual(onDisk, wanted, `profile/cards must contain exactly the registered dark cards.\nstale on disk: ${onDisk.filter((f) => !wanted.includes(f))}\nmissing on disk: ${wanted.filter((f) => !onDisk.includes(f))}\n${HOW_TO_FIX}`);
});

test("the committed README.md is exactly what the generator produces (no hand edits)", async () => {
  const config = await loadConfig(path.join(profile, "config.json"));
  const committed = await fs.readFile(path.join(root, "README.md"), "utf8");
  assert.equal(committed, buildReadme(config), HOW_TO_FIX);
});

test("README.md is pure ASCII, hence valid UTF-8: no BOM, no CRLF, no mojibake, one trailing newline", async () => {
  const bytes = await fs.readFile(path.join(root, "README.md"));
  assert.ok(bytes.every((b) => b < 0x80), "README.md must be ASCII-only (non-ASCII is written as &#NNN; references)");
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); // throws on invalid UTF-8
  assert.ok(!text.includes("\r"), "LF line endings only");
  assert.ok(!text.includes("\ufeff") && !text.includes("\ufffd"));
  assert.ok(!/\u00c2|\u00c3|\u00e2\u20ac/.test(text), "no mojibake");
  assert.ok(text.endsWith("\n") && !text.endsWith("\n\n"));
  assert.match(text, /&#183;/); // the link separator, as an entity
});

test("toAscii turns every non-ASCII character into a numeric reference and is idempotent", () => {
  assert.equal(toAscii("a \u00b7 b \u00d7 c \u2014 d \u{1F9EC}"), "a &#183; b &#215; c &#8212; d &#129516;");
  assert.equal(toAscii(toAscii("x \u00b7 y")), toAscii("x \u00b7 y"));
  const config = { name: "J\u00fcrgen", links: [{ label: "Mail", url: "mailto:a@b.c" }] };
  const readme = buildReadme(config);
  assert.ok([...readme].every((c) => c.charCodeAt(0) < 128));
  assert.match(readme, /J&#252;rgen/);
});

test("writeReadme writes only README.md, leaving existing cards untouched", async () => {
  const config = await loadConfig(path.join(profile, "config.json"));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "readme-"));
  await fs.mkdir(path.join(dir, "cards"));
  await fs.writeFile(path.join(dir, "cards", "keep-dark.svg"), "<svg/>");
  await writeReadme(config, path.join(dir, "README.md"));
  assert.equal(await fs.readFile(path.join(dir, "README.md"), "utf8"), buildReadme(config));
  assert.deepEqual(await fs.readdir(path.join(dir, "cards")), ["keep-dark.svg"]);
});

test("every SVG card is valid UTF-8 with no BOM, no CRLF and no mojibake", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "enc-"));
  const config = await loadConfig(path.join(profile, "config.json"));
  const { written } = await renderAll({ config, data: sampleData(config), outDir: dir, avatarFile: path.join(profile, config.avatar) });
  for (const name of [...written.map((n) => path.join(dir, n)), ...(await fs.readdir(path.join(profile, "cards"))).map((n) => path.join(profile, "cards", n))]) {
    const bytes = await fs.readFile(name);
    assert.ok(!(bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf), `${name}: BOM`);
    assert.ok(!(bytes[0] === 0xff && bytes[1] === 0xfe) && !(bytes[0] === 0xfe && bytes[1] === 0xff), `${name}: UTF-16`);
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    assert.ok(!text.includes("\r") && !text.includes("\ufffd"), name);
    assert.ok(!/\u00c2[\u00a0-\u00bf]|\u00e2\u20ac|\u00c3[\u0080-\u00bf]/.test(text), `${name}: mojibake`);
  }
});

test("README builder emits dark cards only", async () => {
  const config = await loadConfig(path.join(profile, "config.json"));
  assert.ok(buildReadme(config).includes('src="profile/cards/header-dark.svg"'));
  assert.ok(!buildReadme(config).includes("light"));
});

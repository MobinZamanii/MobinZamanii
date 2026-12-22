import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { renderAll, generators, buildReadme, cardFile } from "../profile/render.mjs";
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
  for (const id of ["stats", "languages", "streak", "projects"]) assert.match(await fs.readFile(path.join(dir, "cards", `${id}-dark.svg`), "utf8"), /SAMPLE DATA/, id);
  const real = { ...sampleData(config), sample: false, projects: [] };
  await renderTo(dir, real, config);
  for (const id of ["stats", "languages", "streak", "projects"]) assert.doesNotMatch(await fs.readFile(path.join(dir, "cards", `${id}-dark.svg`), "utf8"), /SAMPLE DATA/, id);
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

test("the repository's own README.md is dark-only and points to existing cards", async () => {
  const readme = await fs.readFile(path.join(root, "README.md"), "utf8");
  const refs = [...readme.matchAll(/<img src="(profile\/cards\/[^"]+)"/g)].map((m) => m[1]);
  assert.equal(refs.length, generators.length);
  assert.ok(!/<picture|<source|prefers-color-scheme|-light\.svg/.test(readme));
  for (const ref of refs) {
    assert.ok(ref.endsWith("-dark.svg"), ref);
    await fs.access(path.join(root, ref));
  }
  const onDisk = (await fs.readdir(path.join(profile, "cards"))).filter((f) => f.endsWith(".svg")).sort();
  assert.deepEqual(onDisk, refs.map((r) => path.basename(r)).sort(), "profile/cards must contain exactly the referenced dark cards");
});

test("README builder emits dark cards only", async () => {
  const config = await loadConfig(path.join(profile, "config.json"));
  assert.ok(buildReadme(config).includes('src="profile/cards/header-dark.svg"'));
  assert.ok(!buildReadme(config).includes("light"));
});

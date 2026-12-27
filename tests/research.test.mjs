import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as icons from "simple-icons";
import { renderAll, generators, buildReadme, cardFile } from "../profile/render.mjs";
import { loadConfig, validateConfig } from "../profile/utils/config.mjs";
import { sampleData, selectProjects, processGitHubData } from "../profile/utils/data.mjs";
import { researchMetrics, statusOf, skillUsage, pickResearchRepos, repoUrl } from "../profile/utils/research.mjs";
import { resolveGlyph, chipWidth } from "../profile/generators/stack.mjs";
import { fitCell } from "../profile/generators/metrics.mjs";
import { helixSquares } from "../profile/generators/signature.mjs";
import { squarePaths, squareGroup, rect, esc } from "../profile/utils/svg.mjs";
import { theme } from "../profile/utils/colors.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const profile = path.join(root, "profile");
const loadRaw = async () => JSON.parse(await fs.readFile(path.join(profile, "config.json"), "utf8"));
const clone = (o) => JSON.parse(JSON.stringify(o));

async function renderTo(data, config) {
  config ??= await loadConfig(path.join(profile, "config.json"));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "research-"));
  const res = await renderAll({ config, data: data ?? sampleData(config), outDir: dir, avatarFile: path.join(profile, config.avatar) });
  const read = (id) => fs.readFile(path.join(dir, cardFile(id)), "utf8");
  return { dir, read, res, config };
}

// ---- skills ---------------------------------------------------------------
const REQUIRED = {
  "Programming Languages": ["Python", "R", "JavaScript", "SQL"],
  "AI & Machine Learning": ["Machine Learning", "Deep Learning", "Artificial Intelligence", "Scikit-learn"],
  "Deep Learning Frameworks": ["PyTorch", "TensorFlow", "Keras"],
  "Bioinformatics & Genomics": ["Genomics", "Transcriptomics", "Gene Expression Analysis", "Differential Expression Analysis", "Biopython", "Bioconductor", "PyDESeq2"],
  "Medical AI & Imaging": ["Cancer AI", "Medical Image Analysis", "MRI Segmentation", "Histopathology Image Classification", "Explainable AI (XAI)", "Clinical Data Analysis"],
  "Data Science & Visualization": ["NumPy", "Pandas", "Matplotlib", "Data Visualization", "Statistical Analysis"],
  "Development Tools": ["Git", "GitHub", "Docker", "Linux", "VS Code"],
};

test("skills: exactly the requested skills, in the seven requested categories, nothing extra", async () => {
  const c = await loadRaw();
  assert.deepEqual(c.skills.map((s) => s.category), Object.keys(REQUIRED));
  for (const cat of c.skills) assert.deepEqual(cat.items.map((i) => i.label), REQUIRED[cat.category], cat.category);
});

test("skills: no proficiency levels or ratings are stored or drawn", async () => {
  const c = await loadRaw();
  for (const cat of c.skills) for (const it of cat.items) assert.deepEqual(Object.keys(it).filter((k) => !["label", "icon", "glyph"].includes(k)), [], it.label);
  const { read } = await renderTo();
  const svg = await read("stack");
  assert.doesNotMatch(svg, /expert|advanced|intermediate|beginner|proficien(?:t|cy)(?! levels)/i);
  assert.match(svg, /No proficiency levels are implied/);
});

test("icons: every configured icon exists in simple-icons; missing ones fall back with a warning", async () => {
  const c = await loadRaw();
  for (const cat of c.skills) for (const it of cat.items) {
    if (it.icon) assert.ok(icons[it.icon]?.path, `${it.label}: ${it.icon}`);
    const g = resolveGlyph(it);
    assert.ok(["logo", "monogram", "marker"].includes(g.kind));
  }
  const warnings = [];
  assert.deepEqual(resolveGlyph({ label: "Foo", icon: "siDoesNotExist" }, warnings), { kind: "monogram", letter: "F" });
  assert.match(warnings[0], /not found in simple-icons/);
  assert.deepEqual(resolveGlyph({ label: "Genomics" }), { kind: "marker" });
  assert.equal(resolveGlyph({ label: "SQL", glyph: "s" }).letter, "S");
});

test("stack card: every skill is drawn once, chips never overflow the card, tooltips exist", async () => {
  const { read, config } = await renderTo();
  const svg = await read("stack");
  const labels = config.skills.flatMap((c) => c.items.map((i) => i.label));
  assert.equal((svg.match(/class="chip"/g) ?? []).length, labels.length);
  for (const l of labels) assert.ok(svg.includes(`>${l.replace(/&/g, "&amp;")}</text>`), l);
  assert.equal((svg.match(/<title/g) ?? []).length, labels.length + 1); // one tooltip per chip + the card title
  assert.ok(chipWidth("Histopathology Image Classification", true) < 782);
});

test("used-in markers are derived from the featured projects, never hand-set", async () => {
  const c = await loadConfig(path.join(profile, "config.json"));
  const usage = skillUsage(c);
  assert.ok(usage.get("pytorch").includes("Glioma MRI Segmentation"));
  assert.ok(usage.get("scikit-learn").some((t) => t.startsWith("EGFR")));
  assert.equal(usage.has("docker"), false);
  const bad = clone(await loadRaw());
  bad.research.projects[0].skillTags.push("Quantum Telepathy");
  assert.throws(() => validateConfig(bad), /not in "skills"/);
});

// ---- research metrics honesty ----------------------------------------------
test("metrics: paper counts are N/A until the author confirms statuses; GitHub numbers pass through", async () => {
  const c = await loadConfig(path.join(profile, "config.json"));
  const m = Object.fromEntries(researchMetrics(c, { repos: 6, stars: 3, contributions: 100 }).map((x) => [x.id, x.value]));
  assert.deepEqual(m, { projects: 4, published: null, review: null, repos: 6, stars: 3, contributions: 100 });
});

test("metrics: GitHub numbers that are missing stay null, never guessed", async () => {
  const c = await loadConfig(path.join(profile, "config.json"));
  const m = Object.fromEntries(researchMetrics(c, { repos: undefined, stars: NaN, contributions: null }).map((x) => [x.id, x.value]));
  assert.equal(m.repos, null); assert.equal(m.stars, null); assert.equal(m.contributions, null);
});

test("metrics: after confirmation only evidenced papers are counted", async () => {
  const raw = await loadRaw();
  raw.research.statusConfirmed = true;
  raw.research.projects[0].publication = { status: "published", url: "https://doi.org/10.0000/example" };
  raw.research.projects[1].publication = { status: "under-review" };
  const c = validateConfig(raw);
  const m = Object.fromEntries(researchMetrics(c, { repos: 1, stars: 1, contributions: 1 }).map((x) => [x.id, x.value]));
  assert.equal(m.published, 1);
  assert.equal(m.review, 1);
  const noUrl = clone(raw); noUrl.research.projects[0].publication = { status: "published" };
  assert.throws(() => validateConfig(noUrl), /needs publication\.url/);
});

test("metrics card renders N/A (not 0) when unconfirmed, and carries the sample tag only for sample data", async () => {
  const sample = await renderTo();
  const svg = await sample.read("metrics");
  assert.match(svg, /Published papers: not available/);
  assert.match(svg, /Under review: not available/);
  assert.match(svg, /SAMPLE DATA/);
  assert.match(svg, /not confirmed/);
  const real = { ...sampleData(sample.config), sample: false };
  const svg2 = await (await renderTo(real, sample.config)).read("metrics");
  assert.doesNotMatch(svg2, /SAMPLE DATA/);
  assert.match(svg2, /Published papers: not available/);
});

test("fitCell shrinks big numbers instead of overflowing", () => {
  assert.equal(fitCell("3", 94), 4);
  assert.ok(fitCell("12,345", 94) < 4);
});

// ---- featured research ------------------------------------------------------
test("featured: the four public repos, statuses from config only, no pill when status is unknown", async () => {
  const c = await loadConfig(path.join(profile, "config.json"));
  assert.deepEqual(c.research.projects.map((p) => p.repo), ["CancerAI-Glioma-Segmentation", "egfr-luad-expression-ml", "wavelet-lung-nodule", "NIH-ChestNet"]);
  assert.deepEqual(c.research.projects.map(statusOf), ["unknown", "manuscript-draft", "unknown", "unknown"]);
  for (const p of c.research.projects) assert.equal(repoUrl(c, p), `https://github.com/MobinZamanii/${p.repo}`);
  const svg = await (await renderTo()).read("featured");
  assert.match(svg, /MANUSCRIPT DRAFT/);
  assert.doesNotMatch(svg, /STATUS NOT PROVIDED/, "unknown status makes no claim, so no pill is drawn");
  assert.equal((svg.match(/MANUSCRIPT DRAFT/g) ?? []).length, 1);
  for (const p of c.research.projects) assert.ok(svg.includes(p.repo), p.repo);
});

test("featured: a project without a repo says so instead of inventing a link", async () => {
  const raw = await loadRaw();
  raw.research.projects[3].repo = null;
  const c = validateConfig(raw);
  assert.equal(repoUrl(c, c.research.projects[3]), null);
  const svg = await (await renderTo(undefined, c)).read("featured");
  assert.match(svg, /Repository: not linked yet/);
});

test("featured: the live GitHub description replaces the config text; config is only the fallback", async () => {
  const c = await loadConfig(path.join(profile, "config.json"));
  const fallback = await (await renderTo()).read("featured");
  assert.match(fallback, /Deep learning framework for glioma MRI segmentation/); // config text, first letter capitalised
  const data = { ...sampleData(c), sample: false, researchRepos: { "CancerAI-Glioma-Segmentation": { stars: 1, language: "Python", description: "A brand new description from GitHub" } } };
  const live = await (await renderTo(data, c)).read("featured");
  assert.match(live, />A brand new description from GitHub</);
  assert.doesNotMatch(live, /Deep learning framework for glioma/);
});

test("no location is drawn anywhere (config, header, README)", async () => {
  const raw = await loadRaw();
  assert.equal(raw.location, undefined);
  const { read, dir } = await renderTo();
  assert.doesNotMatch(await read("header"), /Germany/);
  assert.doesNotMatch(buildReadme(await loadConfig(path.join(profile, "config.json"))), /Germany/);
  for (const f of await fs.readdir(dir)) assert.doesNotMatch(await fs.readFile(path.join(dir, f), "utf8"), /Germany/, f);
});

test("featured: live repo facts appear only when the API data contains the repo", async () => {
  const c = await loadConfig(path.join(profile, "config.json"));
  const none = await (await renderTo()).read("featured");
  assert.doesNotMatch(none, /\bstars?\b/);
  const repos = [{ name: "CancerAI-Glioma-Segmentation", stars: 7, language: "Python", pushedAt: "2026-12-01T00:00:00Z", description: "d", isFork: false, isArchived: false, url: "u", languages: [] }];
  assert.deepEqual(pickResearchRepos(c, repos), { "CancerAI-Glioma-Segmentation": { stars: 7, language: "Python", pushedAt: "2026-12-01T00:00:00Z", description: "d" } });
  const data = processGitHubData({ user: { login: "u", followers: 0, pullRequests: 0, issues: 0, repositoriesTotal: 1 }, repos, calendarDays: [{ date: "2026-12-01", contributionCount: 1 }], fetchedAt: "2026-12-02T00:00:00Z" }, c);
  const svg = await (await renderTo(data, c)).read("featured");
  assert.match(svg, />7 stars</);
  assert.equal((svg.match(/stars?</g) ?? []).length, 1, "only the repo present in the API data shows stats");
});

test("featured repositories are not repeated in 'More on GitHub'", () => {
  const mk = (name) => ({ name, url: "u/" + name, description: null, stars: 0, isFork: false, isArchived: false, topics: [], language: null });
  const out = selectProjects([mk("a"), mk("b"), mk("c")], { count: 3, pinned: ["a"], keywords: [] }, "u", ["a", "B"]);
  assert.deepEqual(out.map((p) => p.name), ["c"]);
});

test("research config validation reports clear errors", async () => {
  const raw = await loadRaw();
  const t = (mut, re) => { const c = clone(raw); mut(c); assert.throws(() => validateConfig(c), re); };
  t((c) => { c.research.statusConfirmed = "yes"; }, /statusConfirmed/);
  t((c) => { c.research.projects[0].publication.status = "accepted"; }, /publication\.status/);
  t((c) => { c.research.projects[0].repo = "https://github.com/x/y"; }, /repository name/);
  t((c) => { c.research.roadmap = ["one"]; }, /roadmap/);
  t((c) => { c.skills[0].items.push({ label: "python" }); }, /listed twice/);
  t((c) => { delete c.skills; }, /skills/);
  assert.doesNotThrow(() => validateConfig(clone(raw)));
});

test("expertise and roadmap cards list every configured item", async () => {
  const { read, config } = await renderTo();
  const e = await read("expertise"), r = await read("roadmap");
  for (const a of config.research.areas) assert.ok(e.includes(esc(a)), a);
  assert.equal(config.research.areas.length, 7);
  for (const s of config.research.roadmap) assert.ok(r.includes(esc(s)), s);
});

// ---- signature artwork -------------------------------------------------------
test("signature: deterministic, valid, all numbers finite, stays inside the card", async () => {
  const a = await (await renderTo()).read("signature"), b = await (await renderTo()).read("signature");
  assert.equal(a, b);
  assert.ok(!/NaN|undefined|Infinity/.test(a));
  assert.match(a, /<circle/); // cell
  assert.match(a, /AI × Biology/);
  const sq = helixSquares(theme);
  assert.ok(sq.length > 100 && sq.every((s) => Number.isFinite(s.x + s.y + s.s) && s.opacity > 0 && s.opacity <= 1));
  assert.ok(Math.min(...sq.map((s) => s.x)) >= 30 && Math.max(...sq.map((s) => s.x + s.s)) <= 470);
});

// ---- animation, performance, README ------------------------------------------
test("animation: subtle fades only, no scaling, reduced motion honoured, delays short", async () => {
  const { dir, res } = await renderTo();
  for (const name of res.written) {
    const svg = await fs.readFile(path.join(dir, name), "utf8");
    const style = svg.match(/<style>([\s\S]*?)<\/style>/)[1];
    assert.doesNotMatch(style, /scale\(/, name);
    assert.match(style, /@keyframes fade\{from\{opacity:0\}\}/);
    assert.match(style, /prefers-reduced-motion:reduce\)\{[^}]*\.ic/);
    assert.match(svg, /<g class="cf">/, `${name} fades in as one card`);
    for (const m of svg.matchAll(/animation-delay:([\d.]+)s/g)) assert.ok(Number(m[1]) <= 2, `${name} delay ${m[1]}s`);
  }
});

test("icons fade in with the .ic class (stack logos) and every chip keeps one 16px slot", async () => {
  const svg = await (await renderTo()).read("stack");
  assert.ok((svg.match(/class="ic"/g) ?? []).length >= 12);
  assert.match(svg, /@keyframes rise\{from\{opacity:0;transform:translateY\(4px\)\}\}/);
});

test("performance: SVG size budget", async () => {
  const { dir, res } = await renderTo();
  let total = 0;
  for (const name of res.written) {
    const size = (await fs.stat(path.join(dir, name))).size;
    total += size;
    assert.ok(size <= 100 * 1024, `${name} is ${(size / 1024).toFixed(0)} KB`);
  }
  assert.ok(total <= 450 * 1024, `total ${(total / 1024).toFixed(0)} KB`);
});

test("squarePaths: grouped by colour, far smaller than one <rect> per square, rounded via stroke", () => {
  const squares = Array.from({ length: 200 }, (_, i) => ({ x: (i % 20) * 6, y: Math.floor(i / 20) * 6, s: 4.7, fill: i % 3 ? "#36CFC4" : "#16263A" }));
  const compact = squareGroup(squares, { cls: "r", delay: 0.1 });
  const rects = squares.map((q) => rect(q.x, q.y, q.s, q.s, q.fill, { rx: 1 })).join("");
  assert.ok(compact.length < rects.length / 2, `${compact.length} vs ${rects.length}`);
  assert.equal((squarePaths(squares).match(/<path /g) ?? []).length, 2);
  assert.match(compact, /stroke-linejoin="round"/);
  assert.equal(squareGroup([]), "");
});

test("README: fixed order, one plain <img> per card, links row before the footer, dark only", async () => {
  const c = await loadConfig(path.join(profile, "config.json"));
  const readme = buildReadme(c);
  const refs = [...readme.matchAll(/<img src="profile\/cards\/([a-z]+)-dark\.svg"/g)].map((m) => m[1]);
  assert.deepEqual(refs, ["header", "signature", "about", "expertise", "featured", "metrics", "stack", "stats", "languages", "streak", "roadmap", "links", "footer"]);
  assert.ok(readme.indexOf("<p align=\"center\">") > readme.indexOf("links-dark") && readme.indexOf("<p align=\"center\">") < readme.indexOf("footer-dark"));
  assert.ok(!/<picture|<source|<table|-light\.svg/.test(readme));
  assert.deepEqual(generators.map((g) => g.id), refs);
});

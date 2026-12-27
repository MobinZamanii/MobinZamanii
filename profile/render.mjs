// Rendering pipeline: config + data -> dark-mode SVG cards + README.md (dark mode only, by design).
// Usage: node profile/render.mjs [--require-data] [--readme-only]
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadConfig } from "./utils/config.mjs";
import { theme } from "./utils/colors.mjs";
import { card, validateSvg } from "./utils/svg.mjs";
import { sampleData } from "./utils/data.mjs";
import { loadAvatarGrid } from "./utils/pixel-grid.mjs";
import * as header from "./generators/header.mjs";
import * as signature from "./generators/signature.mjs";
import * as expertise from "./generators/expertise.mjs";
import * as featured from "./generators/featured.mjs";
import * as metrics from "./generators/metrics.mjs";
import * as roadmap from "./generators/roadmap.mjs";
import * as about from "./generators/about.mjs";
import * as stack from "./generators/stack.mjs";
import * as stats from "./generators/stats.mjs";
import * as languages from "./generators/languages.mjs";
import * as streak from "./generators/streak.mjs";
import * as links from "./generators/links.mjs";
import * as footer from "./generators/footer.mjs";

// README order = card order.
const links_ = links;
export const generators = [header, signature, about, expertise, featured, metrics, stack, stats, languages, streak, roadmap, links, footer];
const here = path.dirname(fileURLToPath(import.meta.url));

/** File name of a card. The profile is dark-mode only, so there is exactly one variant per card. */
export const cardFile = (id) => `${id}-dark.svg`;

/** Real data from profile/data/github.json when present, otherwise clearly-labelled sample data. */
export async function loadData(config, dataFile = path.join(here, "data/github.json")) {
  try {
    const d = JSON.parse(await fs.readFile(dataFile, "utf8"));
    for (const k of ["days", "languages", "projects"]) if (!Array.isArray(d[k])) throw new Error(`"${k}" is missing`);
    return d;
  } catch (e) {
    if (e.code !== "ENOENT") console.warn(`! ${dataFile} is unusable (${e.message}); falling back to SAMPLE data`);
    return sampleData(config);
  }
}

const img = (id, alt) => `<img src="profile/cards/${cardFile(id)}" alt="${alt}" width="100%">`;

/**
 * README.md is generated as pure ASCII: every non-ASCII character becomes a numeric character
 * reference (GitHub renders &#183; as the middle dot). The file therefore cannot be corrupted by an
 * editor or shell that re-saves it as UTF-16 / ANSI, and it is valid UTF-8 by construction.
 */
export const toAscii = (s) => s.replace(/[^\x00-\x7f]/gu, (c) => `&#${c.codePointAt(0)};`);

export function buildReadme(config) {
  const parts = generators.map((g) => img(g.id, g.id === "header" ? `${config.name} \u2014 ${g.alt}` : g.alt));
  const links = `<p align="center">${config.links.map((l) => `<a href="${l.url}">${l.label}</a>`).join(" · ")}</p>`;
  parts.splice(generators.indexOf(links_) + 1, 0, links);
  return toAscii(parts.join("\n\n") + "\n");
}

/** Writes README.md only (never touches the cards). */
export async function writeReadme(config, file) {
  await fs.writeFile(file, buildReadme(config), "utf8");
}

export async function renderAll({ config, data, outDir, readmePath, avatarFile, warnings = [] }) {
  await fs.mkdir(outDir, { recursive: true });
  const avatar = await loadAvatarGrid(avatarFile, config.avatarCrop, warnings);
  const written = [];
  for (const g of generators) {
    const c = g.build({ config, data, theme, avatar, warnings });
    const svg = card({ ...c, theme });
    const name = cardFile(g.id);
    const problems = validateSvg(svg);
    if (problems.length) throw new Error(`${name} is invalid: ${problems.join("; ")}`);
    await fs.writeFile(path.join(outDir, name), svg, "utf8");
    written.push(name);
  }
  // Remove stale cards (e.g. old *-light.svg files) so only the current dark set is ever committed.
  const removed = [];
  for (const f of await fs.readdir(outDir)) {
    if (f.endsWith(".svg") && !written.includes(f)) {
      await fs.rm(path.join(outDir, f));
      removed.push(f);
    }
  }
  if (readmePath) await fs.writeFile(readmePath, buildReadme(config), "utf8");
  return { written, removed, warnings, avatarSource: avatar.source };
}

async function main() {
  const root = path.resolve(here, "..");
  const config = await loadConfig(path.join(here, "config.json"));
  if (process.argv.includes("--readme-only")) {
    await writeReadme(config, path.join(root, "README.md"));
    return console.log(`Wrote README.md (${generators.length} cards). Cards were not touched.`);
  }
  const data = await loadData(config);
  if (data.sample && process.argv.includes("--require-data")) {
    throw new Error("No real GitHub data (profile/data/github.json missing) and --require-data was set; refusing to publish sample cards.");
  }
  if (data.sample) console.warn("! Rendering SAMPLE data. Run `npm run fetch` with GITHUB_TOKEN for real numbers.");
  const { written, removed, warnings } = await renderAll({
    config, data,
    outDir: path.join(here, "cards"),
    readmePath: path.join(root, "README.md"),
    avatarFile: path.join(here, config.avatar ?? "avatar.jpg"),
  });
  warnings.forEach((w) => console.warn(`! ${w}`));
  if (removed.length) console.log(`Removed stale cards: ${removed.join(", ")}`);
  console.log(`Rendered ${written.length} dark-mode SVG cards + README.md (${data.sample ? "sample" : "real"} data).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(`render failed: ${e.message}`); process.exit(1); });
}

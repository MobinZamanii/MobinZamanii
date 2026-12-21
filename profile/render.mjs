// Rendering pipeline: config + data -> dark-mode SVG cards + README.md (dark mode only, by design).
// Usage: node profile/render.mjs [--require-data]
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadConfig } from "./utils/config.mjs";
import { theme } from "./utils/colors.mjs";
import { card, validateSvg } from "./utils/svg.mjs";
import { sampleData } from "./utils/data.mjs";
import { loadAvatarGrid } from "./utils/pixel-grid.mjs";
import * as header from "./generators/header.mjs";
import * as about from "./generators/about.mjs";
import * as stack from "./generators/stack.mjs";
import * as stats from "./generators/stats.mjs";
import * as languages from "./generators/languages.mjs";
import * as streak from "./generators/streak.mjs";
import * as projects from "./generators/projects.mjs";
import * as links from "./generators/links.mjs";
import * as footer from "./generators/footer.mjs";

export const generators = [header, about, stack, stats, languages, streak, projects, links, footer];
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

export function buildReadme(config) {
  const half = (id, alt) => `    <td width="50%">\n      ${img(id, alt)}\n    </td>`;
  return (
    [
      img("header", `${config.name} — pixel-art profile header`),
      img("about", "About me, shown as a git log"),
      img("stack", "Technology stack"),
      `<table>\n  <tr>\n${half("stats", "GitHub statistics")}\n${half("languages", "Programming languages")}\n  </tr>\n</table>`,
      img("streak", "Contribution calendar and streaks"),
      img("projects", "Selected projects"),
      img("links", "Contact and links"),
      `<p align="center">${config.links.map((l) => `<a href="${l.url}">${l.label}</a>`).join(" · ")}</p>`,
      img("footer", "Git push footer"),
    ].join("\n\n") + "\n"
  );
}

export async function renderAll({ config, data, outDir, readmePath, avatarFile, warnings = [] }) {
  await fs.mkdir(outDir, { recursive: true });
  const avatar = await loadAvatarGrid(avatarFile, config.avatarCrop, warnings);
  const written = [];
  for (const g of generators) {
    const c = g.build({ config, data, theme, avatar });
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

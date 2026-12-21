// Local preview: renders the cards (sample data if no real data) and writes preview.html.
// The profile is dark-mode only; the README layout is shown on GitHub's light AND dark page
// backgrounds, because the cards stay dark whatever theme the viewer uses.
// Usage: npm run preview
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../profile/utils/config.mjs";
import { renderAll, loadData, generators, cardFile } from "../profile/render.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const profile = path.join(root, "profile");
const config = await loadConfig(path.join(profile, "config.json"));
const data = await loadData(config);
const { warnings } = await renderAll({
  config, data,
  outDir: path.join(profile, "cards"),
  readmePath: path.join(root, "README.md"),
  avatarFile: path.join(profile, config.avatar ?? "avatar.jpg"),
});
warnings.forEach((w) => console.warn(`! ${w}`));

const readme = await fs.readFile(path.join(root, "README.md"), "utf8");
const gallery = generators
  .map((g) => `<section><h3>${g.id}</h3><div class="card"><img src="profile/cards/${cardFile(g.id)}" alt="${g.id}"></div></section>`)
  .join("\n");

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Profile preview</title>
<style>
body{margin:0;font:14px system-ui,sans-serif;background:#0d1117;color:#e6edf3}
header{padding:16px 24px;background:#101C2C;color:#78E0D0;position:sticky;top:0;z-index:2}
header small{color:#9DB6C4;margin-left:12px}
main{max-width:1320px;margin:0 auto;padding:24px}
h2{margin:32px 0 12px} h3{margin:16px 0 6px;font-family:monospace}
.card{padding:12px;border-radius:6px;background:#0d1117}
img{max-width:100%;height:auto;display:block}
.readme{max-width:880px;margin:0 auto;padding:24px;border-radius:6px}
.readme.light{background:#fff;color:#1f2328}.readme.dark{background:#0d1117;color:#e6edf3}
.readme table{width:100%;border-collapse:collapse}.readme td{vertical-align:top;padding:4px}.readme p{margin:12px 0}.readme a{color:#35B8B0}
.readme>*{margin-bottom:16px}
</style></head><body>
<header><b>Profile preview (dark mode only)</b><small>${data.sample ? "SAMPLE DATA — run `npm run fetch` with a token for real numbers" : "real GitHub data · " + (data.fetchedAt ?? "")}</small></header>
<main>
<h2>All cards</h2>
${gallery}
<h2>README layout on GitHub's light page background</h2><div class="readme light">${readme}</div>
<h2>README layout on GitHub's dark page background</h2><div class="readme dark">${readme}</div>
</main></body></html>`;
await fs.writeFile(path.join(root, "preview.html"), html);
console.log("Wrote preview.html — open it in a browser (local only, do not publish).");

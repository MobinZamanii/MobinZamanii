// Research-section logic. Pure functions, no network or filesystem (unit-tested).
// Honesty rules:
//  - GitHub numbers come only from the API data passed in; missing -> null (rendered "N/A").
//  - Paper counts come only from config.research.projects[].publication and are shown ONLY when
//    config.research.statusConfirmed is true (the author attests the statuses are complete).
//  - "published" counts only with a paper URL; a status without evidence is never counted.

export const STATUS = {
  published: { label: "PUBLISHED", tone: "accent" },
  preprint: { label: "PREPRINT", tone: "accent2" },
  "under-review": { label: "UNDER REVIEW", tone: "accent2" },
  "manuscript-draft": { label: "MANUSCRIPT DRAFT", tone: "secondary" },
  unknown: { label: "STATUS NOT PROVIDED", tone: "muted" },
};
export const STATUS_KEYS = ["published", "preprint", "under-review", "manuscript-draft"];

export const statusOf = (project) => (STATUS_KEYS.includes(project?.publication?.status) ? project.publication.status : "unknown");

export const repoUrl = (config, project) => (project.repo ? `https://github.com/${config.username}/${project.repo}` : null);

const norm = (s) => String(s).trim().toLowerCase();

/** label -> titles of featured projects whose skillTags include it (only labels that exist in config.skills). */
export function skillUsage(config) {
  const known = new Set(config.skills.flatMap((c) => c.items.map((i) => norm(i.label))));
  const usage = new Map();
  for (const p of config.research.projects)
    for (const tag of p.skillTags ?? []) {
      if (!known.has(norm(tag))) continue;
      if (!usage.has(norm(tag))) usage.set(norm(tag), []);
      usage.get(norm(tag)).push(p.title);
    }
  return usage;
}

export const countStatus = (config, key) =>
  config.research.projects.filter((p) => statusOf(p) === key && (key !== "published" || Boolean(p.publication?.url))).length;

/** The six research metrics. value === null means "not available" and is rendered as N/A. */
export function researchMetrics(config, data) {
  const confirmed = config.research.statusConfirmed === true;
  const num = (v) => (Number.isFinite(v) ? v : null);
  return [
    { id: "projects", label: ["Research", "projects"], value: config.research.projects.length, source: "config" },
    { id: "published", label: ["Published", "papers"], value: confirmed ? countStatus(config, "published") : null, source: "config", note: confirmed ? "" : "not confirmed" },
    { id: "review", label: ["Under", "review"], value: confirmed ? countStatus(config, "under-review") : null, source: "config", note: confirmed ? "" : "not confirmed" },
    { id: "repos", label: ["GitHub", "repositories"], value: num(data.repos), source: "GitHub API" },
    { id: "stars", label: ["GitHub", "stars"], value: num(data.stars), source: "GitHub API" },
    { id: "contributions", label: ["Contributions", "12 months"], value: num(data.contributions), source: "GitHub API" },
  ];
}

/** Public repo facts for the featured projects, taken only from fetched repository data. */
export function pickResearchRepos(config, repos) {
  const byName = new Map(repos.map((r) => [r.name.toLowerCase(), r]));
  const out = {};
  for (const p of config.research?.projects ?? []) {
    if (!p.repo) continue;
    const r = byName.get(p.repo.toLowerCase());
    if (r) out[p.repo] = { stars: r.stars, language: r.language, pushedAt: r.pushedAt, description: r.description };
  }
  return out;
}

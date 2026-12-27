// Fetches REAL public data from the GitHub GraphQL API -> profile/data/github.json.
// Usage: node profile/fetch.mjs [--force] [--require-token]
// Token: PROFILE_TOKEN (optional PAT, read:user) or GITHUB_TOKEN. Never hard-coded, never logged.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadConfig } from "./utils/config.mjs";
import { processGitHubData } from "./utils/data.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const API = "https://api.github.com/graphql";
const CACHE_MINUTES = 30;

export async function gql(query, variables, token, fetchImpl = fetch) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetchImpl(API, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-cards" },
      body: JSON.stringify({ query, variables }),
    });
    const remaining = Number(res.headers?.get?.("x-ratelimit-remaining") ?? NaN);
    if (remaining < 25) console.warn(`! GitHub API rate limit nearly exhausted (${remaining} left)`);
    if ([502, 503, 504].includes(res.status) && attempt < 2) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
    if (res.status === 401) throw new Error("GitHub rejected the token (401). Check GITHUB_TOKEN / PROFILE_TOKEN.");
    if (res.status === 403 || res.status === 429) throw new Error(`GitHub API rate-limited or forbidden (${res.status}).`);
    if (!res.ok) throw new Error(`GitHub API error: ${res.status} ${res.statusText}`);
    const json = await res.json();
    if (json.errors?.length) throw new Error(`GitHub GraphQL: ${json.errors.map((e) => e.message).join("; ")}`);
    return json.data;
  }
  throw new Error("GitHub API unavailable after retries");
}

const PROFILE_QUERY = `
query($login:String!, $after:String) {
  user(login:$login) {
    login
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection { contributionYears }
    repositories(ownerAffiliations:OWNER, privacy:PUBLIC, first:100, after:$after, orderBy:{field:PUSHED_AT, direction:DESC}) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        name description url stargazerCount isFork isArchived pushedAt
        primaryLanguage { name }
        repositoryTopics(first:10) { nodes { topic { name } } }
        languages(first:15, orderBy:{field:SIZE, direction:DESC}) { edges { size node { name } } }
      }
    }
  }
}`;

const YEAR_QUERY = `
query($login:String!, $from:DateTime!, $to:DateTime!) {
  user(login:$login) {
    contributionsCollection(from:$from, to:$to) {
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    }
  }
}`;

export async function fetchRaw(login, token, { cacheDir, fetchImpl = fetch, now = new Date() } = {}) {
  let after = null, user = null;
  const repos = [];
  do {
    const d = await gql(PROFILE_QUERY, { login, after }, token, fetchImpl);
    if (!d.user) throw new Error(`GitHub user not found: ${login}`);
    user ??= d.user;
    for (const r of d.user.repositories.nodes)
      repos.push({
        name: r.name, description: r.description, url: r.url, stars: r.stargazerCount,
        isFork: r.isFork, isArchived: r.isArchived, pushedAt: r.pushedAt,
        language: r.primaryLanguage?.name ?? null,
        topics: r.repositoryTopics.nodes.map((n) => n.topic.name),
        languages: r.languages.edges.map((e) => ({ name: e.node.name, size: e.size })),
      });
    const p = d.user.repositories.pageInfo;
    after = p.hasNextPage ? p.endCursor : null;
  } while (after);

  const years = [...user.contributionsCollection.contributionYears].sort();
  const thisYear = now.getUTCFullYear();
  const calendarDays = [];
  for (const y of years) {
    const cacheFile = cacheDir ? path.join(cacheDir, `year-${y}.json`) : null;
    let days = null;
    if (cacheFile && y < thisYear) days = await fs.readFile(cacheFile, "utf8").then(JSON.parse, () => null); // completed years never change
    if (!days) {
      const to = y === thisYear ? now.toISOString() : `${y}-12-31T23:59:59Z`;
      const d = await gql(YEAR_QUERY, { login, from: `${y}-01-01T00:00:00Z`, to }, token, fetchImpl);
      days = d.user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
      if (cacheFile && y < thisYear) { await fs.mkdir(cacheDir, { recursive: true }); await fs.writeFile(cacheFile, JSON.stringify(days)); }
    }
    calendarDays.push(...days);
  }
  return {
    user: {
      login: user.login,
      followers: user.followers.totalCount,
      pullRequests: user.pullRequests.totalCount,
      issues: user.issues.totalCount,
      repositoriesTotal: user.repositories.totalCount,
    },
    repos,
    calendarDays,
  };
}

async function main() {
  const token = process.env.PROFILE_TOKEN || process.env.GITHUB_TOKEN;
  const config = await loadConfig(path.join(here, "config.json"));
  if (!token) {
    if (process.argv.includes("--require-token")) throw new Error("No GITHUB_TOKEN / PROFILE_TOKEN available.");
    console.log("No token set — skipping fetch. `npm run render` will use clearly-labelled SAMPLE data.");
    return;
  }
  const out = path.join(here, "data/github.json");
  if (!process.argv.includes("--force")) {
    const st = await fs.stat(out).catch(() => null);
    if (st && Date.now() - st.mtimeMs < CACHE_MINUTES * 60000) return console.log(`Using cached data (< ${CACHE_MINUTES} min old). Use --force to refetch.`);
  }
  const raw = await fetchRaw(config.username, token, { cacheDir: path.join(here, "data/cache") });
  const data = processGitHubData({ ...raw, fetchedAt: new Date().toISOString() }, config);
  const found = new Set(data.projects.map((p) => p.name.toLowerCase()));
  for (const name of config.projects.pinned)
    if (!found.has(name.toLowerCase())) console.warn(`! pinned project "${name}" is not a public, non-archived repository of ${config.username}; it was skipped and the slot auto-filled.`);
  for (const p of config.research.projects)
    if (p.repo && !data.researchRepos?.[p.repo]) console.warn(`! featured research repo "${p.repo}" is not a public repository of ${config.username}; its card shows no live stats.`);
  await fs.mkdir(path.dirname(out), { recursive: true });
  await fs.writeFile(out, JSON.stringify(data, null, 2) + "\n");
  console.log(`Fetched ${data.repos} public repos and ${data.days.length} calendar days for ${data.username}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(`fetch failed: ${e.message}`); process.exit(1); });
}

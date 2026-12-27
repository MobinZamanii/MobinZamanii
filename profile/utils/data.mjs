// Pure data processing: no network, no filesystem. Everything here is unit-tested.
import { pickResearchRepos } from "./research.mjs";

/** Repos already shown in the Featured Research section are not repeated in "More on GitHub". */
export const featuredRepoNames = (config) => (config.research?.projects ?? []).map((p) => p.repo).filter(Boolean);

const DAY = 86400000;
export const dayNumber = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
export const isoFromDay = (n) => new Date(n * DAY).toISOString().slice(0, 10);

/** Sort ascending and drop duplicate dates (later entry wins). */
export function normalizeDays(days) {
  const map = new Map();
  for (const d of days) map.set(d.date, { date: d.date, contributionCount: Number(d.contributionCount) || 0 });
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Streaks over the calendar dates GitHub reports (the last date is treated as "today").
 * - current: consecutive days with contributions ending today; if today has none yet,
 *   the streak is still alive and counts back from yesterday.
 * - longest: longest run of consecutive days anywhere in `days`.
 * A missing calendar date breaks a streak (we never assume data we do not have).
 */
export function computeStreaks(input) {
  const days = normalizeDays(input);
  let longest = 0, run = 0, runStart = null, longestRange = null, prev = null;
  for (const d of days) {
    const n = dayNumber(d.date);
    const consecutive = prev !== null && n === prev + 1;
    if (d.contributionCount > 0) {
      if (run > 0 && consecutive) run++;
      else { run = 1; runStart = d.date; }
      if (run > longest) { longest = run; longestRange = { start: runStart, end: d.date }; }
    } else run = 0;
    prev = n;
  }
  let current = 0;
  let i = days.length - 1;
  if (i >= 0 && days[i].contributionCount === 0) i--;
  for (; i >= 0 && days[i].contributionCount > 0; i--) {
    if (current > 0 && dayNumber(days[i + 1].date) !== dayNumber(days[i].date) + 1) break;
    current++;
  }
  return { current, longest, longestRange };
}

/** Allocate `total` integer units proportionally to `values` (sums exactly to total). */
export function largestRemainder(values, total = 100) {
  const sum = values.reduce((a, b) => a + b, 0);
  if (sum <= 0) return values.map(() => 0);
  const exact = values.map((v) => (v / sum) * total);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  exact
    .map((e, i) => [e - Math.floor(e), i])
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .forEach(([, i]) => { if (left-- > 0) out[i]++; });
  return out;
}

/** languages: [{name,size}] -> top N + "Other", integer percents summing to exactly 100. */
export function normalizeLanguages(languages, top = 5) {
  const sorted = [...languages].filter((l) => l.size > 0).sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
  if (!sorted.length) return [];
  const head = sorted.slice(0, top);
  const rest = sorted.slice(top).reduce((a, l) => a + l.size, 0);
  const list = rest > 0 ? [...head, { name: "Other", size: rest }] : head;
  const pct = largestRemainder(list.map((l) => l.size), 100);
  return list.map((l, i) => ({ name: l.name, size: l.size, percent: pct[i] })).filter((l) => l.percent > 0);
}

/** 0 = no contributions, 1-4 = quartiles of the busiest day (like GitHub). */
export function contributionLevel(count, max) {
  if (!count || count <= 0 || !max) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
}

/** Sum of the 365 calendar days ending on the last reported date. */
export function lastYearTotal(input) {
  const days = normalizeDays(input);
  if (!days.length) return 0;
  const cutoff = dayNumber(days.at(-1).date) - 364;
  return days.reduce((a, d) => (dayNumber(d.date) >= cutoff ? a + d.contributionCount : a), 0);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Last `weeks` weeks as a Sunday-first calendar grid (columns = weeks, rows = weekdays). */
export function calendarGrid(input, weeks = 53) {
  const days = normalizeDays(input);
  if (!days.length) return { cells: [], weeks, months: [], max: 0 };
  const last = dayNumber(days.at(-1).date);
  const lastSunday = last - new Date(last * DAY).getUTCDay();
  const start = lastSunday - (weeks - 1) * 7;
  const byDay = new Map(days.map((d) => [dayNumber(d.date), d.contributionCount]));
  const cells = [];
  const months = [];
  let max = 0;
  for (let col = 0; col < weeks; col++) {
    for (let row = 0; row < 7; row++) {
      const n = start + col * 7 + row;
      if (n > last) continue;
      const count = byDay.has(n) ? byDay.get(n) : null;
      if (count > max) max = count;
      cells.push({ col, row, date: isoFromDay(n), count });
    }
    const first = new Date((start + col * 7) * DAY);
    if (col === 0 || first.getUTCDate() <= 7) {
      const label = MONTHS[first.getUTCMonth()];
      if (!months.length || months.at(-1).label !== label) months.push({ col, label });
    }
  }
  return { cells, weeks, months, max };
}

/** Auto-select projects: pinned first, then best keyword/star/recency score. */
export function selectProjects(repos, cfg, username = "", exclude = []) {
  const skip = new Set(exclude.map((n) => String(n).toLowerCase()));
  const eligible = repos.filter((r) => !r.isArchived && r.name.toLowerCase() !== username.toLowerCase() && !skip.has(r.name.toLowerCase()));
  const byName = new Map(eligible.map((r) => [r.name.toLowerCase(), r]));
  const picked = [];
  for (const name of cfg.pinned) {
    const r = byName.get(String(name).toLowerCase());
    if (r && !picked.includes(r)) picked.push(r);
  }
  const kws = cfg.keywords.map((k) => k.toLowerCase());
  const score = (r) => {
    const hay = `${r.name} ${r.description ?? ""} ${(r.topics ?? []).join(" ")}`.toLowerCase();
    return kws.filter((k) => hay.includes(k)).length * 3 + Math.log2(r.stars + 1) + (r.pushedAt ? Date.parse(r.pushedAt) / 1e13 : 0);
  };
  const rest = eligible.filter((r) => !r.isFork && !picked.includes(r)).sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
  return [...picked, ...rest].slice(0, cfg.count).map((r) => ({
    name: r.name,
    url: r.url,
    description: r.description || null,
    language: r.language || null,
    stars: r.stars,
    source: "github",
  }));
}

/** Turn raw GraphQL results into the object the generators consume. */
export function processGitHubData({ user, repos, calendarDays, fetchedAt }, config) {
  const own = repos.filter((r) => !r.isFork);
  const sizes = new Map();
  for (const r of own) for (const l of r.languages) sizes.set(l.name, (sizes.get(l.name) ?? 0) + l.size);
  // Defensive: never trust dates after "tomorrow" (UTC+14 slack). A padded future week of zeros
  // would otherwise be read as an ended streak.
  const latest = Number.isNaN(Date.parse(fetchedAt)) ? Infinity : dayNumber(String(fetchedAt).slice(0, 10)) + 1;
  const days = normalizeDays(calendarDays).filter((d) => dayNumber(d.date) <= latest);
  const streaks = computeStreaks(days);
  return {
    sample: false,
    fetchedAt,
    username: user.login,
    repos: user.repositoriesTotal,
    contributions: lastYearTotal(days),
    pullRequests: user.pullRequests,
    issues: user.issues,
    stars: own.reduce((a, r) => a + r.stars, 0),
    followers: user.followers,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    days,
    languages: [...sizes].map(([name, size]) => ({ name, size })),
    projects: selectProjects(repos, config.projects, config.username, featuredRepoNames(config)),
    researchRepos: pickResearchRepos(config, repos),
  };
}

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Demonstration data. Fixed anchor date + seeded PRNG => identical output on every run. */
export function sampleData(config) {
  const rnd = mulberry32(2014);
  const anchor = dayNumber("2026-12-19");
  const days = Array.from({ length: 371 }, (_, i) => {
    const n = anchor - 370 + i;
    const dow = new Date(n * DAY).getUTCDay();
    const base = dow === 0 || dow === 6 ? 0.35 : 0.7;
    const v = rnd() < base ? Math.floor(rnd() * rnd() * 9) + 1 : 0;
    return { date: isoFromDay(n), contributionCount: i >= 366 ? Math.max(1, v) : v };
  });
  const streaks = computeStreaks(days);
  const fallback = config.projects.fallback ?? {};
  return {
    sample: true,
    username: config.username,
    repos: 18,
    contributions: lastYearTotal(days),
    pullRequests: 12,
    issues: 7,
    stars: 34,
    followers: 21,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    days,
    languages: [
      { name: "Python", size: 7200 },
      { name: "Jupyter Notebook", size: 1800 },
      { name: "JavaScript", size: 700 },
      { name: "R", size: 200 },
      { name: "Shell", size: 100 },
    ],
    researchRepos: {},
    projects: config.projects.pinned.slice(0, config.projects.count).map((name) => ({
      name,
      url: `https://github.com/${config.username}/${name}`,
      description: fallback[name]?.description ?? null,
      language: fallback[name]?.language ?? null,
      stars: null,
      source: "config",
    })),
  };
}

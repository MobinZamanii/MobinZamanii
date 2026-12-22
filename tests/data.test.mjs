import test from "node:test";
import assert from "node:assert/strict";
import { computeStreaks, largestRemainder, normalizeLanguages, contributionLevel, calendarGrid, selectProjects, sampleData, lastYearTotal, processGitHubData } from "../profile/utils/data.mjs";
import { towerSquares, CAP } from "../profile/generators/stats.mjs";
import { validateConfig } from "../profile/utils/config.mjs";
import fs from "node:fs/promises";

const d = (date, n) => ({ date, contributionCount: n });

test("streaks: current streak counts back from yesterday when today is empty", () => {
  const s = computeStreaks([d("2026-01-01", 1), d("2026-01-02", 2), d("2026-01-03", 3), d("2026-01-04", 0)]);
  assert.equal(s.current, 3);
  assert.equal(s.longest, 3);
});

test("streaks: an old streak is NOT reported as current", () => {
  const s = computeStreaks([d("2026-01-01", 5), d("2026-01-02", 5), d("2026-01-03", 0), d("2026-01-04", 0)]);
  assert.equal(s.current, 0);
  assert.equal(s.longest, 2);
});

test("streaks: longest run, range, and gap in the dates breaks a streak", () => {
  const s = computeStreaks([d("2026-01-01", 1), d("2026-01-02", 1), d("2026-01-04", 1), d("2026-01-05", 1), d("2026-01-06", 1)]);
  assert.equal(s.longest, 3);
  assert.deepEqual(s.longestRange, { start: "2026-01-04", end: "2026-01-06" });
  assert.equal(s.current, 3);
});

test("streaks: handles empty input and unsorted/duplicate days", () => {
  assert.deepEqual(computeStreaks([]), { current: 0, longest: 0, longestRange: null });
  assert.equal(computeStreaks([d("2026-01-02", 1), d("2026-01-01", 1), d("2026-01-01", 1)]).longest, 2);
});

test("streaks: month and year boundaries are consecutive", () => {
  assert.equal(computeStreaks([d("2025-12-31", 1), d("2026-01-01", 1), d("2026-02-28", 0)]).longest, 2);
  assert.equal(computeStreaks([d("2024-02-28", 1), d("2024-02-29", 1), d("2024-03-01", 1)]).longest, 3);
});

test("largestRemainder sums exactly to the total", () => {
  for (const vals of [[1, 1, 1], [7200, 1800, 700, 200, 100], [1], [3, 3, 3, 3, 3, 3, 3]]) {
    assert.equal(largestRemainder(vals, 100).reduce((a, b) => a + b, 0), 100);
  }
  assert.deepEqual(largestRemainder([0, 0], 100), [0, 0]);
});

test("normalizeLanguages: top 5 + Other, percents sum to 100", () => {
  const langs = "ABCDEFGH".split("").map((n, i) => ({ name: n, size: (i + 1) * 100 }));
  const out = normalizeLanguages(langs, 5);
  assert.equal(out.length, 6);
  assert.equal(out.at(-1).name, "Other");
  assert.equal(out.reduce((a, l) => a + l.percent, 0), 100);
  assert.deepEqual(normalizeLanguages([], 5), []);
});

test("contributionLevel is 0 for empty and 1-4 otherwise", () => {
  assert.equal(contributionLevel(0, 10), 0);
  assert.equal(contributionLevel(1, 10), 1);
  assert.equal(contributionLevel(10, 10), 4);
});

test("calendarGrid is Sunday-first with 7 rows and marks missing days as null", () => {
  const days = [d("2026-12-16", 1), d("2026-12-17", 2), d("2026-12-18", 0), d("2026-12-19", 4)]; // Wed..Sat
  const g = calendarGrid(days, 53);
  const last = g.cells.at(-1);
  assert.equal(last.date, "2026-12-19");
  assert.equal(last.row, 6); // Saturday
  assert.equal(g.cells.find((c) => c.date === "2026-12-13").count, null);
  assert.ok(g.cells.every((c) => c.row >= 0 && c.row <= 6 && c.col >= 0 && c.col < 53));
});

test("lastYearTotal only counts the final 365 days", () => {
  const days = [d("2025-01-01", 100), d("2025-12-31", 1), d("2026-01-01", 1), d("2026-12-30", 1)];
  assert.equal(lastYearTotal(days), 3);
});

test("selectProjects: pinned first, no forks/archived/profile repo, never invents fields", () => {
  const repo = (name, extra = {}) => ({ name, url: `https://github.com/u/${name}`, description: null, stars: 0, isFork: false, isArchived: false, topics: [], language: null, ...extra });
  const repos = [repo("u"), repo("misc"), repo("cancer-seg", { description: "Cancer segmentation", stars: 3 }), repo("forked", { isFork: true, description: "cancer" }), repo("old", { isArchived: true }), repo("pinned-one")];
  const out = selectProjects(repos, { count: 3, pinned: ["pinned-one"], keywords: ["cancer"] }, "u");
  assert.deepEqual(out.map((p) => p.name), ["pinned-one", "cancer-seg", "misc"]);
  assert.equal(out[0].description, null);
  assert.equal(out[1].stars, 3);
});

test("processGitHubData uses only fetched values", () => {
  const cfg = { username: "u", projects: { count: 1, pinned: [], keywords: [] } };
  const out = processGitHubData({
    user: { login: "u", followers: 5, pullRequests: 2, issues: 1, repositoriesTotal: 3 },
    repos: [
      { name: "a", url: "x", description: "d", stars: 4, isFork: false, isArchived: false, languages: [{ name: "Python", size: 10 }] },
      { name: "f", url: "y", description: "d", stars: 99, isFork: true, isArchived: false, languages: [{ name: "Go", size: 999 }] },
    ],
    calendarDays: [d("2026-01-01", 2), d("2026-01-02", 3)],
    fetchedAt: "2026-01-02T10:00:00Z",
  }, cfg);
  assert.equal(out.sample, false);
  assert.equal(out.stars, 4); // forks excluded
  assert.deepEqual(out.languages, [{ name: "Python", size: 10 }]);
  assert.equal(out.contributions, 5);
  assert.equal(out.repos, 3);
});

test("sampleData is deterministic and flagged as sample", async () => {
  const cfg = JSON.parse(await fs.readFile(new URL("../profile/config.json", import.meta.url)));
  const a = sampleData(cfg), b = sampleData(cfg);
  assert.deepEqual(a, b);
  assert.equal(a.sample, true);
});

test("tower heights are monotonic and capped", () => {
  assert.equal(towerSquares(0), 0);
  assert.ok(towerSquares(1) >= 1);
  assert.ok(towerSquares(10) < towerSquares(100));
  assert.equal(towerSquares(1e9), CAP);
});

test("config validation reports every problem", () => {
  assert.throws(() => validateConfig({}), /username/);
  assert.throws(() => validateConfig({ username: "u", name: "n", headline: "ñ", subtitle: "s", bio: ["x"], stack: [{ label: "p" }], links: [{ label: "x", url: "http://bad" }], projects: { count: 4, pinned: [], keywords: [] } }), /headline|https/);
});

test("shipped config.json is valid", async () => {
  validateConfig(JSON.parse(await fs.readFile(new URL("../profile/config.json", import.meta.url))));
});

test("future-dated zero days from the API cannot break the current streak", () => {
  const cfg = { username: "u", projects: { count: 1, pinned: [], keywords: [] } };
  const out = processGitHubData({
    user: { login: "u", followers: 0, pullRequests: 0, issues: 0, repositoriesTotal: 0 },
    repos: [],
    calendarDays: [d("2026-01-01", 1), d("2026-01-02", 1), d("2026-01-03", 0), d("2026-01-04", 0), d("2026-01-05", 0), d("2026-01-06", 0)],
    fetchedAt: "2026-01-02T10:00:00Z",
  }, cfg);
  assert.equal(out.days.at(-1).date, "2026-01-03");
  assert.equal(out.currentStreak, 2);
});

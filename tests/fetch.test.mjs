import test from "node:test";
import assert from "node:assert/strict";
import { fetchRaw, gql } from "../profile/fetch.mjs";

const res = (body, status = 200, headers = {}) => ({ ok: status < 400, status, statusText: "x", headers: { get: (k) => headers[k.toLowerCase()] ?? null }, json: async () => body });

test("fetchRaw paginates repositories and builds per-year calendars (mocked API)", async () => {
  const calls = [];
  const fetchImpl = async (_url, opts) => {
    const { query, variables } = JSON.parse(opts.body);
    calls.push(variables);
    if (query.includes("contributionYears")) {
      const second = variables.after === "c1";
      return res({ data: { user: {
        login: "u", followers: { totalCount: 3 }, pullRequests: { totalCount: 4 }, issues: { totalCount: 5 },
        contributionsCollection: { contributionYears: [2026, 2025] },
        repositories: { totalCount: 2, pageInfo: { hasNextPage: !second, endCursor: "c1" }, nodes: [{
          name: second ? "b" : "a", description: null, url: "u", stargazerCount: 1, isFork: false, isArchived: false, pushedAt: null,
          primaryLanguage: null, repositoryTopics: { nodes: [] }, languages: { edges: [] },
        }] },
      } } });
    }
    return res({ data: { user: { contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays: [{ date: `${variables.from.slice(0, 4)}-01-01`, contributionCount: 1 }] }] } } } } });
  };
  const raw = await fetchRaw("u", "TOKEN", { fetchImpl, now: new Date("2026-12-20T00:00:00Z") });
  assert.deepEqual(raw.repos.map((r) => r.name), ["a", "b"]);
  assert.equal(raw.calendarDays.length, 2);
  assert.equal(raw.user.followers, 3);
});

test("gql surfaces auth, rate-limit and GraphQL errors clearly", async () => {
  await assert.rejects(gql("q", {}, "t", async () => res({}, 401)), /rejected the token/);
  await assert.rejects(gql("q", {}, "t", async () => res({}, 403)), /rate-limited/);
  await assert.rejects(gql("q", {}, "t", async () => res({ errors: [{ message: "boom" }] })), /boom/);
});

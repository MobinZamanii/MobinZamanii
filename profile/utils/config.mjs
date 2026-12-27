// Configuration loading + validation with explicit, human-readable errors.
import fs from "node:fs/promises";
import { STATUS_KEYS } from "./research.mjs";

export async function loadConfig(file) {
  let raw;
  try {
    raw = JSON.parse(await fs.readFile(file, "utf8"));
  } catch (e) {
    throw new Error(`Cannot read ${file}: ${e.message}`);
  }
  return validateConfig(raw);
}

const isStr = (v) => typeof v === "string" && v.trim().length > 0;

function validateSkills(c, errors) {
  if (!Array.isArray(c.skills) || !c.skills.length) return errors.push(`"skills" must be a non-empty array of { category, items }`);
  const seen = new Set();
  c.skills.forEach((cat, i) => {
    if (!isStr(cat?.category)) errors.push(`skills[${i}].category is required`);
    if (!Array.isArray(cat?.items) || !cat.items.length) return errors.push(`skills[${i}].items must be a non-empty array`);
    cat.items.forEach((it, j) => {
      if (!isStr(it?.label)) return errors.push(`skills[${i}].items[${j}].label is required`);
      if (it.glyph !== undefined && !/^[A-Za-z0-9]$/.test(it.glyph)) errors.push(`skills[${i}].items[${j}].glyph must be one letter or digit`);
      const k = it.label.toLowerCase();
      if (seen.has(k)) errors.push(`skill "${it.label}" is listed twice`);
      seen.add(k);
    });
  });
}

function validateResearch(c, errors) {
  const r = c.research;
  if (!r || typeof r !== "object") return errors.push(`"research" must be an object`);
  if (!Array.isArray(r.areas) || !r.areas.length || r.areas.length > 7 || !r.areas.every(isStr)) errors.push(`research.areas must be 1-7 strings`);
  if (!Array.isArray(r.roadmap) || r.roadmap.length < 2 || r.roadmap.length > 4 || !r.roadmap.every(isStr)) errors.push(`research.roadmap must be 2-4 strings`);
  if (typeof r.statusConfirmed !== "boolean") errors.push(`research.statusConfirmed must be true or false`);
  if (!Array.isArray(r.projects) || !r.projects.length || r.projects.length > 4) return errors.push(`research.projects must be 1-4 projects`);
  const known = new Set((c.skills ?? []).flatMap((cat) => (cat?.items ?? []).map((i) => String(i?.label).toLowerCase())));
  r.projects.forEach((p, i) => {
    const at = `research.projects[${i}]`;
    if (!isStr(p?.title)) errors.push(`${at}.title is required`);
    if (p.description !== undefined && !isStr(p.description)) errors.push(`${at}.description must be text`);
    if (p.repo != null && !/^[A-Za-z0-9._-]+$/.test(p.repo)) errors.push(`${at}.repo must be a repository name (not a URL)`);
    for (const k of ["tech", "methods", "skillTags"]) if (p[k] !== undefined && !(Array.isArray(p[k]) && p[k].every(isStr))) errors.push(`${at}.${k} must be an array of strings`);
    for (const t of p.skillTags ?? []) if (!known.has(t.toLowerCase())) errors.push(`${at}.skillTags "${t}" is not in "skills"`);
    const pub = p.publication ?? {};
    if (pub.status != null && !STATUS_KEYS.includes(pub.status)) errors.push(`${at}.publication.status must be one of ${STATUS_KEYS.join(", ")} or null`);
    if (pub.url !== undefined && !/^https:\/\//.test(pub.url)) errors.push(`${at}.publication.url must start with https://`);
    if ((pub.status === "published" || pub.status === "preprint") && !pub.url) errors.push(`${at}: a ${pub.status} paper needs publication.url`);
  });
}

export function validateConfig(c) {
  const errors = [];
  if (!c || typeof c !== "object") throw new Error("config.json must be a JSON object");
  for (const k of ["username", "name", "headline", "subtitle"]) if (!isStr(c[k])) errors.push(`"${k}" must be a non-empty string`);
  if (isStr(c.username) && !/^[A-Za-z0-9-]+$/.test(c.username)) errors.push(`"username" contains invalid characters`);
  if (isStr(c.headline) && !/^[A-Za-z0-9 ./-]+$/.test(c.headline)) errors.push(`"headline" may only use A-Z, 0-9, space . / - (the 5x7 pixel font)`);
  if (!Array.isArray(c.bio) || !c.bio.length || !c.bio.every(isStr)) errors.push(`"bio" must be a non-empty array of strings`);
  validateSkills(c, errors);
  validateResearch(c, errors);
  if (!Array.isArray(c.links) || !c.links.length) errors.push(`"links" must be a non-empty array`);
  else
    c.links.forEach((l, i) => {
      if (!isStr(l?.label)) errors.push(`links[${i}].label is required`);
      if (!/^(https:\/\/|mailto:)/.test(l?.url ?? "")) errors.push(`links[${i}].url must start with https:// or mailto:`);
    });
  const p = c.projects;
  if (!p || typeof p !== "object") errors.push(`"projects" must be an object`);
  else {
    if (!Number.isInteger(p.count) || p.count < 1 || p.count > 4) errors.push(`projects.count must be an integer 1-4`);
    if (!Array.isArray(p.pinned)) errors.push(`projects.pinned must be an array of repository names`);
    if (!Array.isArray(p.keywords)) errors.push(`projects.keywords must be an array`);
  }
  if (c.avatar !== undefined && !isStr(c.avatar)) errors.push(`"avatar" must be a file name`);
  if (errors.length) throw new Error("Invalid profile/config.json:\n - " + errors.join("\n - "));
  return c;
}

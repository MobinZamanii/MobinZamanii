// Configuration loading + validation with explicit, human-readable errors.
import fs from "node:fs/promises";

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

export function validateConfig(c) {
  const errors = [];
  if (!c || typeof c !== "object") throw new Error("config.json must be a JSON object");
  for (const k of ["username", "name", "headline", "subtitle"]) if (!isStr(c[k])) errors.push(`"${k}" must be a non-empty string`);
  if (isStr(c.username) && !/^[A-Za-z0-9-]+$/.test(c.username)) errors.push(`"username" contains invalid characters`);
  if (isStr(c.headline) && !/^[A-Za-z0-9 ./-]+$/.test(c.headline)) errors.push(`"headline" may only use A-Z, 0-9, space . / - (the 5x7 pixel font)`);
  if (!Array.isArray(c.bio) || !c.bio.length || !c.bio.every(isStr)) errors.push(`"bio" must be a non-empty array of strings`);
  if (!Array.isArray(c.stack) || !c.stack.length || !c.stack.every((s) => isStr(s?.label))) errors.push(`"stack" must be an array of { label, icon? }`);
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

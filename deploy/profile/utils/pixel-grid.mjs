import fs from "node:fs/promises";
import sharp from "sharp";

export const GRID = 40;

/**
 * Convert the portrait to a 40x40 grid of luminance values (0-255).
 * Returns { levels, source } where source is "photo" or "fallback".
 * A missing/unreadable image never aborts rendering, but is always reported via `warnings`.
 */
export async function loadAvatarGrid(file, crop, warnings = []) {
  try {
    await fs.access(file);
  } catch {
    warnings.push(`avatar not found at ${file}; using a generated square pattern (not a portrait)`);
    return { levels: fallbackLevels(), source: "fallback" };
  }
  try {
    let img = sharp(file).rotate();
    if (crop) {
      const meta = await img.metadata();
      const left = Math.max(0, Math.min(crop.left, meta.width - 1));
      const top = Math.max(0, Math.min(crop.top, meta.height - 1));
      img = sharp(file).rotate().extract({
        left, top,
        width: Math.max(1, Math.min(crop.width, meta.width - left)),
        height: Math.max(1, Math.min(crop.height, meta.height - top)),
      });
    }
    const buf = await img
      .resize(GRID, GRID, { fit: "cover", kernel: "lanczos3" })
      .greyscale()
      .clahe({ width: 10, height: 10, maxSlope: 2 })
      .normalise({ lower: 2, upper: 98 })
      .raw()
      .toBuffer();
    return { levels: Uint8Array.from(buf), source: "photo" };
  } catch (e) {
    warnings.push(`could not read avatar (${e.message}); using a generated square pattern`);
    return { levels: fallbackLevels(), source: "fallback" };
  }
}

function fallbackLevels() {
  const out = new Uint8Array(GRID * GRID);
  for (let y = 0; y < GRID; y++)
    for (let x = 0; x < GRID; x++) out[y * GRID + x] = ((x * 17 + y * 31 + x * y) % 9) * 28;
  return out;
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const toHex = (rgb) => "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();

/** Interpolate along a theme's 5-step shade ramp; t in 0..1 (0 = shades[0], 1 = shades[4]). */
export function rampColor(shades, t) {
  const pos = Math.max(0, Math.min(1, t)) * (shades.length - 1);
  const i = Math.min(shades.length - 2, Math.floor(pos));
  const f = pos - i;
  const a = hex(shades[i]), b = hex(shades[i + 1]);
  return toHex(a.map((v, k) => v + (b[k] - v) * f));
}

/**
 * Luminance -> colour on the theme ramp, quantised to `steps` levels so the portrait stays a clean
 * pixel image. Bright pixels map to the strongest teal.
 */
export function levelToColor(lum, theme, steps = 10, gamma = 0.9) {
  const v = Math.pow(lum / 255, gamma);
  return rampColor(theme.shades, Math.round(v * (steps - 1)) / (steps - 1));
}

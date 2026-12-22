// Design tokens. The profile is dark-mode only: deep navy surfaces, teal + blue accents.
// All text colours are validated against the surfaces they sit on (tests/contrast.test.mjs).
export const theme = {
  // surfaces
  bg: "#0B1220", // card surface (bottom of the gradient)
  bgTop: "#111D2E", // card surface (top of the gradient)
  card: "#0B1220",
  panel: "#16263A", // tiles and inner panels
  border: "#223A57",
  borderSoft: "#1B2E45",
  // text
  text: "#F1F5F9",
  secondary: "#A8B7C9",
  muted: "#8093A8",
  // accents
  accent: "#36CFC4",
  accent2: "#5AA9E6",
  highlight: "#8BE9DF",
  warn: "#F2B35B", // used only for the SAMPLE DATA tag
  empty: "#1B2E45",
  // contribution / portrait ramp: empty -> strongest
  shades: ["#16263A", "#1D5566", "#25837F", "#36CFC4", "#8BE9DF"],
};

// Stable language colours (same on every run). Muted enough to sit calmly on navy.
export const languageColors = {
  Python: "#36CFC4",
  "Jupyter Notebook": "#F2A65A",
  R: "#5AA9E6",
  JavaScript: "#F0D264",
  TypeScript: "#6C8EF5",
  Shell: "#7BD389",
  "C++": "#E58FB5",
  C: "#8FA3B8",
  Java: "#D98B6C",
  HTML: "#EF7F65",
  CSS: "#A98BF0",
  Perl: "#7CC4E8",
  Other: "#5C7088",
};
const fallbackPalette = ["#B085E0", "#E58AA0", "#9BC84F", "#E0A33C", "#5FA8D3", "#C47D5A"];

export function languageColor(name) {
  if (languageColors[name]) return languageColors[name];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return fallbackPalette[h % fallbackPalette.length];
}

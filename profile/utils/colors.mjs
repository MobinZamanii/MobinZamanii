// Design tokens. The profile is dark-mode only: dark navy + teal.
// `shades[0..4]`: index 0 = empty cell, 4 = strongest.
export const theme = {
  page: "#101C2C",
  card: "#101C2C",
  panel: "#19334A",
  border: "#246477",
  text: "#F1F7F7",
  muted: "#9DB6C4",
  accent: "#35B8B0",
  highlight: "#78E0D0",
  empty: "#19334A",
  shades: ["#19334A", "#246477", "#2A8F8C", "#35B8B0", "#78E0D0"],
};

// Stable language colours (same in both themes) so a language never changes colour between runs.
export const languageColors = {
  Python: "#35B8B0",
  "Jupyter Notebook": "#E8833A",
  R: "#4C8FD6",
  JavaScript: "#E5C84A",
  TypeScript: "#3F7FD0",
  Shell: "#7BC96F",
  "C++": "#D9619A",
  C: "#8A9BAA",
  Java: "#C9755A",
  HTML: "#E3603E",
  CSS: "#8F6AD1",
  Perl: "#5BB4E5",
  Other: "#5C7A89",
};
const fallbackPalette = ["#B085E0", "#E58AA0", "#9BC84F", "#E0A33C", "#5FA8D3", "#C47D5A"];

export function languageColor(name) {
  if (languageColors[name]) return languageColors[name];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return fallbackPalette[h % fallbackPalette.length];
}

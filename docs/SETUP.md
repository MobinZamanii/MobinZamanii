# Setup, development and deployment

This repository builds a GitHub profile README out of squares. Everything under `profile/cards/` and the root `README.md` is **generated** — edit `profile/config.json` or the generators, never the SVGs.

## Generated files: never edit by hand

`README.md` and everything in `profile/cards/` are **generated** from one list: the `generators` array in `profile/render.mjs`. Adding or removing a card means adding or removing a generator there; the README, the SVG files and the tests follow from it. Tests fail if the README references a card that is not registered, if `profile/cards/` holds a stale or missing file, if the committed README differs from what the generator produces, or if a hand edit changed the encoding.

If that test fails locally:

```powershell
git restore README.md        # discard a hand edit, or
npm run readme               # regenerate README.md only (cards untouched)
npm run render               # regenerate README + cards (uses sample data without a token: do not commit those cards)
```

`README.md` is written as pure ASCII (non-ASCII characters such as the middle dot become `&#183;`), so Windows editors and PowerShell cannot corrupt it. The Actions workflow fetches, **renders, then tests**, so a stale committed file can never block the run that regenerates it; nothing is committed unless the tests pass.

## Profile content (what is real, what is configured)

Everything below lives in `profile/config.json` and is validated on every render (clear error messages).

| Section | Source | Notes |
| --- | --- | --- |
| Tech Stack (7 categories) | `skills` | Exactly the skills you list. **No proficiency levels** are stored or drawn. A chip gets a blue "used in a featured research project" marker only if a featured project lists it in `skillTags`. |
| Research Expertise, Roadmap | `research.areas`, `research.roadmap` | Plain lists. |
| Featured Research | `research.projects` (max 4) | The four public repositories. The **description is read live from GitHub** (what you see on the repo page); `config.json` text is only the fallback for local previews. Stars and language are live too. Title, tech, methods and publication status come from the config. A status pill is drawn only when a status is known. |
| Research Metrics | GitHub API + `research.projects` | Repositories, stars and contributions come from the API. Project count = number of featured projects. |

**Publication status is never inferred.** Each featured project has `publication.status` (`published`, `preprint`, `under-review`, `manuscript-draft` or `null` = not provided). The *Published papers* and *Under review* metrics show **N/A** until you set `research.statusConfirmed` to `true` (meaning: "the statuses above are complete and correct"). After that, `published` counts only with a `publication.url`; a status without evidence is rejected by validation. N/A never means zero.

Tech and methods listed for each project were taken from that repository's README and dependency files; please review them. A project without a public repository can be listed with `"repo": null` (the card then says "Repository: not linked yet"). The former "More on GitHub" card has been removed from the profile; the `projects` block in the config is kept (empty) so it can be re-enabled.

## Motion, icons and performance

- **Animation** is fade-only and short: the whole card fades in over 0.45 s, squares fade in rows/columns, and logos fade with a 4 px rise. No scaling, no looping decoration (except the terminal cursor and the footer progress bar). Every animation uses a "from" keyframe only, so the static SVG is always complete; `prefers-reduced-motion` turns all of it off. All delays are ≤ 2 s (tested).
- **Icons** are Simple Icons paths drawn inline, so they cannot fail to load. Each chip has one fixed 16 px slot: logo, a one-letter pixel monogram (tools without a logo), or a square marker (concepts). A configured icon name that does not exist falls back to a monogram and prints a warning during render.
- **Size:** squares are written as compact grouped paths, one path per colour (header 198 KB → ~70 KB). Budget enforced by tests: every card ≤ 100 KB, all cards ≤ 450 KB.
- **GitHub limits:** README images are static. Hover effects and tooltips (`<title>`) work only when an SVG is opened directly, never inside the README, so proficiency or descriptions on hover cannot be shown there. Because README HTML cannot reserve image height, a small layout shift while images load is unavoidable; the single-card fade keeps it from flickering.

## Dark mode only

The profile is deliberately **dark-mode only**. There is exactly one SVG per card (`profile/cards/<card>-dark.svg`) and `README.md` references them with plain `<img>` tags: no `<picture>`, no `prefers-color-scheme` sources, no light variants. The cards carry their own dark-navy background, so they appear as dark cards on both GitHub's light and dark page themes. Every render deletes stale `*.svg` files in `profile/cards/` (for example old `*-light.svg` files), so the committed set always matches the README. Colours live in `profile/utils/colors.mjs` (a single `theme` object).

## Design system

- **Canvas:** every card is drawn **830 px wide**, the width of GitHub's profile README column, so text is shown at its real size (older 1280 px cards were scaled down to about 65 %). Stats and languages are full-width cards, stacked, instead of two half-width cards.
- **Typography:** a custom **5×7 bitmap (pixel) font** for display text (card titles, labels, big numbers, percentages), set as single `<path>` shapes, so it is identical on every device and needs no font file. Reading text (project descriptions, chips, footnotes) uses the viewer's system sans-serif; the terminal and URLs use the system monospace. Web fonts cannot load inside an `<img>` SVG on GitHub, so none are used. The pixel font is uppercase only; add glyphs in `profile/utils/typography.mjs`.
- **Scale:** display text is at least 14 px tall (pixel cell 2), numbers 28 px (cell 4), reading text 12.5–17 px; nothing is below 11 px (tested).
- **Palette** (`profile/utils/colors.mjs`): surfaces `#111D2E → #0B1220` (subtle vertical gradient), panels `#16263A`, borders `#223A57`; text `#F1F5F9` / `#A8B7C9` / `#8093A8`; accents teal `#36CFC4`, blue `#5AA9E6`, highlight `#8BE9DF`; amber `#F2B35B` is reserved for the SAMPLE DATA tag. All text colours are tested for WCAG AA (≥ 4.5:1) on every surface, primary and secondary text for AAA (≥ 7:1). `#8093A8` replaces the suggested muted `#74869B`, which measured only 4.1:1 on panels.
- **Narrow screens:** SVGs scale with the column (`width="100%"`), so on phones everything shrinks proportionally. The large numbers and titles stay legible; small captions become small. This cannot be avoided with images in a README.

## Local development

```bash
npm install
npm run render    # writes profile/cards/*-dark.svg and README.md (dark mode only)
npm run preview   # render + writes preview.html (all cards + full README on GitHub's light and dark page backgrounds)
npm test          # 72 tests: streaks, language maths, SVG validity, determinism, README paths, mocked API, colour contrast, text overflow
```

Without a token, everything renders with **clearly labelled sample data** (a `SAMPLE DATA` tag on every data card). Open `preview.html` to inspect the result; it is git-ignored and never published.

To pull real data locally (optional):

```bash
$env:GITHUB_TOKEN = "<token>"  # PowerShell; any token that can read public data. Never commit it
npm run fetch                  # -> profile/data/github.json (git-ignored)
npm run render
```

## Customising

| What | Where |
| --- | --- |
| Name, subtitle, bio lines, stack, links, pinned projects | `profile/config.json` |
| Portrait | `profile/avatar.jpg`; framing via `avatarCrop` (left/top/width/height in source pixels) |
| Header word (5×7 pixel font: A–Z, 0–9, space . / -) | `headline` |
| Colours (single dark theme) | `profile/utils/colors.mjs` |
| Fonts / pixel glyphs / text helpers | `profile/utils/typography.mjs`, `profile/utils/svg.mjs` |
| A card's layout | `profile/generators/<card>.mjs` |

Projects: names in `projects.pinned` come first (real description, language and stars are read from GitHub). Remaining slots are filled automatically from your public, non-fork, non-archived repos, ranked by `projects.keywords`, stars and recency.

## Deploying to GitHub (Windows PowerShell)

Nothing here is published automatically. **Order matters:** configure GitHub first (steps 1–2), because the first push triggers the workflow immediately.

### 1. GitHub settings (browser, once)

1. Repository `MobinZamanii/MobinZamanii` must be **public** and named exactly like your username.
2. *Repo → Settings → Actions → General*: allow actions (GitHub-owned actions are enough) and set *Workflow permissions* to **Read and write permissions**.
3. *Repo → Settings → Secrets and variables → Actions → New repository secret*: name `PROFILE_TOKEN`, value = your classic token (scope `read:user` only). Paste it only into that GitHub form.
4. *github.com → Settings → Public profile → Contributions & activity*: tick **Include private contributions on my profile** if you want private activity counted (anonymous counts only).
5. No branch protection on `main` (or allow `github-actions[bot]` to push), otherwise the bot cannot commit the cards.

### 2. Test locally

```powershell
Expand-Archive .\mobin-github-profile.zip -DestinationPath .\profile-build -Force
cd .\profile-build\mobin-github-profile
npm ci
npm test
npm run preview
Invoke-Item .\preview.html     # inspect the cards, then close it
cd ..\..
```

### 3. Clone the (empty) profile repo and copy the project in

Cloning instead of `git init` means existing history is never overwritten and nothing is force-pushed.

```powershell
git clone https://github.com/MobinZamanii/MobinZamanii.git deploy
$src = (Resolve-Path .\profile-build\mobin-github-profile).Path
robocopy $src .\deploy /E /XD "$src\node_modules" "$src\profile\data" ".git" /XF preview.html /NFL /NDL /NJH /NJS
if ($LASTEXITCODE -ge 8) { throw "robocopy failed" }
cd .\deploy
git status --short
```

If `git status` shows anything you did not expect (for example a pre-existing `README.md` or `LICENSE` from repository creation), stop and review it with `git diff` before continuing.

### 4. Commit and push (normal push, never `--force`)

```powershell
git config user.name  | Out-Null; if ($LASTEXITCODE -ne 0) { git config user.name "Mobin Zamani" }
git config user.email | Out-Null; if ($LASTEXITCODE -ne 0) { git config user.email "mobinZ2014@gmail.com" }
git branch -M main
git add -A
git grep --cached -nE "ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}"     # must print nothing
git status --short
git commit -m "Pixel-square GitHub profile"
git push -u origin main
```

Git Credential Manager will open a browser to sign in; you never type your token into the terminal.

### 5. First real run and verification

The push starts *Actions → Profile cards*. It runs the tests, fetches real data, renders, and commits `chore: update profile cards`. Until that run succeeds, the repository contains **sample cards that are labelled `SAMPLE DATA`**. Then `git pull` locally and open `https://github.com/MobinZamanii`. Check: no `SAMPLE DATA` tags, numbers match your profile page, the contribution total is plausible (see *Private contributions* below), project cards match your repositories, and links work. The cards look the same whatever theme the viewer uses (see *Dark mode only*).

### Private contributions

Private activity appears only as anonymous counts in the calendar and streaks, and only if *Include private contributions* is enabled on your profile. No private repository names or content are requested by any query. Compare the card's "last 12 months" number with your github.com profile once; if they disagree, that setting or the token is the cause. If the token is expired or revoked, the run fails with a clear 401 message (it never publishes stale or sample data); create a new token and update the `PROFILE_TOKEN` secret.

## Safety rails

- The workflow **fails** rather than publishing sample cards (`--require-token`, `--require-data`).
- Bot commits cannot loop: generated paths are in `paths-ignore`, and pushes made with `GITHUB_TOKEN` do not trigger workflows.
- Stats come only from the API. Missing values render as `n/a`.
- Language percentages are repository **bytes**, not coding time or skill. Contributions are the last 12 months; the longest streak is computed over all years GitHub reports.

# CLAUDE.md

Prathamesh Yewale's one-page portfolio. It builds into a single file, `py-splash-v5.html`, which Vercel serves at https://prathameshyewale.vercel.app/. The repository `CrimsonArrow26/Portfolio` is **public**.

Read the latest entries in `progress.md` first. `decisions.md` says why things are as they are, `HANDOFF.md` how the site works.

## Commands (run from the project folder)

| Command | What it does |
| --- | --- |
| `npm install` | install packages (ask the owner before adding one) |
| `npm run build` | `build.cjs` writes `py-splash-v5.html` |
| `npm run dev` | preview on http://localhost:4173, rebuilds on save; check whether one is already running |
| `npm run github` | refresh `github-activity.json` from public GitHub pages |
| `npx tsc --noEmit` | type check of `components/` |

Checks (Playwright Core driving an installed Chrome or Chromium; build first):

| Script | Covers |
| --- | --- |
| `node verify.cjs` | the page: splash, menu, sections, cursor, address and refresh, game, Resume button |
| `node verify-scores.cjs` | leaderboard and visitor count against a pretend Sheet |
| `node verify-contact.cjs` | contact dialog and endorsements against a pretend Sheet |
| `node leaderboard/test.cjs` | `leaderboard/Code.gs` with stand-ins for Google's services |
| `node verify-sound.cjs` | sound effects, the sound button and its recordings |
| `node verify-journey.cjs` | the cube shapes per section and their clearance from text |

Run them two at a time: `verify.cjs` with `verify-scores.cjs`, then `verify-contact.cjs` with `leaderboard/test.cjs`. Run `verify-sound.cjs` on its own after those. Run `verify-journey.cjs` **alone**: it depends on timing. Never weaken a check to make it pass. Then look at the change at 1280, 1024, 768 and 375 wide; there must be no sideways scroll.

## Layout

- `splash.template.html`: page markup, most CSS, the splash and name particles, footer markup.
- `reveal.jsx`: entry of the React bundle; mounts `components/ui/*` and binds motion.
- `footer-runtime.js`: footer, the `rex.exe` game, leaderboard, visitor count.
- `journey.js` with `shapes.js` and `activity-chart.ts`: the cubes that travel down the page.
- `smooth-scroll.js`, `sound.js`: wheel glide and sound effects.
- `leaderboard/Code.gs`: the Google Sheet script. The owner deploys it by hand (steps at its top).
- `public/`: files served beside the page (icons, resume, `sfx/`). `.github/workflows/github-activity.yml`: daily chart.

## Easy to break

- **Never edit `py-splash-v5.html` by hand.** Change the sources and build. It is committed, so commit the rebuilt file too.
- **Never make a `.placeholder` section `position:relative`.** `journey.js` reads `offsetTop` from the page, and the cube shapes vanish. The checks have missed this before.
- **Keep CRLF line endings.** `.gitattributes` marks PDFs, sounds and images as binary; add new binary types there.
- **Motion can be switched while the page is open.** New animation must follow `(prefers-reduced-motion)` live (`components/ui/use-still.ts`).
- **No `:has()` on `html` or `body`.** It restyled the whole page at every change and was the main cause of lag. Set a `data-` attribute instead (`data-ready`, `data-writing`).
- **The scene sleeps while nothing moves** (`wake` and `frame` in `splash.template.html`). Anything new that moves it must call `wakeScene()`.
- **Block or fake `https://script.google.com/**` in every browser test.** The address in `splash.template.html` (`data-scores`) is the owner's real Sheet. Never send it test data.
- **Public repository:** no secrets, phone numbers or personal files (the published resume is the one the owner chose). Ask before publishing a new personal claim or link. Do not touch `.env` files.

## Look

Tokens in `splash.template.html`: `--concrete` #dad8d0 (paper), `--ink` #0a0a0a, `--signal` #1f3bff (accent); surfaces #fffdf3, blue text #102ac7. 2px ink borders, hard offset shadows, no rounding, no gradients (halftone dots are fine).

Fonts: `--title` Bungee (capitals only; titles and numbers), `--shade` Bungee Shade (large titles only), `--display` and `--small` Orbitron (name, menu, labels), Fraunces italic (slogan), Arial (sentences).

## Git

Work on `portfolio-work`. After each finished change: build, run the checks, add an entry at the top of `progress.md`, commit only your files, then `git push`. No attribution or co-author lines. Never force-push.

If the push is rejected, the chart bot has probably committed. `git pull --rebase`; if `py-splash-v5.html` conflicts, run `npm run build`, `git add` it and `git rebase --continue`. Rebuild, recheck, then push.

## Agents

The owner's way of working:

- One agent per request, all in this one folder. No copies and no worktrees.
- Only one changes things at a time. Before any edit, build or commit, take the lock with `mkdir .git/agent-turn` (if it fails, someone else has it: wait, and only read or plan). Remove it only if you made it, and always do so when done, also after a failure.
- Note in `AGENT-LOG.md` (append only) what you plan, when you take and release the turn, each file you changed and why, and the commit.
- After taking the turn, re-read the log, `git status` and the files you will edit.

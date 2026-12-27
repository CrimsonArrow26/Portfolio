# PY Portfolio — Agent Handoff

## Purpose

This is Prathamesh Yewale's single page developer portfolio. It introduces his work building web applications and reliable systems, presents selected projects, and gives visitors a direct way to contact him. The recurring slogan is **Systems which don’t break.**

The site combines a cinematic monogram intro with a readable portfolio. Keep the experience useful after the intro and on small screens. It is one built HTML file, live at https://prathameshyewale.vercel.app/. A Google Sheet with a small script is the only backend.

Commands, checks and the rules for working here are in `CLAUDE.md`.

## Design direction

The visual language is minimalist brutalism with a retro printed paper feel. Think an industrial drafting sheet, screen printed ink, and comic impact frames. Use crisp borders, square corners, hard offset shadows, halftone textures, small registration marks, and isometric vector illustrations. Motion should carry an element between sections where possible.

| Token | Value | Use |
| --- | --- | --- |
| `--concrete` | `#dad8d0` | Main paper background |
| `--ink` | `#0a0a0a` | Text, outlines, dark fills |
| `--signal` | `#1f3bff` | Cobalt accents, active states, impact art |
| Blue text | `#102ac7` | Accent text on light surfaces |
| Paper highlights | `#fffdf3`, `#fffef6` | Printed surfaces and illustration faces |
| `--display` | Orbitron 900 | Name and splash |
| `--title` | Bungee | Titles, numbers, navbar initials (capitals only) |
| `--shade` | Bungee Shade | Large titles only |
| `--small` | Orbitron 700 | Menu, buttons, labels, small numbers, game |
| Slogan | Fraunces 500 italic | Slogan |
| Body | Arial / sans-serif | Readable descriptions |

These fonts are embedded in the built page by `build.cjs`. The lettering drawn on the hero machine and the archive cabinet uses a system monospace font.

Use the CSS variables in `splash.template.html` where possible. Keep blue focused on interaction and emphasis. Buttons use hard shadows such as `4px 4px 0 var(--signal)`. The navbar uses a blue underline on hover and an impact stamp for the active link.

## Reference links

- [Paris Film Diary](https://paris-film-diary.pages.dev/) and [club section](https://paris-film-diary.pages.dev/#club) — inspiration for carrying a visual element between views and sections, plus the retro paper mood.
- [Sarthak Patil's portfolio](https://sarthakpatil.vercel.app/#top) and [analytics section](https://sarthakpatil.vercel.app/#analytics) — inspiration for the proof of work section and compact metrics presentation.
- [21st.dev isometric inspiration](https://21st.dev/inspiration/sites/isometric) — source of the isometric illustration direction.
- [Deploy Pipeline by @aadilghani1](https://21st.dev/@aadilghani1/components/deploy-pipeline) — adapted into the hero illustration using `react-isokit`.
- [React Bits](https://reactbits.dev/) — text animation inspiration. The local `BlurText.jsx` drives the name and slogan reveals; CountUp and DecryptedText are copied in.
- [Desk Globe by @aadilghani1](https://21st.dev/@aadilghani1) — adapted in the footer as an interactive globe and lamp. This link points to the creator page.

These are design references, not instructions to copy entire sites. Check the current source and component licenses before adapting more third party code.

## How it works

1. `splash.template.html` contains the page markup, core CSS, and canvas splash runtime. The intro gathers particles into the PY monogram, uses an impact frame as the mark lands, and reveals the full name and slogan. The name canvas handles pointer disturbance.
2. The splash dispatches `splash:done` when ready. The `sessionStorage` key `py-splash-seen` skips the intro on later refreshes in the same session; Replay intro plays it again. The address follows the scroll, and a refresh returns to the same place.
3. `reveal.jsx` mounts the React components and binds Framer Motion interactions, scroll progress and section reveals.
4. `journey.js` breaks the name into cubes that travel with the page and build a shape per section: laptop, cloud, stairs, commit chart, trophy, flag, PY figure, city. `shapes.js` holds the shapes. It measures the page, so see the warning in `CLAUDE.md`.
5. `footer-runtime.js` handles footer particles, copy email, local time, back to top, the `rex.exe` game, the leaderboard and the visitor count.
6. `build.cjs` bundles React and CSS with esbuild, embeds the fonts and licence notices, and puts the bundle and footer runtime into the template to produce `py-splash-v5.html`.

## What is on the page

- **Navigation:** nine sections; the menu folds into a Menu button below 1200px. Contact and, once its file exists, Resume.
- **Selected work:** Agent Hub, OASIS, RedZone, CoZeo and Faltric. **Archive:** ten more projects in a scroll-driven cabinet; NeuroScope 3D and Peak Lyrics have private code, so their rows are not links.
- **Experience** and **Leadership:** filled roles.
- **Analytics:** contribution calendar with a 3D view, totals, language mix and contributions per year. Beside it, two **Clients** cards, replaced by an **Endorsements** slider once there is a real quote, and a one-line invitation to write one. Quotes come from `QUOTES` in `components/ui/endorsements.tsx` and from approved rows in the Sheet.
- **Recognition:** hackathon results, other events and certifications. The SUNHACKS and Kurukshetra placings come from the owner; the certificates do not show them.
- **Contact:** every mail link opens a dialog. It shows a form when the Sheet script can take messages, otherwise the address with copy, Gmail and mail app buttons.
- **Footer:** Desk Globe, `rex.exe` with leaderboard, links, local time, back to top. Visitor count at the bottom right.
- **Motion button** (bottom right, for everyone): off shows every shape already built, without particles or animation. It starts from the device setting and the choice is remembered. It works without a refresh.
- **Sound button:** sound effects for impacts, cube flights and archive drawers, from public domain (CC0) recordings in `public/sfx/` (sources in `SOURCES.txt`). Off until a visitor turns it on; nothing is downloaded before that. The choice is remembered, but browsers hold sound back until the first click, tap or key after a refresh, so the button says on only while sound can play.
- **Resume:** `public/Prathamesh-Yewale-Resume.pdf`. The build leaves the button out if the file is missing.

## The Google Sheet

`leaderboard/Code.gs` is the script for the owner's Sheet. It keeps scores (top 10), one visitor number, contact messages (emailed to the owner) and endorsements. An endorsement shows only after the owner types yes beside it. The page holds the web app address in `data-scores`; there is no key. Changing the file changes nothing until the owner pastes it into Apps Script and deploys a new version. Steps are at the top of the file.

## Deploys and the daily chart

- Vercel builds from this repository (`vercel.json`): it publishes the built page as `index.html` with the files in `public/`. Vercel Analytics runs on the live site.
- `.github/workflows/github-activity.yml` runs at 06:47 and 13:17 India time, refreshes `github-activity.json`, rebuilds and commits both. Pull before you push.

## File map

| File | Role |
| --- | --- |
| `splash.template.html` | Layout, styles, sections, splash, name particles |
| `reveal.jsx` | React entry point, motion bindings, component mounts |
| `journey.js`, `shapes.js`, `activity-chart.ts` | Cube journey and commit chart geometry |
| `smooth-scroll.js` | Eases mouse wheel steps |
| `sound.js`, `public/sfx/` | Sound effects and their recordings |
| `footer-runtime.js` | Footer behaviour, game, leaderboard, visitor count |
| `BlurText.jsx`, `Impact.jsx` | Text reveal and comic impact artwork |
| `components/ui/` | `deploy-pipeline` (hero), `archive-cabinet`, `github-activity`, `recognition`, `endorsements`, `contact-form`, `desk-globe`, `cursor`, `click-impact`, `decoded` with `decrypted-text`, `count-up`, `use-still.ts` (motion on or off) |
| `leaderboard/Code.gs`, `leaderboard/test.cjs` | Sheet script and its test |
| `github-activity.cjs`, `.json` | Chart data fetch and result |
| `build.cjs`, `dev.cjs`, `vercel.json`, `package.json`, `tsconfig.json` | Build, preview, hosting, types |
| `public/` | Icons, web manifest, link preview image, resume, sounds |
| `verify*.cjs` | Browser checks, listed in `CLAUDE.md` |
| `py-splash-v5.html` | Generated; rebuilt from source |
| `py-splash-v4.html`, `py-footer.html`, `components/ui/footer-beacon.*` | Old, unused, kept for reference |
| `progress.md`, `decisions.md`, `AGENT-LOG.md`, `COLLABORATION.md`, `docs/` | History and notes. `COLLABORATION.md` describes an earlier four-terminal setup and is out of date |

## Open items

As of 25 December 2026, 15:40 India time:

- **Speed:** the owner noticed lag; the main causes are fixed. Scrolling at 1920x1080 with the processor slowed 4 times: median frame 40 to 80 ms before, 13 to 27 ms after; 95% of frames within 120 to 147 ms before, 53 to 67 ms after. At full speed it holds the 75 Hz Chrome gives on this PC, before and after. Still slow on a very slow computer: drawing the cubes, and the archive drawers. At rest the drifting background still costs about 4% of one processor core.
- **Endorsements:** no client has sent words yet, so the page shows the Clients cards. Add only words a client actually sent to `QUOTES`, and raise `PASSED_ON` in `verify-contact.cjs` to match.
- **Daily chart:** no scheduled run has been seen; both runs were started by hand. Check with `gh run list -R CrimsonArrow26/Portfolio`.
- **Resume:** it is public and holds contact details; the owner was told. It does not mention SUNHACKS, Kurukshetra or the Oracle certificate, which the page shows.
- **Not tested:** a real phone, a slow computer, Safari.
- **Sound:** levels were measured without speakers; ask the owner whether anything should be louder, softer or swapped.

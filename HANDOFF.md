# PY Portfolio — Agent Handoff

## Purpose

This is Prathamesh Yewale's single page developer portfolio. It introduces his work building web applications and reliable systems, presents selected projects, and gives visitors a direct way to contact him. The recurring slogan is **Systems which don’t break.**

The site combines a cinematic monogram intro with a readable portfolio. Keep the experience useful after the intro and on small screens. The project is currently a local HTML build, with no backend required.

## Design direction

The visual language is minimalist brutalism with a retro printed paper feel. Think an industrial drafting sheet, screen printed ink, and comic impact frames. Use crisp borders, square corners, hard offset shadows, halftone textures, small registration marks, and isometric vector illustrations. Motion should carry an element between sections where possible.

| Token | Value | Use |
| --- | --- | --- |
| `--concrete` | `#dad8d0` | Main paper background |
| `--ink` | `#0a0a0a` | Text, outlines, dark fills |
| `--signal` | `#1f3bff` | Cobalt accents, active states, impact art |
| Paper highlights | `#fffdf3`, `#fffef6` | Printed surfaces and illustration faces |
| Display | Orbitron 900 | Name and headings |
| Accent | Fraunces 500 italic | Slogan |
| Mono | Share Tech Mono | Navigation, labels, coordinates, game HUD |
| Body | Arial / sans-serif | Readable descriptions |

Use the CSS variables in `splash.template.html` where possible. Keep blue focused on interaction and emphasis. Buttons use hard shadows such as `4px 4px 0 var(--signal)`. The navbar uses a blue underline on hover and an impact stamp for the active link. Reduced motion preferences have static alternatives.

## Reference links

- [Paris Film Diary](https://paris-film-diary.pages.dev/) and [club section](https://paris-film-diary.pages.dev/#club) — inspiration for carrying a visual element between views and sections, plus the retro paper mood.
- [Sarthak Patil's portfolio](https://sarthakpatil.vercel.app/#top) and [analytics section](https://sarthakpatil.vercel.app/#analytics) — inspiration for the proof of work section and compact metrics presentation.
- [21st.dev isometric inspiration](https://21st.dev/inspiration/sites/isometric) — source of the isometric illustration direction.
- [Deploy Pipeline by @aadilghani1](https://21st.dev/@aadilghani1/components/deploy-pipeline) — adapted into the hero illustration using `react-isokit`.
- [React Bits](https://reactbits.dev/) — text animation inspiration. The local `BlurText.jsx` drives the name and slogan reveals.
- [Desk Globe by @aadilghani1](https://21st.dev/@aadilghani1) — adapted in the footer as an interactive globe and lamp. This link points to the creator page.

These are design references, not instructions to copy entire sites. Check the current source and component licenses before adapting more third party code.

## How it works

1. `splash.template.html` contains the page markup, core CSS, and canvas splash runtime. The intro gathers particles into the PY monogram, uses an impact frame as the mark lands, and reveals the full name and slogan. The name canvas handles pointer disturbance.
2. The splash dispatches `splash:done` when ready. `sessionStorage` key `py-splash-seen` skips the intro on subsequent refreshes in the same session. Replay intro triggers it again.
3. `reveal.jsx` mounts React components and binds Framer Motion interactions, scroll progress, and section reveals. The hero pipeline moves toward its work section dock as the page scrolls.
4. `footer-runtime.js` handles footer particles, copy email, local time, back to top, and the `rex.exe` gravity flip game. The game has a pixel T-Rex, floor and ceiling obstacles, keyboard and touch controls, and a locally stored high score.
5. `build.cjs` bundles React and CSS with esbuild, embeds font files and license notices, and inserts the bundle and footer runtime into the template to produce `py-splash-v5.html`.

## File map

| File | Role |
| --- | --- |
| `splash.template.html` | Main source for layout, styles, sections, splash and name particles |
| `reveal.jsx` | React entry point, motion bindings and component mounts |
| `BlurText.jsx`, `Impact.jsx` | Text reveal and comic impact artwork |
| `components/ui/deploy-pipeline.tsx` and `.css` | Hero isometric pipeline |
| `components/ui/archive-cabinet.tsx` and `.css` | Archive project list and isometric cabinet |
| `components/ui/cursor.tsx` and `.css` | Desktop mouse cursor |
| `components/ui/desk-globe.tsx` and `.css` | Footer globe |
| `footer-runtime.js` | Footer behavior and canvas game |
| `build.cjs`, `package.json`, `tsconfig.json` | Build and dependency configuration |
| `py-splash-v5.html` | Generated deliverable, rebuilt from source |
| `py-splash-v4.html`, `py-footer.html` | Earlier standalone versions for reference |
| `verify.cjs` | Browser verification script |
| `progress.md`, `COLLABORATION.md`, `AGENT-LOG.md` | Historical work, coordination and handoff notes |

## Current content and next work

- Selected work has expandable entries for OASIS, RedZone, CoZeo, Faltric and CarexAi. Archive lists ten more GitHub projects.
- Experience, Analytics / Proof of work, Recognition and Leadership are placeholders. Add verified content when available. The resume supplied earlier may be outdated.
- About and contact use the existing name, Pune location, GitHub, LinkedIn and email. Confirm new claims and links with the owner before publishing.
- The closing slogan leads into the light paper footer with contact actions, Desk Globe, game, directory and back to top.
- The dino has undergone several revisions. Judge its actual rendered silhouette against the user's Chrome dino reference at game size before calling further changes finished.

## Working on the project

Run commands from the portfolio directory in PowerShell.

```powershell
npm.cmd install
npm.cmd run build
```

For live work, `npm.cmd run dev` serves http://localhost:4173, rebuilds on save and refreshes the page.

Open `py-splash-v5.html` in a browser. Edit the source files and rebuild after changes. The generated HTML contains the bundled runtime and should not be edited by hand. Some external resources, including Share Tech Mono, may need network access.

For TypeScript changes, `npx.cmd tsc --noEmit` checks the component types. `node verify.cjs` uses Playwright Core and requires a local Chromium installation. Historical notes report a stale assertion expecting two visible panels when the page had eight. Inspect the current script before interpreting a failure. Build success alone does not verify animation appearance.

Commit each finished change and push it to the private `CrimsonArrow26/Portfolio` repository, on the `portfolio-work` branch. Existing collaboration notes describe file ownership for separate agents and an append only log. Coordinate with any active owner before editing shared files. Keep unrelated changes intact.

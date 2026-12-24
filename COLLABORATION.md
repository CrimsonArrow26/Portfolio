# PY Portfolio — Footer Collaboration Guide

> **Scope:** Redesigning and upgrading the **`#py-footer`** section of Prathamesh Yewale's portfolio website (`D:\faltugiri\Portfolio`).
> **Read this file and `AGENT-LOG.md` at the start of every turn before touching any file.**

---

## 1. Project Context & Architecture

This is a single-page portfolio built into a self-contained HTML artifact via `esbuild`.

| File | Purpose | Generated? |
| --- | --- | --- |
| `splash.template.html` | Main HTML shell, all core CSS (`#site`, `#py-footer`, splash, nav, impact art), and the particle-monogram runtime JS. | No |
| `footer-runtime.js` | Footer runtime JS: copyright year, back-to-top button, `.in` IntersectionObserver, `.dust` light-particle canvas, and the `rex.exe` gravity-flip runner game. | No |
| `reveal.jsx` | React entry point mounted after `splash:done`: renders `BlurText`, `DeployPipeline`, `Impact`, and `framer-motion` hover/press/inView bindings. | No |
| `components/ui/deploy-pipeline.tsx` | Interactive isometric hero illustration adapted from `@aadilghani1` on 21st.dev, built with `react-isokit`. | No |
| `components/ui/deploy-pipeline.css` | Paper-printed styling and scroll-lift animation for `DeployPipeline`. | No |
| `BlurText.jsx` | Text reveal animation component. | No |
| `Impact.jsx` | Manga/comic ink-ray and halftone-cloud SVG burst used on intro landing & nav active states. | No |
| `build.cjs` | Bundles `reveal.jsx` + `@fontsource` fonts + `footer-runtime.js` into `splash.template.html` → outputs `py-splash-v5.html`. | No |
| `verify.cjs` | Playwright Chromium verification (`1280×810` `no-preference`, `375×810` `reduce`). | No |
| `py-splash-v5.html` | **Compiled build output.** Never edit manually. | **YES** |
| `py-footer.html` | Older standalone footer prototype with a demo backdrop and smooth `--fade` concrete→ink blend. Reference only. | No |
| `undefined/py-footer.png` | Full-page screenshot showing the current footer state. | Snapshot |

### Installed Dependencies (`package.json`)
- `react` `^19.3.1`, `react-dom` `^19.3.1`
- `react-isokit` `^0.6.0` (already licensed & embedded by `build.cjs` — zero extra package needed for `react-isokit` components!)
- `framer-motion` `^15.0.3`, `motion` `^15.0.3`
- `esbuild` `^0.28.2`, `typescript` `^7.1.2`
- `@fontsource/orbitron` `^5.3.1` (900 normal embedded as base64 woff2 in `build.cjs`)
- `@fontsource/fraunces` `^5.3.2` (500 italic embedded as base64 woff2 in `build.cjs`)
- `playwright-core` `^1.66.1`
- **Note:** `Share Tech Mono` is currently loaded via Google Fonts `<link>` in `splash.template.html` (not bundled locally).

### Build & Repo Facts
- **Build command:** `npm run build` (runs `node build.cjs`).
- **No dev server:** Per project rules, never launch a dev server automatically. Use `npm run build` and `node verify.cjs` to check changes.
- **Git status:** `D:\faltugiri\Portfolio` is **not currently initialized as a Git repository** (`.git` does not exist). Ask the user before running `git init`. Once initialized, commit after completed features/fixes and keep `progress.md` updated.

---

## 2. Portfolio Design Theme (Source of Truth for All Agents)

All footer work must feel native to the rest of the portfolio — **screen-printed industrial / drafting-table brutalism with comic ink-impact accents**.

| Token / Property | Value (from `splash.template.html` & `deploy-pipeline.css`) | Usage |
| --- | --- | --- |
| `--concrete` | `#dad8d0` | Primary light paper ground (and light ink inside dark `#py-footer`) |
| `--ink` | `#0a0a0a` | Primary dark ink (and footer ground) |
| `--signal` | `#1f3bff` | Electric cobalt accent (buttons, active dots, offset shadows, bursts, highlights) |
| Paper highlight | `#fffdf3` / `#fffef6` | Isometric top faces, slogan paper strip, comic clouds |
| Dark cobalt states | `#102ac7` / `#132ab4` / `#142bcc` | Hover/accent text on light surfaces |
| `--halftone` | `radial-gradient(circle, var(--signal) 1px, transparent 1.3px) 0 0/5px 5px` | Dot-screen texture under active nav, slogan strip, and `DeployPipeline` |
| `--edge` | `7.5vw` | Global horizontal page margin |
| `--display` | `"Orbitron", "Eurostile", "Arial Black", sans-serif` (900) | Bold display headings |
| `--mono` | `"Share Tech Mono", ui-monospace, Menlo, monospace` | UI chrome, coordinates, metadata, game HUD |
| Accent serif | `Fraunces` (500 italic) | Slogan (`"Systems which don’t break."`) |
| Body copy | `Arial, sans-serif` (16–18px) | Readable paragraph text |
| Shadows | Hard offset, zero blur (`4px 4px var(--signal)`) | Buttons, active badges, CTAs |
| Borders | Crisp `1px`–`2px` solid rules, zero rounded pill clutter | Structural framing & drafting lines |

---

## 3. Current Footer State & Issues Observed

From reading `splash.template.html`, `footer-runtime.js`, `py-footer.html`, `reveal.jsx`, and `undefined/py-footer.png`:

1. **Abrupt concrete→ink seam:** `splash.template.html` uses a solid `background: var(--ink)` on `#py-footer`, losing the eased `--fade` gradient blend that exists in `py-footer.html`.
2. **Construction line animation missing:** `splash.template.html` sets `#py-footer .rule b { transform: rotate(45deg) }` statically and omits the `.in` draw-in transition from `py-footer.html`.
3. **`rex.exe` canvas appeared blank in snapshot:** In `undefined/py-footer.png`, the game frame renders as an empty black rectangle. Verify `IntersectionObserver` threshold/visibility and initial `draw()` call inside `footer-runtime.js`.
4. **Global `inView` side effect (`reveal.jsx:91`):** `inView('.panel h2, .project, #about > p, .profiles, footer', ...)` matches **both** `#about footer` and `#py-footer`, fading the entire `#py-footer` from `opacity: 0` to `1`. Scope that selector if `#py-footer` manages its own reveal/blend.
5. **Global `.bar` selector overlap:** `#py-footer .game .bar` overrides the fixed navbar's `.bar` styling. Keep footer selectors scoped tightly under `#py-footer`.
6. **Footer polish opportunity:** `#py-footer` currently has a simple head + email + `rex.exe` + links + base row. The closing section (`#closing`) right above it displays `"Systems which don’t break."` in Fraunces italic — coordinate the visual transition between `#closing` and `#py-footer`.
7. **Verification gap:** `verify.cjs` does not yet assert anything inside `#py-footer` (canvas non-blank, link contrast, overflow at `375px`, reduced-motion behavior, back-to-top action).

---

## 4. Non-Negotiable Collaboration Rules

1. **STRICT SINGLE-OWNER FILE LOCKING:** More than one agent is **never** allowed to edit the same file. Before editing any file, confirm in the **Lock Board** below (and re-read the file) that you own it and no other agent holds a lock.
2. **Never hand-edit `py-splash-v5.html`:** It is overwritten by `npm run build`.
3. **Log every turn in `AGENT-LOG.md`:** After finishing your turn, append a structured entry to `AGENT-LOG.md` detailing what you changed, files edited, checks run, and handoff notes. **Never edit or delete another agent's past entry.**
4. **Stay in your lane:** If your task requires a change in a file owned by another agent, **do not edit it** — write a concise handoff request under "Handoff Notes" in `AGENT-LOG.md` and wait for that owner.
5. **Minimal, targeted changes:** Do not rewrite unrelated sections of the portfolio (hero, nav, particle monogram, `DeployPipeline`). Do not rename folders/files or change project structure unless explicitly requested.
6. **Ask before adding packages:** Never modify `package.json` or install dependencies without user approval. Remember `react-isokit`, `framer-motion`, and `motion` are already installed.
7. **No dev server:** Never start a dev server automatically. Use `npm run build` and `node verify.cjs` (or ask the user for console logs if runtime debugging is needed).
8. **Explain changes before applying them:** Briefly state what you are editing and why before making edits.
9. **Respect accessibility & viewports:**
   - Must work cleanly from **`375px` to `1280px`** with zero horizontal overflow.
   - Must honor **`prefers-reduced-motion: reduce`** (instant or opacity-only fallbacks; pause continuous motion).
   - Keyboard focus rings must stay visible (`outline: 3px solid var(--signal)`).
   - Verify text contrast on both `#0a0a0a` and `#dad8d0` surfaces.
10. **No placeholder/dummy data:** Keep real links and contact info (`prathameshyewale26@gmail.com`, `github.com/CrimsonArrow26`, `linkedin.com/in/prathamesh-yewale/`, `Pune, IN · 18.52N 73.85E`).
11. **Do not modify `.env` files** or delete existing working functionality (e.g., keep `rex.exe` working unless the user asks to remove/replace it).

---

## 5. Agent Roles & Exclusive File Ownership (4 Terminals)

Each open terminal maps to exactly one role and an **exclusive** set of files so no two agents can ever collide:

| Terminal / Agent | Role & Focus | Exclusively Owned Files | Must NOT Edit |
| --- | --- | --- | --- |
| **Agent 1** | **Design & Theme Lead** — Visual layout, concrete→ink blend, typography, spacing, surfaces, color balance (60-30-10), responsive layout (`375px`–`1280px`), focus states, integrating inspiration from the reference sites using the portfolio's exact theme. | `splash.template.html` *(scoped to `#py-footer` CSS/HTML and `#closing` transition only)* | `footer-runtime.js`, `reveal.jsx`, `build.cjs`, `verify.cjs`, `components/ui/footer-*.tsx` |
| **Agent 2** | **Animation & Vector Art Lead** — Custom SVG/vector art, `rex.exe` visual polish (isometric blocks, drones, dino, horizon), `.dust` particle transition, motion timing/easing, reduced-motion behavior, and any new isometric block component from 21st.dev. | `footer-runtime.js`, plus new `components/ui/footer-*.tsx` / `components/ui/footer-*.css` (only when created with user confirmation) | `splash.template.html`, `reveal.jsx`, `build.cjs`, `verify.cjs` |
| **Agent 3** | **Integration & Build Engineer** — Wires Agent 2's React/isokit footer components into the bundle, fixes `reveal.jsx:91` `inView` scoping, handles `framer-motion` scroll-linked glue, and runs `npm run build` once Agents 1 & 2 finish a batch. | `reveal.jsx`, `build.cjs` *(also owns triggering `npm run build` → `py-splash-v5.html`)* | `splash.template.html`, `footer-runtime.js`, `verify.cjs` |
| **Agent 4** | **QA, Accessibility & Reference Curator** — Audits viewport overflow, contrast, keyboard nav, `rex.exe` canvas rendering, reduced motion, runs `node verify.cjs`, captures footer screenshots, and curates `AGENT-LOG.md` / `progress.md`. | `verify.cjs`, `progress.md` *(once created)* | `splash.template.html`, `footer-runtime.js`, `reveal.jsx`, `build.cjs` |

> **Shared Append-Only File:** `AGENT-LOG.md` — Any agent may append its turn summary at the bottom. Before appending, check that no other agent is actively writing to it; never alter existing entries.
> **This file (`COLLABORATION.md`):** Updated only by the Coordinator / User (or Agent 4 when updating the Lock Board).

---

## 6. Turn Protocol (How Agents Work Together)

1. **Read** `COLLABORATION.md` (especially Lock Board & Handoffs) and the latest entries in `AGENT-LOG.md`.
2. **Confirm ownership** — only edit files listed under your role.
3. **Plan & announce** what you will change before editing.
4. **Execute** minimal, targeted edits within your owned files.
5. **Do not run `npm run build` mid-edit** if another agent is actively editing `splash.template.html`, `footer-runtime.js`, or `reveal.jsx`. Signal "Ready for build" in `AGENT-LOG.md` so Agent 3 builds once cleanly.
6. **Append your turn log** to `AGENT-LOG.md` using the exact template in that file.
7. **Hand off explicitly** if another agent needs to wire a selector, mount a React root, update a test, or adjust CSS.

---

## 7. Design & Isometric References

### Inspiration Portfolios
- **`https://paris-film-diary.pages.dev/#club`** — Personal portfolio inspiration.
  - *Status:* Not publicly indexed via web search; agents cannot fetch live page pixels directly in this CLI. **Action for User:** Drop screenshots or 3–5 bullet notes describing what you love about the `#club` / footer section (e.g., layout grid, typographic treatment, framing, mood, interactive club stamp/card).
- **`https://sarthakpatil.vercel.app/#analytics`** — Personal portfolio inspiration.
  - *Status:* Not publicly indexed via web search. **Action for User:** Drop screenshots or 3–5 bullet notes on the `#analytics` / footer elements to adapt (e.g., proof-of-work strip, telemetry/coords readout, ticker, compact stats layout).

### Isometric Blocks (`https://21st.dev/inspiration/sites/isometric`)
The hero already uses **`DeployPipeline`**, adapted from `@aadilghani1`'s **`react-isokit`** library (which is **already installed** in `package.json`). The 21st.dev isometric inspiration set also features **`@abhishek-mallick`**'s interactive SVG isometric blocks/figures.

**Recommended animated blocks for the footer — User, please pick one (or two) and share its 21st.dev prompt:**

1. **Desk Globe (`@aadilghani1`, `react-isokit`) — Top Pick:** Interactive isometric globe that spins to locations on press, lights a lamp, and displays coordinates. Maps directly to `Pune, IN · 18.52N 73.85E` and reuses `react-isokit` with zero new dependencies.
2. **Webhook Relay (`@aadilghani1`, `react-isokit`) — Top Pick for CTA:** Signals sending/receiving packets on press — ideal metaphor right next to `"Need a system built?"` and the email CTA.
3. **Nodes (`@abhishek-mallick`, isometric SVG):** Pointer-reactive hub-and-node network diagram with traveling pulses — strong systems-engineering aesthetic.
4. **Skyline (`@abhishek-mallick`, isometric SVG):** 7×7 grid of isometric towers rising near the cursor — works well as a subtle architectural strip in the footer.
5. **Tally Counter / Security Key (`@aadilghani1`, `react-isokit`):** Tactile pressable hardware button/counter — fun pairing with `rex.exe` or a playful footer interaction.

> Until the user supplies the chosen 21st.dev prompt, Agent 2 should **not** invent a placeholder isometric widget — focus first on fixing the `rex.exe` canvas/isometric artwork and `.dust` particle blend.

---

## 8. Is There a Better Way Than 4 Open Terminals?

Running **4 separate uncoordinated terminals** works *only* with strict file ownership, because separate terminals don't share context and cannot see each other's in-flight edits.

Better options ranked from easiest to strongest:

1. **Initialize Git + use `git worktree` (Recommended baseline):**
   Run `git init` in `D:\faltugiri\Portfolio` once. Even if you keep 4 terminals open, giving each agent a dedicated branch/worktree (`footer-design`, `footer-anim`, `footer-integrate`, `footer-qa`) guarantees **zero accidental overwrites**, clean diffs, and easy rollbacks. Merge into `main` via Agent 3.
2. **One Orchestrator + Subagents (Single Terminal — Lowest Friction):**
   Instead of manually relaying context across 4 terminals, stay in **one** terminal and ask the coordinator agent to spawn parallel specialized subagents (e.g., Design Agent, Animation/Vector Art Agent, QA Agent) with disjoint file assignments and automatic completion wakeups. You only talk to one agent, and it reads/writes `AGENT-LOG.md` and triggers builds in order.
3. **Antigravity `/teamwork` or `/swarm` Mode:**
   When you want autonomous agents communicating on a shared board without manually switching terminals, `/teamwork` coordinates them inside one session with shared status tracking.
4. **Keeping 4 Terminals (Current Setup):**
   Totally viable for 2–3 parallel agents **if and only if** everyone strictly follows Section 4 (exclusive files + `AGENT-LOG.md` + no simultaneous builds).

---

## 9. Active Lock Board

Update status when claiming or releasing a lane. Never claim a file owned by another active agent.

| File / Area | Owner | Status | Updated |
| --- | --- | --- | --- |
| `splash.template.html` (`#py-footer` CSS/HTML) | Agent 1 (Design & Theme) | `OPEN` | 2026-12-24 |
| `footer-runtime.js` | Agent 2 (Animation & Vector Art) | `OPEN` | 2026-12-24 |
| `components/ui/footer-*.tsx` / `.css` | Agent 2 (Animation & Vector Art) | `BLOCKED (awaiting 21st.dev prompt)` | 2026-12-24 |
| `reveal.jsx` & `build.cjs` | Agent 3 (Integration & Build) | `OPEN` | 2026-12-24 |
| `verify.cjs` & `progress.md` | Agent 4 (QA & Accessibility) | `OPEN` | 2026-12-24 |
| `AGENT-LOG.md` | Shared (append-only) | `ACTIVE` | 2026-12-24 |

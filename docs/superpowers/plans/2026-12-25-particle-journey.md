# Particle Journey, Cursor and Hovers Implementation Plan

> Carried out by the main session, task by task (project rule: no subagents). Steps use checkboxes.

**Goal:** The name breaks into cubes that travel down the page and form a shape per section, with a custom desktop cursor and stronger hovers.

**Architecture:** `components/ui/cursor.tsx` is a React component that owns the cursor. `journey.js` owns shapes, cube paths and drawing. The existing `#scene` loop calls it after `drawField`, so there is still one canvas and one loop. Framer Motion springs smooth the cursor and scroll value.

**Tech Stack:** canvas 2D, Framer Motion 15 (`motionValue`, `springValue`, `styleEffect`, `scroll`, `hover`), esbuild, playwright-core.

**Spec:** `docs/superpowers/specs/2026-12-25-particle-journey-design.md`

## Global Constraints
- No new packages. Never edit `py-splash-v5.html` by hand.
- Colours: `--concrete #dad8d0`, `--ink #0a0a0a`, `--signal #1f3bff`, paper `#fffdf3`. Square corners, hard shadows.
- Desktop cubes 1,500 to 2,500; fewer on phones. Median scroll frame stays near 13.3 ms.
- Reduced motion: whole name, finished shapes, no travel, impact frame or custom cursor.
- The cursor never applies to touch, text fields or the game.
- Each task ends with build, `tsc --noEmit`, `node verify.cjs`, a `progress.md` entry, commit and push.

## Review Focus
1. Direct link or nav jump into the middle of the page: the right shape is there at once (Task 3).
2. Mouse still while the page scrolls under it: the cursor state follows what is now below it (Task 1).
3. Phone address bar resizing the window: particles don't restart (Task 2).
4. Opening a project row moves later sections: shapes still line up (Task 3).
5. Replay pressed after scrolling: the name is whole and the journey restarts (Task 2).

### Task 1: Cursor and hovers
**Files:** create `components/ui/cursor.tsx`, `.css` and `dev.cjs`; modify `reveal.jsx`, `splash.template.html`, `components/ui/archive-cabinet.tsx` and `.css`, `verify.cjs`.
**Produces:** `#cursor` with `data-on` (`true|false`) and `data-over` (`true|false`); body class `has-cursor`.
- [ ] Add failing checks to `verify.cjs`. At 1280: after a mouse move `#cursor[data-on=true]` is centred on the pointer; `data-over` is true on a project row and false on empty paper; it follows a scroll with a still mouse; it is off over `.game`; demo arrows are not visible. At 375 reduced: no `has-cursor` class.
- [ ] Run `node verify.cjs`; expect failure on `#cursor`.
- [ ] Build the cursor and the hover table from the spec, with the same effects on `:focus-visible`.
- [ ] Run all checks, view captures, commit and push.

### Task 2: Name breaks apart and the cloud
**Files:** create `journey.js`; modify `build.cjs` (inline it like `footer-runtime.js`), `splash.template.html` (`frame`, `disturbName`, `resize`), `verify.cjs`.
**Produces:** `window.Journey = {measure(env), draw(ctx, t, scrollY), state()}`. `env` is `{W, H, DPR, small, calm, name: {left, top, width, height, grains: [x, y][]}}`. `state()` returns `{from, to, mix, cubes}`, where the names are `name|cloud|stairs|chart|trophy|flag|bust|fall`.
- [ ] Failing checks: `state()` is `name`, mix 0 at the top; `cloud` in Archive; `name` again after scrolling back and after Replay; a height-only resize on touch leaves `cubes` unchanged.
- [ ] Each cube has a fixed place in every shape. Position = eased blend of its place in `from` and `to`, with a seeded delay and curl, so scroll alone decides it.
- [ ] Skip `draw` while the footer covers the viewport.
- [ ] Measure frame time, run all checks, commit and push.

### Task 3: Staircase, chart, trophy and flag
**Files:** create `shapes.js`; modify `journey.js`, `build.cjs`, `splash.template.html` (reserved space on phones), `verify.cjs`.
**Produces:** `SHAPES: Record<string, [x, y, z, tone][]>`, tone `0 paper | 1 ink | 2 cobalt`, integer grid, z up.
- [ ] Failing checks: centring `#experience`, `#analytics`, `#recognition`, `#leadership` gives `stairs`, `chart`, `trophy`, `flag` with mix 1; the same through a direct hash link; and after opening a project row.
- [ ] Draw cubes far to near as three-tone faces. Hold each shape while its section is centred.
- [ ] Check 1280 and 375 captures: no shape behind body text. Run all checks, commit and push.

### Task 4: About figure, closing fall and impacts
**Files:** modify `shapes.js`, `journey.js`, `Impact.jsx` only if its artwork needs a new id, `verify.cjs`.
- [ ] Failing checks: `#about` gives `bust`; `#closing` gives `fall`; one impact per lock-in, again only after the shape has come apart; none with reduced motion.
- [ ] Use the blocky PY until the owner supplies a photo, then a bust drawn from it by hand. Turn up to 12 degrees with the mouse. Never commit the photo.
- [ ] Run all checks and the UX audit, update `HANDOFF.md`, commit and push.

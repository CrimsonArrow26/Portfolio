# Particle journey, cursor and hovers: design

Status: waiting for the owner's approval

## Intent
The visitor's scroll takes Prathamesh's name apart and carries its pieces down the page. They form a new block shape for each section and end as a portrait. The name becomes the thread from the first screen to the person. (The reason is our reading; the owner has not corrected it.)

## Goals
- One continuous group of particles, driven by scroll position and fully reversible.
- A desktop cursor and stronger hover effects in the site's ink, cobalt and hard-shadow style.
- Framer Motion for the smoothing, cursor, hovers and arrivals.

## Not included
- New packages, Three.js, or page-wide smooth scrolling.
- Real content for Experience, Proof, Recognition and Leadership. They keep "TBA".
- The navigation overflowing below about 1280px. It is a separate fix.

## It fails if
- Text is harder to read, or scrolling stutters.
- The particles compete with the deploy machine or the Archive cabinet.
- Anything needs a mouse or motion to be usable.

## Approaches
1. **Extend the current canvas background. Chosen by the owner.** The name's own pieces can become the shapes, with no new package. The 3D is flat and isometric.
2. Three.js: real light and rotation, but a new package, a heavier page and a different look.
3. SVG blocks with Framer Motion: the sharpest outlines, but too few blocks for the name to become the shapes.

## The journey
| Section | State |
|---|---|
| Home | Name breaks apart over the first screen of scroll |
| Work, Archive | Loose, faint cloud near the right edge |
| Experience | Staircase |
| Proof | Rising bar chart |
| Recognition | Trophy |
| Leadership | Flag |
| About | 3D pixel bust, turning slightly with the mouse |
| Closing | Pieces fall and settle before the footer |

- A shape forms as its section arrives, holds while it is centred, then loosens into the next one.
- Shapes sit in the empty right side of a section. On phones they sit in the space under the heading, smaller and never behind body text.
- When a shape locks in, it plays one small impact frame. It can play again only after the shape has come apart.
- The bust needs a front-facing photo from the owner as a guide. Until then About shows the PY monogram in blocks. The photo itself is not published or committed.

## How it is built
- Shapes are small voxel maps in their own source file. The existing `#scene` canvas draws them as three-tone isometric cubes in ink, paper and cobalt.
- About 1,500 to 2,500 cubes on desktop and fewer on phones, tuned by measurement. The name's fine grains merge into cubes as it breaks apart.
- Each cube's position is calculated from scroll, so nav jumps, direct links, Replay and scrolling back all work. Section positions are measured again after resizing or opening a project row.
- Framer Motion's `useScroll`/spring equivalents smooth the scroll value. The canvas draws the cubes.
- The canvas pauses while the footer covers it. The existing intro and name hover stay as they are.

## Cursor
- A small ink square with a paper outline and cobalt shadow. It becomes corner brackets over links and buttons, and squashes on click.
- The square tracks the mouse exactly; only the shadow and brackets spring, so clicking stays precise.
- Only for a mouse or trackpad. The normal cursor stays in text fields, over the game, with reduced motion, and if the script fails.
- The deploy machine's and globe's demo arrows are hidden, so there are never two cursors.

## Hovers
| Element | Effect |
|---|---|
| Project rows | Halftone strip wipes in and the title slides |
| Text links | Underline thickens to a cobalt bar and the arrow kicks out |
| Buttons | Press into their shadow |
| Deploy, Rollback, Spin | Key rises 2px |
| Drawers | Slide out 4px and the tag turns cobalt |
| Parcel | Small wobble |
| PY logo | The square hops |

Keyboard focus gets the same effects. Archive rows, nav links and Contact already work well and stay as they are.

## Reduced motion
The name stays whole. Finished shapes appear in place, with no travel, impact frame or custom cursor.

## Checks
- Extend `verify.cjs`: shape per section, reversal, direct links, Replay, reduced motion, cursor rules, focus and no overflow at 375 and 1280.
- Measure scroll frame time before and after; the median should stay near the current 13.3 ms.
- Compare captures of every section on desktop and phone, then run the UX audit.

## Order of work
1. Cursor and hovers. 2. Name breaking apart and the cloud. 3. The four section shapes. 4. The About figure, closing fall and impacts. Each is committed and pushed when its checks pass.

## Left to the builder
Voxel art details, timings, cube counts and exact positions.

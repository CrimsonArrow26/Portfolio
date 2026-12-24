# Decisions

## 2026-12-25 - Commit each change to a private GitHub repo
- **Choice:** Git is initialized here and each finished change is committed and pushed to the private `CrimsonArrow26/Portfolio`. Work goes on the `portfolio-work` branch.
- **Replaces:** the earlier instruction to leave Git uninitialized.
- **Reason:** requested by the owner.

## 2026-12-25 - Archive scroll scene without a scroll library
- **Choice:** a sticky section with a small eased animation loop.
- **Alternatives:** Lenis, which both reference sites use, with or without GSAP.
- **Reason:** it needs no new package and stops working when nothing moves. Lenis would smooth the whole page, but needs the owner's approval.

## 2026-12-25 - Which projects go where
- **Choice:** the most complete projects go in Selected work, and ten smaller ones in Archive. Forks are left out.
- **Reason:** descriptions rest on each repo's README or source. Links open the live site where it works, otherwise the code.

# Decisions

## 2026-12-27 - New projects replace old ones, the cabinet keeps ten drawers
- **Choice:** four weak projects left the Archive for newer ones. Private projects are shown without a link. NeuroScope 3D is described without its accuracy figures.
- **Alternatives:** more drawers, or making the private code public.
- **Reason:** the owner asked to replace the weak projects. The project's own notes say its accuracy test may overlap with the data the model was trained on.

## 2026-12-26 - The sound button shows what can be heard
- **Choice:** the button says on only while the browser lets sound play. The saved choice stays "on" and takes effect at the first click, tap or key, or at once where allowed.
- **Alternatives:** showing the saved choice, as before, or a separate "waiting" look.
- **Reason:** the owner saw "on" while the page was silent, and needed two presses to hear anything.

## 2026-12-25 - The page state sits in attributes on html, and the scene sleeps
- **Choice:** `data-ready` and `data-writing` on `<html>` instead of `:has()`, one sheet for many cube pictures, and a scene that asks for frames only while something moves.
- **Alternatives:** fewer cubes, a lower resolution for everyone, or drawing the cubes with WebGL.
- **Reason:** `:has()` on the whole page cost more than the cubes themselves. The look stays the same, and WebGL would be a much larger rewrite.

## 2026-12-25 - Motion is switched without refreshing the page
- **Choice:** the script in the head answers every "less motion?" question of the scripts and styles, and tells them when the answer changes. A press is kept in `py-motion` and wins over the device setting.
- **Alternatives:** a refresh that returns to the same place, which was built first.
- **Reason:** browsers allow sound only after a click, tap or key on the page itself, so a refresh silenced it.

## 2026-12-25 - Endorsements show one at a time, at a fixed height
- **Choice:** all quotes lie in one cell, so the panel is as high as the tallest. No autoplay. Longer quotes use smaller type.
- **Alternatives:** a height that follows each quote, a slider package, or the earlier grid of cards.
- **Reason:** `journey.js` measures the page, so its height must not change with each quote. The owner asked for one large quote at a time.

## 2026-12-25 - Sound effects are public domain recordings in one file
- **Choice:** CC0 recordings from BigSoundBank, cut into one MP3 that is downloaded when sound is turned on. Replaces the sounds made with Web Audio.
- **Alternatives:** keeping the made sounds, a sound library, one file per sound, or free sounds that ask for credit.
- **Reason:** the owner found the made sounds artificial. CC0 needs no credit or account, one MP3 plays in every browser, and visitors who keep sound off download nothing.

## 2026-12-25 - Clients are shown as facts until they write something
- **Choice:** a Clients block with name, company and the work done. Only words sent through the form and approved in the Sheet appear as endorsements.
- **Alternatives:** writing endorsement text for them.
- **Reason:** invented praise under a real person's name would be a fake review.

## 2026-12-25 - Sound is made in the browser and starts off
- **Choice:** Web Audio builds each sound when it is needed, and nothing plays until the visitor presses the sound button.
- **Alternatives:** audio files or a sound library, and sound on from the start.
- **Reason:** no files or packages to load, and each hit can differ a little. Many people open a portfolio at work, and browsers block sound before a click anyway.

## 2026-12-25 - Mail links always open the contact dialog
- **Choice:** the dialog opens at every click and offers copying the address, Gmail or the mail app when the Sheet takes no messages.
- **Alternatives:** leaving plain mail links until the Sheet script is updated, or sending everyone to Gmail.
- **Reason:** a page cannot tell that a mail link did nothing, so the visitor needs to see ways that work. Not everyone uses Gmail.

## 2026-12-25 - Reduced motion stays the visitor's choice
- **Choice:** the device's setting is followed, with a button on the first screen to turn animations on. The choice is remembered.
- **Alternatives:** forcing animations on for everyone, as a reviewer suggested.
- **Reason:** some people turn motion off because it makes them ill. The button gives everyone else the full page in one click.

## 2026-12-25 - Contact form and endorsements in the same Google Sheet
- **Choice:** the Sheet's script stores messages and emails the owner. An endorsement shows only after the owner types yes beside it.
- **Alternatives:** a form service, which needs another account, and showing endorsements at once.
- **Reason:** no new account or key, and nobody can put words on the page without approval. Mail links stay as the fallback.

## 2026-12-25 - What the two Analytics blocks count
- **Choice:** the average language share per repository, and contributions per year.
- **Alternatives:** total code size, and repositories created per year.
- **Reason:** libraries committed in one repository would make Python 60% of the total. Contributions show the work of the year better than the number of new repositories.

## 2026-12-25 - Vercel Analytics through its general entry point
- **Choice:** `inject()` from `@vercel/analytics`, which the owner asked to install.
- **Alternatives:** the Next.js component from Vercel's setup page, and the React component.
- **Reason:** the site is one built file, not a Next.js app, and needs no component for a single call. It is separate from the visitor count on the page, so the two numbers will differ.

## 2026-12-25 - Visitor count in the same Google Sheet
- **Choice:** one number in the Sheet's "Views" tab, raised once per browser. Nothing about the visitor is stored.
- **Alternatives:** a public counter service, and Vercel's own analytics.
- **Reason:** no new account, and the owner can correct the number. Vercel's analytics are for the owner's dashboard, not for showing on the page. The same person on two devices counts twice.

## 2026-12-25 - Shared leaderboard through a Google Sheet
- **Choice:** a Google Sheet with an Apps Script web app that checks and stores scores. The owner chose this.
- **Alternatives:** Supabase (more setup), a file in a GitHub repo (visitors would need a GitHub account), and a Vercel function with storage (ties it to one host).
- **Reason:** no key in the page, works on any host, and the owner can edit or delete rows. Replies can be slow, so the page shows its last known scores first. Fake scores remain possible.

## 2026-12-25 - Game leaderboard kept in the browser for now
- **Choice:** the ten best runs are saved in localStorage, and the board says so ("Top 10 runs in this browser").
- **Alternatives:** a leaderboard shared by all visitors, which needs an online database, its keys and protection against fake scores.
- **Reason:** the site is one static file with no server. The owner has to choose and set up a service before scores can be shared.

## 2026-12-25 - Section titles on a blue block with filled letters
- **Choice:** the blue block, dots and black shadow of the View in 3D button, with solid Bungee in cream behind Bungee Shade.
- **Alternatives:** Shade in cream or black alone on blue, and solid Bungee with a plain shadow. The first two were hard to read and the third lost the centre line.
- **Reason:** Shade has see-through letters. Its spacing is exactly 0.1em wider than solid Bungee, so the two line up.

## 2026-12-25 - Bungee Shade for large type only
- **Choice:** Bungee Shade, with its outline and 3D shadow, for section titles, the footer title and the 632 total. Solid Bungee for project and role titles and smaller numbers.
- **Alternatives:** Bungee Shade on every Bungee text, tried at 36px and hard to read.
- **Reason:** the owner asked for the shaded version. Its thin outlines need large type.

## 2026-12-25 - Bungee for titles and numbers
- **Choice:** Bungee for section, project and role titles and the Analytics numbers. Orbitron stays for the name, splash, menu, buttons, labels and archive list.
- **Alternatives:** Tektur everywhere, Dela Gothic One, or keeping Orbitron.
- **Reason:** the owner wanted a bold font and picked Bungee for the places that suit it. It only has capitals, so it is kept off small text.

## 2026-12-25 - Orbitron for small text too
- **Choice:** Orbitron 700 for labels and small numbers, Arial for sentences, Fraunces for the slogan.
- **Alternatives:** adding the Share Tech Mono package, which the owner found dull.
- **Reason:** it matches the splash and was already installed. It is wide, so sentences stay in Arial.

## 2026-12-25 - Own click impact instead of React Bits ClickSpark
- **Choice:** a small component that draws a miniature of the site's impact frame.
- **Alternatives:** ClickSpark, which draws plain sparks and has to wrap the whole page in one React tree.
- **Reason:** the owner asked for small impacts, and most of this page is plain HTML.

## 2026-12-25 - Commit chart as a flat calendar with a 3D view
- **Choice:** one square per day, the year in two rows, six months on phones, and a button that turns the squares into towers. Shades start at 1, 2, 5 and 12 contributions.
- **Alternatives:** only 3D towers, a diagonal strip, one building per month; GitHub's own shades.
- **Reason:** the owner chose it. GitHub scales shades to the busiest day, which left 93 of 107 active days in the palest one.

## 2026-12-25 - Daily chart update through GitHub Actions
- **Choice:** a scheduled job fetches the public activity, rebuilds the page and commits both files.
- **Alternatives:** fetching in the visitor's browser. GitHub's calendar page does not allow that.
- **Reason:** it needs no server or key. Visitors see updates once the site is hosted from the repo.

## 2026-12-25 - React Bits components copied in
- **Choice:** CountUp and DecryptedText are copied unchanged, with their notice.
- **Reason:** they use the installed motion package, so nothing new is added. The licence allows use in a site but not resale of the components.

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

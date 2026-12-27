# PY Portfolio — Progress Log

## 2026-12-27 08:16 - Bharat Donation instead of NMIET Appraisal
- **Asked:** Remove NMIET Appraisal for now and add something else.
- **Changed:** `components/ui/archive-cabinet.tsx`: Bharat Donation takes its place in the Archive, with a gift made of cubes. Rebuilt `py-splash-v5.html`.
- **Checked:** Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32), `verify-sound.cjs` and `verify-journey.cjs` passed. Looked at 1280 and 768; no sideways scroll at 1280, 1024, 768 and 375.
- **Problems:** Course Compass was considered, but the address in its repository shows a different, degree-planning app.

## 2026-12-27 08:07 - Newest works in, weak archive projects out
- **Asked:** Add the newest works to the site and replace the useless projects with them.
- **Changed:** `splash.template.html`: Agent Hub leads Selected work; CarexAi moved to the Archive. `components/ui/archive-cabinet.tsx`: NeuroScope 3D, Peak Lyrics, NMIET Appraisal and CarexAi replace Avasar, CustomCovers, TechRental and Polaroider; a project with private code is marked Private and is no link. `archive-cabinet.css`: below 1024 the text sits under the name, because long names ran into it. `cursor.tsx`: no brackets on rows that are not links. `recognition.tsx` and `.css`: four more events, and a list of three open source pull requests in review. `verify.cjs`: new counts, and a check that no project name runs into its text, also at 768. `HANDOFF.md`, `decisions.md`. Rebuilt `py-splash-v5.html`.
- **Checked:** Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32), `verify-sound.cjs` and `verify-journey.cjs` passed. Looked at 1280, 1024, 768 and 375; no sideways scroll.
- **Next:** Update the pull request list when one is merged or closed. The resume does not list these works yet.

## 2026-12-26 20:21 - One press on the sound button is enough
- **Asked:** The sound button shows sound on, but nothing is heard until it is pressed twice. Fix it and push.
- **Changed:** `sound.js`: after a refresh a remembered "on" was shown while the browser still held sound back, and the first press on the button woke the sound and muted it at once. The button now says on only while sound can play, and a press while it is silent always turns sound on. Remembered sound also starts by itself where the browser allows it. `verify-sound.cjs`: new checks for the first press by mouse and by keyboard after a refresh, and for a browser that allows sound without a click; the check after a refresh now expects the button to say off until sound can play. `HANDOFF.md`, `decisions.md`. Rebuilt `py-splash-v5.html`.
- **Checked:** The fault was reproduced on the old build (first press muted, second gave sound) and is gone on the new one. Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32), `verify-sound.cjs` and `verify-journey.cjs` passed. No sideways scroll at 1280, 1024, 768 and 375.
- **Problems:** Browsers usually block sound until the first click, tap or key, and scrolling does not count. A page cannot get around that, so after a refresh the button may say off until then. Not heard through real speakers.

## 2026-12-25 16:16 - Scrolling lags much less on slow computers
- **Asked:** The particles make the website lag a bit; optimize them.
- **Changed:** `splash.template.html`, `contact-form.css`, `contact-form.tsx`: three `:has()` rules on the whole page made the browser restyle about 2400 elements at every change. They now look at `data-ready` and `data-writing` on `<html>`. `journey.js`: the pictures of the cubes share large sheets instead of one bitmap each. `splash.template.html`, `smooth-scroll.js`, `journey.js`: the scene sleeps while nothing moves, behind the footer and with motion off, and the drifting background is redrawn by the clock, not by the frame. `footer-runtime.js`: the footer dust, which the light theme hides, is no longer drawn. `verify.cjs`: new checks for the page at rest and for an early Escape. `verify-contact.cjs`: checks the page lock behind the dialog. `verify-journey.cjs`: no longer reaches the real Sheet. `HANDOFF.md`, `CLAUDE.md`: speed notes.
- **Checked:** Real Chrome window, RTX 3050 laptop, 1500 px a second. 1920x1080 with the processor slowed 4 times, 3 runs each: median frame 40 to 80 ms before, 13 to 27 ms after; 95% within 120 to 147 ms before, 53 to 67 ms after; frames over 33 ms 51 to 86% before, 14 to 36% after. At full speed: 13.3 ms median and 13.5 to 13.6 ms at 95% before and after (Chrome runs at 75 Hz here), with 6.5 to 8.2 ms of work a frame before and 5.1 to 5.9 after. Settled screenshots at 1280, 1024, 768 and 375 match. Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32), `verify-sound.cjs` and `verify-journey.cjs` passed.
- **Problems:** The first version of the sleeping scene threw an error when Escape was pressed before the fonts had loaded; `verify-sound.cjs` caught it, and it is fixed. Drawing only the moving archive drawers gave no measurable gain and was left out. With the slowdown the scroll still misses 16.7 ms at 95%. At rest the page still works 35 to 50 ms a second, before 41 to 63.
- **Next:** Not tested on a real phone, a really slow computer, Safari or a 144 Hz screen.

## 2026-12-25 15:42 - Handoff updated and CLAUDE.md added
- **Asked:** Update the handoff and Claude files.
- **Changed:** `HANDOFF.md`: brought up to date with the code at c4abea6 (live site, daily chart, fonts, files, sections, features, open items). New `CLAUDE.md`: commands, checks, layout, rules that are easy to break, look, Git and the way agents share the folder.
- **Checked:** Only `npm run build` was run, and `py-splash-v5.html` stayed byte for byte the same. The type check and the check scripts were not run, as only documents changed and frame times were being measured.
- **Problems:** `verify-journey.cjs` does not block `https://script.google.com`, so it can read from the real Sheet. No scheduled run of the daily chart had been seen.
- **Next:** The particle smoothing is still in progress; update that line in `HANDOFF.md` when it is done.

## 2026-12-25 15:08 - Contact dialog no longer pulls focus back, and binary files are safe in Git
- **Asked:** Find the real cause of the check that sometimes failed with "focus did not return to link 2", and stop Git from treating the resume as text.
- **Changed:** `components/ui/contact-form.tsx`: the dialog put focus on its link when the browser's close event arrived, a moment after closing. If the next link already had focus, it was pulled back. The link now gets focus before the dialog opens, and the browser returns it at once by itself. `verify-contact.cjs`: a new check holds that event back and moves on first, for Escape, Close and a click outside. New `.gitattributes` marks PDF, MP3, PNG, JPG and ICO files as binary. Rebuilt `py-splash-v5.html`.
- **Checked:** The new check fails on the page from before and passes now. The part that used to fail passed 82 of 82 runs. Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-sound.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32) and `verify-journey.cjs` passed. The resume's checksum is unchanged in the folder.
- **Problems:** The old failure did not come back by itself in over 300 runs on the old page, so the cause was shown by delaying the event on purpose. It fits: only the link opened by keyboard right after another closing could fail.

## 2026-12-25 15:04 - Motion button for every visitor
- **Asked:** A motion toggle: turned off, everything is already built instead of made from particles. Then: sound was gone after turning motion off and on again.
- **Changed:** `splash.template.html`: a Motion button beside the sound button, in place of "Turn on animations". The page's one answer to "less motion?" can now change while it is open, by the button or the device. "Replay intro" is hidden with motion off. `components/ui/use-still.ts` (new), `deploy-pipeline.tsx`, `desk-globe.tsx`, `github-activity.tsx`, `archive-cabinet.tsx`, `click-impact.tsx`, `decrypted-text.tsx`, `count-up.tsx`, `footer-runtime.js`, `smooth-scroll.js`: follow that change at once. `verify.cjs`, `verify-journey.cjs`, `verify-sound.cjs`: new checks. Rebuilt `py-splash-v5.html`.
- **Checked:** Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `verify-sound.cjs`, `leaderboard/test.cjs` (32) and `verify-journey.cjs` passed. Viewed every section with motion off at 1280 and 375.
- **Problems:** The first version refreshed the page on each press. A new page may not make sound before a click, key or tap, and scrolling is none of these, so sound stayed silent while its button said on. It was reproduced, and the page is no longer refreshed. After an ordinary refresh the first click still only wakes the sound. From 1024 pixels wide the archive is shorter with motion off, because it then has no long scroll through the drawers; all other sections keep their height.

## 2026-12-25 14:51 - Resume published
- **Asked:** Use the owner's new resume PDF for the Resume button.
- **Changed:** `public/Prathamesh-Yewale-Resume.pdf` (new, one page). The Resume button now shows in the bar. Rebuilt `py-splash-v5.html`.
- **Checked:** Read the PDF's text and links. Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `verify-sound.cjs`, `leaderboard/test.cjs` (32) and `verify-journey.cjs` passed.
- **Problems:** The PDF holds contact details that anyone can now read; the owner was told. It does not mention SUNHACKS, Kurukshetra or the Oracle certificate, which the page shows.

## 2026-12-25 14:48 - Endorsements slider, waiting for real words
- **Asked:** Endorsements instead of "Clients", like the owner's two screenshots: one large quote at a time with a counter, arrows and a progress line.
- **Changed:** `components/ui/endorsements.tsx` and `.css`: a slider with large italic quotes, initials, name, project, counter, two arrow buttons and a blue progress line. Arrow keys and swiping work too. Quotes come from `QUOTES` in the code and from the Sheet, without duplicates. The Clients cards show only while there are no quotes. `verify-contact.cjs`: checks none, one and several quotes, buttons, keys, swipes, an unchanged height, the longest text at 375 and that neither client is quoted. Rebuilt `py-splash-v5.html`.
- **Checked:** Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-sound.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32) and `verify-journey.cjs` passed. `verify-journey.cjs` also passed on a trial page with two made-up quotes, which was not kept. Viewed with made-up quotes at 1280, 1024, 768 and 375.
- **Problems:** The live page still says Clients, because `QUOTES` is empty: nobody has sent words yet. One older check in `verify-contact.cjs`, "focus did not return to link 2" with a dead network, fails now and then: 2 of 12 runs on the page from before this change, 3 of 12 after. It was left as it is. One very long quote makes the panel that high for every quote.
- **Next:** When a client sends words, add them to `QUOTES`, raise `PASSED_ON` in `verify-contact.cjs` to the number of quotes there, build, check and push.

## 2026-12-25 14:41 - Real recordings instead of made sounds, and archive drawers
- **Asked:** The sounds feel too artificial: use public sound effects, make the particles sound like particles and impacts like impacts, and add sounds for the archive drawers opening and closing.
- **Changed:** New `public/sfx/sfx.mp3` (118 KB, 19 cuts from 12 recordings) and `public/sfx/SOURCES.txt` with each title, author, page and licence, all CC0. `sound.js` plays them: door slams for the splash, closing books for landings, dry punches for clicks, Lego bricks pouring and clicking into place for the cubes, a metal drawer for the archive. The file is downloaded only once sound is on. `archive-cabinet.tsx`: a drawer that opens or shuts makes its sound, with a limit for fast scrolling. On phones the sound button and visitor count step aside while scrolling down (`splash.template.html`, `sound.js`). `dev.cjs` and `vercel.json` now serve folders inside `public`. `verify-sound.cjs` checks all of this. Rebuilt `py-splash-v5.html`.
- **Checked:** Type check, build, `verify-sound.cjs`, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32) and `verify-journey.cjs` passed. Measured without speakers: a click peaks near -16 dBFS, drawers -17, a flight -14, landings -11, the splash -10, and everything at once -10. Viewed at 1280, 1024, 768 and 375.
- **Problems:** Nobody has listened to it yet. Safari was not tested. A preview server started before this change must be restarted to serve the sound file.
- **Next:** Owner to listen and say what should be louder, softer or swapped.

## 2026-12-25 14:34 - Clients block and a smaller endorsement invitation
- **Asked:** Make "Worked with me?" just small enough to notice, and add endorsements from Ronit Gadiya (renewsolar.co.in) and Chirag Gadiya, owner of CoZeo. Nice and minimal.
- **Changed:** `components/ui/endorsements.tsx` and `.css`: two client cards in Analytics, always shown, each with a name, company, one line and a link. The invitation is one line of text with a link instead of a blue box, still shown only when the Sheet script takes endorsements. The Endorsements heading shows only when there are approved quotes. `verify-contact.cjs`: checks the clients with a new, old and unreachable script, that no quotes appear by themselves, that the page does not move when an answer without quotes arrives, and the size of the invitation. Rebuilt `py-splash-v5.html`.
- **Checked:** Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-sound.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32) and `verify-journey.cjs` passed. Viewed at 1280, 1024, 768 and 375.
- **Problems:** There are no real endorsements yet: neither client has sent words, so the cards state only facts about the work.
- **Next:** Owner to update the Sheet script, then ask both clients to use "Write an endorsement". Approved words appear by themselves.

## 2026-12-25 14:29 - Reduced motion reviewed, waiting game stands still on a calm page
- **Asked:** Look into "force reduced motion": what it is, why it exists and what the site should do.
- **Changed:** `footer-runtime.js`: the dino game's scenery no longer drifts before anyone plays, when the visitor's device asks for less motion. `verify.cjs`: checks that it stands still on a calm page and drifts once animations are turned on. Rebuilt `py-splash-v5.html`.
- **Checked:** Compared three states in Chrome at 1280: less motion asked for, animations turned on with the button, and normal. With the button on, every animation matched the normal page. On the calm page only the waiting game moved. Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32), `verify-sound.cjs` and `verify-journey.cjs` passed. The game was viewed at 1280, 1024, 768 and 375.
- **Problems:** If the device setting changes while the page is open, the scene follows only after a refresh. On a calm page the sound button plays its one confirming sound and then stays quiet, because the sounds belong to the animations.

## 2026-12-25 14:23 - Sound effects with an on/off button
- **Asked:** Sound effects for the impact frames and the particles, with a button to turn sound on and off.
- **Changed:** New `sound.js` makes every sound with Web Audio: a thump and ink crack for impacts, wooden ticks while cubes fly. `splash.template.html`: the `#sound` button in the bottom right corner with the visitor count now to its left, and the splash landing's sound. Small calls added in `journey.js`, `click-impact.tsx`, `archive-cabinet.tsx` and `footer-runtime.js` (game crash and shield). `reveal.jsx` loads it. New `verify-sound.cjs`. Rebuilt `py-splash-v5.html`. Sound starts off and the choice is remembered.
- **Checked:** Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32), `verify-journey.cjs` and `verify-sound.cjs` passed. Measured without speakers: a click peaks near -19 dBFS, the splash near -11, and 70 impacts over two flights near -10. Viewed at 1280, 1024, 768 and 375.
- **Problems:** Nobody has listened to it yet; only levels and lengths were measured. On phones the button passes over the right edge of the page while scrolling, as the visitor count does.
- **Next:** Owner to listen and say if anything should be louder, softer or gone. `START_ON` at the top of `sound.js` makes On the default.

## 2026-12-25 14:11 - Resume button, waiting for its file
- **Asked:** A Resume button in the navbar that downloads the resume. The owner will send a newer PDF and does not want an older one published.
- **Changed:** `splash.template.html`: a cream Resume button beside Contact, and inside the opened menu below 520px. With it in the bar the links sit closer together, so the full menu still fits from 1200px. `build.cjs`: leaves the button out until `public/Prathamesh-Yewale-Resume.pdf` exists. `dev.cjs` serves PDFs. `cursor.tsx` and `reveal.jsx`: the cursor outline and the moving arrow work on it. `verify.cjs`: builds the bar with and without the file, checks both at 12 widths from 320 to 1920, and downloads a stand-in file.
- **Checked:** Type check, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32) and `verify-journey.cjs` passed. `verify.cjs` and `verify-contact.cjs` also passed on a page built with the button. Without the file the bar measures the same as before. Viewed from 320 to 1920.
- **Problems:** The button is not on the live site yet, because there is no file. A preview server started before this change does not serve PDFs until it is restarted.
- **Next:** Owner to send the PDF. Save it as `public/Prathamesh-Yewale-Resume.pdf` (exact name), run `npm run build` and the checks, commit both files and push. Anyone can open it, so check it for a phone number first.

## 2026-12-25 14:06 - Mail links work for every visitor
- **Asked:** Find out why the mail links do nothing, and make contact work.
- **Changed:** `components/ui/contact-form.tsx` and `.css`: every mail link now opens the contact dialog. While the Sheet script cannot take messages, or cannot be reached, it shows the address with Copy address, Open in Gmail and Open mail app; otherwise it shows the form as before. An answer that arrives late waits for the next opening. `verify-contact.cjs`: checks for the old script, a dead network, a late answer and no JavaScript replace the check that mail links are left alone. Rebuilt `py-splash-v5.html`.
- **Checked:** Before the change, nothing on the page blocked the four mail links; the owner's Windows hands them to Brave. Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32) and `verify-journey.cjs` passed. Viewed at 1280, 1024, 768 and 375. The Gmail address was checked, but no mail was written or sent with it.
- **Problems:** Without JavaScript the Contact link in the menu is hidden, as before; the other three mail links show and work.
- **Next:** Owner to update the Sheet script so the form appears.

## 2026-12-25 14:04 - Navbar initials in Bungee
- **Asked:** Use Bungee for the PY logo in the navbar.
- **Changed:** `splash.template.html`: the navbar `.brand` uses `var(--title)` at weight 400; gap, letter spacing and the blue square's bottom margin retuned so the square sits on the letters' baseline. `verify.cjs`: checks the face, weight and baseline. Rebuilt `py-splash-v5.html`. The hero initials and splash are unchanged.
- **Checked:** Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` and `verify-journey.cjs` passed. Zoomed screenshots at 1280, 1024, 768 and 375: square on the baseline, bar height unchanged (61px, 53px on phones).

## 2026-12-25 14:01 - Larger hackathon names under "Also took part in"
- **Asked:** Bigger and wider hackathon names in the list below "Also took part in".
- **Changed:** `components/ui/recognition.css`: the names now use Bungee at 18 to 20px (was 15px Arial), still smaller than the four main entries; the line under each is 16px and the blue label 22px. `verify.cjs` checks the face and the size order. Rebuilt `py-splash-v5.html`.
- **Checked:** Type check, build, `verify.cjs`, `verify-scores.cjs`, `verify-contact.cjs`, `leaderboard/test.cjs` (32) and `verify-journey.cjs` passed. Viewed at 1280, 1024, 768, 375 and 320; no name spills out.

## 2026-12-25 13:47 - Analytics blocks, recognition, certifications, endorsements, contact form, animation switch
- **Asked:** Two chart blocks in Analytics in the site's own style, replaying each time they come into view. Hackathon results from the owner's certificates, with certifications below. Changes from a friend's review: animations for visitors whose device asks for less motion, endorsements beside the GitHub numbers, and a contact form because the mail link did nothing for them. Use parallel agents.
- **Changed:** `github-activity.*`: "Language mix" and "Contributions per year", section renamed Analytics. New `recognition.*`: results, "Also took part in" and Certifications. New `contact-form.*` and `endorsements.*`; `leaderboard/Code.gs` stores messages and endorsements in their own tabs, emails the owner and gives out only approved endorsements. `splash.template.html`: a "Turn on animations" button shown only when the device asks for less motion, and the menu now folds below 1200px.
- **Checked:** Type check, `verify.cjs`, `verify-scores.cjs`, `verify-journey.cjs` (86), `leaderboard/test.cjs` (32) and the new `verify-contact.cjs` passed. Viewed at 1280, 1024, 768 and 375. The form was tested only against a pretend Sheet.
- **Problems:** Contact was cut off the right edge of the menu at 768 to 900px, also before this change; fixed. The certifications first appeared empty for a moment, which made anything measured then 600px short; fixed. The fast scroll check now times from the end of the scroll, because the longer page takes longer to scroll. The SUNHACKS and Kurukshetra placings come from the owner; the certificates do not show them.
- **Next:** Owner to update the Sheet script (steps at the top of `Code.gs`). Until then the contact links stay mail links and endorsements stay hidden. Check that a scheduled chart update appears.

## 2026-12-25 13:16 - Splash initials as the link preview image
- **Asked:** Show the PY initials from the splash animation in the link preview instead of the first screen.
- **Changed:** New `public/share-py.jpg` (1200x630, 120 KB), a frame of the real splash with the name and site address added. It replaces `share.jpg`; the new file name makes sites that saved the old image fetch this one. `splash.template.html`: image address and description, and the visitor count now stays hidden until the splash ends.
- **Checked:** Type check, `verify.cjs`, `verify-scores.cjs` and `verify-journey.cjs` (86) passed.
- **Next:** Check that a scheduled chart update appears and goes live. Owner to delete the "1E5 TEST" row in the Sheet.

## 2026-12-25 13:09 - Full icon set and Vercel Analytics
- **Asked:** Add a favicon and the related files, and set up Vercel Analytics. The owner deployed the new Sheet script.
- **Changed:** New `public/` folder, copied to the live site by `vercel.json`: favicon.ico, favicon.svg, an iPhone icon, 192 and 512 icons, a web manifest, and `share.jpg` moved from the root. `splash.template.html` links them. `reveal.jsx` starts `@vercel/analytics` on https pages only. `dev.cjs` serves the icons in the preview. `verify.cjs` and `verify-journey.cjs` accept a missing icon only if the file is in `public/`, because a page opened as a file cannot reach it.
- **Checked:** Type check, `verify.cjs`, `verify-scores.cjs` and `verify-journey.cjs` (86) passed. On the live site the visitor count showed 2 (one is this test) and a refresh did not raise it.
- **Next:** Check that a scheduled chart update appears and goes live. Owner to delete the "1E5 TEST" row in the Sheet.

## 2026-12-25 13:03 - Link preview, page icon and visitor count
- **Asked:** Metadata and an image for the shared link (https://prathameshyewale.vercel.app/), and a live count of visitors in the bottom right. The owner made the repo public.
- **Changed:** `splash.template.html`: description, canonical address, link preview tags, page icon and the visitor count; the first screen's buttons, the location label and the end of the footer moved up to leave it room. New `share.jpg` (1200x630, 77 KB), published through `vercel.json`. `footer-runtime.js`: counts one visit per browser on the live site only, and refreshes the number every minute. `leaderboard/Code.gs`: keeps the count in a "Views" tab. Tests added in `leaderboard/test.cjs` and `verify-scores.cjs`.
- **Checked:** Type check, `verify.cjs`, `verify-scores.cjs`, `leaderboard/test.cjs` (20) and `verify-journey.cjs` (86) passed. Viewed at 1280, 900 and 375. Files and history were searched for keys before the repo went public; none found.
- **Problems:** The count stays hidden until the owner puts the new script in the Sheet and deploys it as a new version.
- **Next:** Owner to update the script. Check that a scheduled chart update appears and goes live.

## 2026-12-25 12:52 - Shared leaderboard connected, Vercel settings, total contributions as a row
- **Asked:** Connect the owner's Google Sheet. Deploy on Vercel from GitHub. A divider between this year's and total contributions, with the total in the same style as the three facts below it.
- **Changed:** `splash.template.html`: `data-scores` holds the Sheet's web app address. New `vercel.json`: builds the page and publishes only it, as `dist/index.html`. `github-activity.tsx` and `.css`: total contributions is the first fact row. `verify-journey.cjs`: names the text it finds under a shape, and skips hidden copies for screen readers.
- **Checked:** A test score saved through the page into the real Sheet took 4.9 s and loaded back in 2.4 s. The Vercel build command was run here and gave the same page. Type check, `verify.cjs` and `verify-scores.cjs` passed; `verify-journey.cjs` passed 86 twice after the fix. Viewed at 1280 and 375.
- **Problems:** The occasional "activity clears #analytics text" failure was a false alarm: the check counted the hidden copy that the big number keeps for screen readers while it rolls. Vercel's documentation says a free plan does not deploy a private repo's commits by anyone but the owner, so the bot's daily chart commits would wait for the owner's next push.
- **Next:** Owner to import the repo in Vercel and delete the "1E5 TEST" row in the Sheet. Settle how the daily chart reaches the live site. Check that a scheduled chart update appears.

## 2026-12-25 12:29 - Livelier name block, this year and total contributions, Google Sheet leaderboard ready to connect
- **Asked:** Make the name and save blocks less dull. Show contributions for the current year with the total just below. Use a Google Sheet for the shared leaderboard. Use parallel agents.
- **Changed:** `splash.template.html`: the name field is a blue block with dots, black shadow and Bungee; the Leaderboard button has an icon; names on the board use Bungee. `footer-runtime.js`: loads and saves scores through the address in `data-scores`, with messages for loading, saving, a passed score and no connection. While that address is empty, scores stay in the browser. New `leaderboard/Code.gs` (script for the Sheet), `leaderboard/test.cjs` and `verify-scores.cjs`. `github-activity.cjs`, `.json`, `.tsx` and `.css`: 654 in 2026 and 866 since 2025; the chart still shows the last year. `verify.cjs` always tests with an empty address, so test runs never reach a real Sheet.
- **Checked:** Type check and build passed. `verify.cjs` passed twice, `verify-scores.cjs` passed at 1280 and 375, `leaderboard/test.cjs` passed 18, `verify-journey.cjs` passed 86. Yearly counts match GitHub's own headings. Viewed at 1280, 800, 375 and 320.
- **Problems:** `verify.cjs` found that a refresh could land about 400px off, because sections above grew after the splash ended. The page now holds its place for up to two seconds unless the visitor moves. The script has only run against stand-ins for Google's services, never in a real Sheet.
- **Next:** Owner to create and deploy the Sheet and send its /exec address; then set `data-scores`, build and test for real. Check that a scheduled chart update appears.

## 2026-12-25 12:18 - Address follows the scroll, clearer crash screen, second daily update
- **Asked:** A better background for "built?" in the footer title. Check that GitHub updates the commit chart daily. The address should change while scrolling, and a refresh should return to the same section. A white layer over the game after a crash. Find something simpler than Supabase for a shared leaderboard, using agents.
- **Changed:** `splash.template.html`: "built?" has the blue block and cream letters of the section titles; the address follows the scroll (plain at the top, so new visitors still see the splash) and a refresh returns to the same spot. `footer-runtime.js`: an 85% white layer behind the score, name field and buttons. `.github/workflows/github-activity.yml`: runs at 06:47 and 13:17 India time instead of once at 07:00. `verify.cjs`: tests the address and refresh.
- **Checked:** Build and type check passed, `verify.cjs` passed, `verify-journey.cjs` passed with 86 checks. Address and refresh tried in every menu section at 1280 and 375. The update job was started by hand and saved a new chart (2cd9123). Two agents researched the leaderboard; nothing was built from it.
- **Problems:** The automatic 07:00 run did not happen on 2026-12-25; both runs so far were started by hand. The cause is not known, and no scheduled run has been seen yet. A refresh at the very bottom lands slightly higher (about 260px on a phone).
- **Next:** Check that a scheduled run appears. Owner to choose the shared leaderboard (Google Sheet recommended).

## 2026-12-25 12:12 - Leaderboard in the dino game
- **Asked:** After a crash, a button to see a leaderboard. A top 10 score can be saved with a name. Show it as 2 rows of 5.
- **Changed:** `splash.template.html` and `footer-runtime.js`: name field, Leaderboard button and board over the game. Phones show two columns of five. Only a new window width restarts the game now, because opening a phone keyboard used to count as a resize and would have wiped the score. `verify.cjs`: covers saving, an empty name, a phone keyboard opening, the fit and playing again.
- **Checked:** Build and type check passed, `verify.cjs` passed, `verify-journey.cjs` passed with 86 checks. Viewed at 1280, 800, 375 and 320 with nine saved runs.
- **Problems:** One `verify-journey.cjs` run failed "activity clears #analytics text" while other browser jobs were running; three runs alone passed. Probably timing under load, not proven. Scores are saved per browser, so visitors do not see each other. At 320 a ten-letter name is cut short.
- **Next:** Owner to decide on a shared leaderboard. Phone-style menu for 768 to 1023 (offered), Recognition content, lighter scrolling on weak devices, UX audit, About portrait.

## 2026-12-25 12:05 - Titles stay white while they decode
- **Asked:** Titles turned all blue while unscrambling; fix that and slow the animation a little.
- **Changed:** `decrypted-text.tsx` exposes each letter to CSS, and `splash.template.html` draws the cream fill per letter instead of once behind the whole title. Decoding runs at 65 ms per letter instead of 35, and 40 instead of 20 for section numbers.
- **Checked:** Build and type check passed, `verify.cjs` passed, `verify-journey.cjs` passed with 86 checks. Captured two titles before, during and after decoding at 1280, and the titles at 375.
- **Problems:** The all-blue moment came from hiding the fill until the last letter settled.
- **Next:** Phone-style menu for 768 to 1023 (offered), Recognition content from the owner, lighter scrolling on weak devices, UX audit, About portrait.

## 2026-12-25 11:55 - Titles decode later
- **Asked:** Start the title decoding when the title is 20 to 30% into the screen, not as soon as it appears. Keep 632 as it is.
- **Changed:** `decrypted-text.tsx`: new `viewMargin` setting. `decoded.tsx`: waits until a title or section number is a fifth of the way up the screen.
- **Checked:** Build and type check passed, `verify.cjs` passed, `verify-journey.cjs` passed with 86 checks. Scrolled the page at 1280 and 375 and recorded where each title starts and that none stays scrambled.
- **Next:** Phone-style menu for 768 to 1023 (offered), Recognition content from the owner, lighter scrolling on weak devices, UX audit, About portrait.

## 2026-12-25 11:51 - Blue blocks behind section titles
- **Asked:** Give the titles a background like View in 3D, or a colour scheme, so they are easier to see.
- **Changed:** `splash.template.html`: blue block and cream letter fill for section titles, cream fill for the footer title, slightly smaller About title. `decoded.tsx`, `reveal.jsx`, `archive-cabinet` and `github-activity`: the fill layer and spacing. The About title now decodes like the others.
- **Checked:** Build and type check passed, `verify.cjs` passed, `verify-journey.cjs` passed with 86 checks. Eight sections viewed at 1280 and 375, About also at 768 and 1920.
- **Problems:** The first version ran into the PY figure in About and overflowed on phones by 7px; both fixed. The About text ran under the figure at 768; fixed too.
- **Next:** Recognition content from the owner, lighter scrolling on weak devices, UX audit, About portrait.

## 2026-12-25 11:45 - Bungee Shade titles and language percentages
- **Asked:** Show What I build with in percentages, and use the Bungee with a centre line and shadow.
- **Changed:** Added `@fontsource/bungee-shade`; `build.cjs` accepts font names with a space. Large titles and 632 use it through `--shade`. `github-activity.tsx` shows each language as a share of the public repositories. On phones the section number sits above its title and the percentages have a wider column.
- **Checked:** Build and type check passed, `verify.cjs` passed, `verify-journey.cjs` passed with 86 checks. Viewed at 1280 and 375.
- **Problems:** Making the phone sections `position:relative` hid the trophy and flag, because `journey.js` measures `offsetTop` from the page. The tests did not catch it; the screenshots did. Fixed by using normal layout.
- **Next:** Recognition content from the owner, lighter scrolling on weak devices, UX audit, About portrait.

## 2026-12-25 11:40 - Bungee for titles and numbers
- **Asked:** Use Bungee only where it suits, like numbers and titles.
- **Changed:** Added `@fontsource/bungee`, embedded by `build.cjs`. `splash.template.html` and `github-activity.css` use it through a new `--title` token. The Recognition label no longer breaks onto two lines on phones.
- **Checked:** Build and type check passed, `verify.cjs` passed, `verify-journey.cjs` passed with 86 checks. Seven sections viewed at 1280 and 375, with no overflow.
- **Next:** Recognition content from the owner, lighter scrolling on weak devices, UX audit, About portrait.

## 2026-12-25 11:38 - Blue View in 3D button
- **Asked:** Give the View in 3D button a blue background like the Contact button.
- **Changed:** `components/ui/github-activity.css`: blue fill, black hard shadow and dots behind it. Hover and focus swap to black with a blue shadow.
- **Checked:** Build and type check passed, `verify.cjs` passed, `verify-journey.cjs` passed with 86 checks. Viewed at 1280 (rest and hover) and 375 (rest).
- **Next:** Owner to pick a bold font. Recognition content from the owner, lighter scrolling on weak devices, UX audit, About portrait.

## 2026-12-25 05:49 - Splash font for all small text
- **Asked:** A better font than Share Tech Mono: the one from the splash.
- **Changed:** `build.cjs` embeds Orbitron 700. `splash.template.html`, four component stylesheets and `footer-runtime.js` use it for the menu, buttons, labels, splash read-outs and game. The menu spacing adapts to the width, and the game's top row is shorter on narrow screens.
- **Checked:** Build and type check passed, `verify.cjs` passed, `verify-journey.cjs` passed with 86 checks. The menu fits at eight widths from 1024 to 1920.
- **Problems:** The menu still does not fit between 768 and 1023. The lettering drawn on the machine and cabinet keeps its monospace font.
- **Next:** Recognition content from the owner, lighter scrolling on weak devices, UX audit, About portrait.

## 2026-12-25 05:43 - Mentor role in Leadership
- **Asked:** Add Mentor in Google Developer Groups On Campus.
- **Changed:** `splash.template.html`: the role, below App Development Lead. `verify.cjs`: expects four roles.
- **Checked:** Build, type check, `verify.cjs` and `verify-journey.cjs` passed.

## 2026-12-25 05:33 - Experience, Leadership, clearer Analytics, click impacts
- **Asked:** Fill Experience and Leadership. Square blocks in the 3D chart. Less but more meaningful data, bolder type, less empty space, no weekday chart, no live-site count, with sarthakpatil.vercel.app as reference. Click sparks as small impacts.
- **Changed:** `splash.template.html`: roles in both sections, small mono text in bold. `journey.js`: room for the shape above the roles on phones. `reveal.jsx`: roles fade in. `activity-chart.ts`: cube fronts are square, towers at most five cubes. `github-activity.tsx/.css`: total, three facts and one language bar. `click-impact.tsx/.css` (new). `verify.cjs`: checks for the roles, their links and the click impact.
- **Checked:** Build and type check passed, `verify.cjs` passed, `verify-journey.cjs` passed with 86 checks. Viewed at 375, 800, 1280 and 1920.
- **Problems:** The build has never included the Share Tech Mono font, so small text uses each visitor's own monospace font. Including it needs a new package. No UX audit yet, not tested on a real phone.
- **Next:** Recognition content, lighter scrolling on weak devices, UX audit, About portrait later.

## 2026-12-25 05:26 - Correction about ClickSpark
- **Problems:** The entry below is wrong about ClickSpark: it draws only while sparks are visible. It is simply not added yet, and is open for the owner to decide.

## 2026-12-25 05:26 - Section titles decode into place
- **Asked:** Use React Bits for typography.
- **Changed:** `components/ui/decoded.tsx`, `decoded.css` (new), `reveal.jsx`, `archive-cabinet.tsx`, `github-activity.tsx/.css`: section titles and their small labels use DecryptedText once, when they come into view.
- **Checked:** Build, type check, `verify.cjs` and `verify-journey.cjs` passed. Title heights do not change; reduced motion shows plain text. The daily chart job was run once on GitHub and passed, with nothing new to save, so its commit step has not been exercised yet.
- **Problems:** ClickSpark left out: it redraws constantly, which works against weak devices.
- **Next:** Lighter scrolling on weak devices, UX audit, About portrait later.

## 2026-12-25 05:24 - GitHub analytics, 2D and 3D commit chart, calmer particles, city
- **Asked:** Smooth, slow particle builds that are light on weak devices. Something new in Selected work instead of the machine. A city at the end. GitHub activity made of particles, as a GitHub-like 2D calendar with a 3D view, more data and short divider lines, lighter blues, clearer lettering, updated daily. Impact frame no longer squashed. React Bits for typography. Open the preview on a phone.
- **Changed:** `journey.js`, `smooth-scroll.js` (new), `shapes.js`, `splash.template.html`, `reveal.jsx`, `deploy-pipeline.css`, `archive-cabinet.tsx`: builds run on a clock, wheel glide, quality levels, laptop, city, machine stays in the hero (Opus and Sonnet agents). `activity-chart.ts`, `github-activity.tsx/.css/.json/.cjs` (new): calendar, 3D towers, streaks, repositories, languages, weekdays. `count-up.tsx`, `decrypted-text.tsx` (new, React Bits). `.github/workflows/github-activity.yml` (new): daily update. `dev.cjs`: reachable from the same Wi-Fi. `verify.cjs`, `verify-journey.cjs`: new checks.
- **Checked:** Build, type check and `verify.cjs` passed; `verify-journey.cjs` passed twice, 86 checks each. Splash and Replay play. Viewed at 375, 800, 1280 and 1920.
- **Problems:** A re-measure could blank the shape for one frame; fixed. With the processor throttled 4 to 6 times, idle cost fell a lot, but scrolling has more slow frames than before (p95 93 ms against 53 at 4x, noisy between runs). Not tested on a real phone or weak computer. No UX audit yet.
- **Next:** Run the daily job once, React Bits on the other headings, lighter scrolling on weak devices, About portrait later.

## 2026-12-25 04:29 - Particle journey, first complete version, and CoZeo link
- **Asked:** The approved particle plan, split between agents on different models. Link CoZeo to cozeo.vercel.app.
- **Changed:** `journey.js` (new, Opus agent): the name breaks into cubes that travel with the page and form a shape per section. `shapes.js` (new, Sonnet agent): stairs, chart, trophy, flag, PY letters. `verify-journey.cjs` (new, Haiku agent): checks. `splash.template.html`, `reveal.jsx`: hooks, section spacing, CoZeo link.
- **Checked:** Build, type check, `verify.cjs` and `verify-journey.cjs` passed. Agent measured a 13.3 ms median scroll frame, the same as before.
- **Problems:** Not tested on a real phone or a slow computer.
- **Next:** Owner's notes: slower builds, lighter on weak devices, a city at the end, a new shape for Selected work, real GitHub activity in Analytics.

## 2026-12-25 04:23 - Dino game: jump control, cubes, shield, crash effects
- **Asked:** Improve the dino game.
- **Changed:** `footer-runtime.js`: hold to jump higher, cubes worth 5 points each, ten cubes charge a shield that survives one crash, paired blocks after 200 points, background towers, squash and stretch, impact frame and shake on a crash (not with reduced motion), score and cubes on the end screen. `verify.cjs`: checks that a run ends and reports its score.
- **Checked:** Build, type check and `verify.cjs` passed. A bot played at 1280 and 375: tap jumps 51px, held jumps 81px, and the shield survived a hit. Captures viewed.
- **Problems:** Two old bugs found and fixed: ceiling blocks were drawn above the ceiling although they hit below it, and block labels were invisible. Touch input was not played on a real phone.
- **Next:** Particle stages from the agents.

## 2026-12-25 04:19 - Project notes close on leave, brackets fit titles and buttons
- **Asked:** Close a project's description when the mouse leaves it. Make the cursor brackets size themselves to project titles and buttons such as Replay intro, like the navbar.
- **Changed:** `splash.template.html`, `reveal.jsx`, `deploy-pipeline.css`: notes close on leave, and reserved space below the list keeps the page still. `cursor.tsx`: brackets follow the words of project and Archive titles, Replay, text links and footer links. `verify.cjs`: checks for both.
- **Checked:** Build, type check and `verify.cjs` passed. Viewed the rows and Replay at 1440.
- **Problems:** The reserved space first landed in the machine's column; the new check caught it.
- **Next:** Dino game improvements, then the particle stages from the agents.

## 2026-12-25 04:13 - Project descriptions open on hover, click opens the project
- **Asked:** In Selected work, show the description on hover with a dynamic transition, and make a click go to the project.
- **Changed:** `splash.template.html`, `reveal.jsx`, `deploy-pipeline.css`: each row is one link. Hover or keyboard focus opens its note with a Framer Motion word reveal. One note stays open and all are equally tall, so the page does not move. Touch screens show every note. `verify.cjs`: checks updated.
- **Checked:** Build, type check and `verify.cjs` passed. Viewed at 1280 and on a 375 touch screen.
- **Problems:** The first version moved the page slightly on narrow windows; fixed by measuring the tallest note.
- **Next:** CoZeo needs a link from the owner. Particle stages 2 to 4 are being built with separate agents.

## 2026-12-25 04:10 - Navbar cursor brackets fit the word
- **Asked:** On navbar hover, make the corner brackets the width and height of the word.
- **Changed:** `components/ui/cursor.tsx`, `.css`: brackets spring to the word's size and position. They wrap the whole logo, and the filled boxes of the current page and Contact. `verify.cjs`: size and position check added.
- **Checked:** Build, type check and `verify.cjs` passed. Navbar hovers viewed at 1440.
- **Next:** Stage 2 of the particle plan, once approved.

## 2026-12-25 04:06 - Custom cursor, hovers and live preview (stage 1)
- **Asked:** Hover effects, a custom mouse cursor, more Framer Motion, a local server that refreshes on change, and the original OASIS description back.
- **Changed:**
  - `components/ui/cursor.tsx`, `.css` (new): ink square locked to the mouse, with a springing shadow and brackets.
  - `splash.template.html`, `reveal.jsx`, `archive-cabinet.*`, `deploy-pipeline.tsx`: hovers for project rows, links, buttons, keys, drawers, parcel and logo, with matching keyboard focus. OASIS text restored at the owner's request.
  - `dev.cjs` (new) and `package.json`: `npm run dev` serves http://localhost:4173 and refreshes after each save.
  - `verify.cjs`: cursor checks. Implementation plan added under `docs/superpowers/plans`.
- **Checked:** Cursor checks failed before the build and passed after. Build, type check and `verify.cjs` passed. Auto refresh took about 0.4 s. Scroll frame time median 13.3 ms, p95 13.6 ms. Hover captures viewed at 1280; keyboard focus effects were not captured.
- **Next:** Stage 2, the name breaking apart into the travelling cloud. The UX audit runs after the last stage.

## 2026-12-25 03:59 - Correct three project descriptions
- **Asked:** Check the GitHub projects with a separate agent.
- **Changed:** `splash.template.html`: OASIS, RedZone and Faltric now describe what their code does. `py-splash-v5.html` rebuilt.
- **Checked:** OASIS serves its incidents, vessels and drift from sample files (`server.ts`). RedZone and Faltric wording follows the agent's reading; no blockchain transaction was found in Faltric's frontend. Build, type check and `verify.cjs` passed.
- **Problems:** The first descriptions relied on README claims.
- **Next:** Owner to replace API keys that are hardcoded in public repos.

## 2026-12-25 03:52 - GitHub projects in Selected work and Archive
- **Asked:** Study the reference sites, build the next section with block art, smooth scroll motion and impact frames; then put the best GitHub projects in Selected work and about 10 in Archive. Later: commit each change to the private GitHub repo.
- **Changed:**
  - `splash.template.html`: Selected work is now OASIS, RedZone, CoZeo, Faltric and CarexAi. The Archive placeholder is now a mount point.
  - `components/ui/archive-cabinet.tsx`, `.css` (new): ten linked projects beside an isometric cabinet. A parcel lands with an impact frame, then scrolling opens one drawer at a time and cubes gather into that project's icon.
  - `reveal.jsx`: mounts the Archive. `verify.cjs`: Archive checks added, three outdated checks corrected, both viewports run together.
  - `py-splash-v5.html`: rebuilt. `.gitignore`, `decisions.md`: new. `HANDOFF.md`: content and Git notes updated.
- **Checked:** `npm run build` succeeded; `tsc --noEmit` exit 0; `node verify.cjs` passed at 375 (reduced motion) and 1280. Captures at 1280x800, 1280x600, 1024x700, 375x810 and reduced motion: no overflow or page errors. Scroll frame time median 13.3 ms, p95 13.5 ms.
- **Problems:** Fixed along the way: phone rows overflowed; focusing a link that scrolled the page lost its selection when a mouse rested on the list. The CarexAi and CustomCovers live links return 404, so both link to code. Bharat Donation was removed because its public repo is a fork that shows no commits by the owner.
- **Next:** Owner to confirm their part in Faltric, CarexAi and RedZone, which appear to be shared work. Hover effects, custom cursor and travelling name particles are being designed, not built.

## Current Milestone: Light-Theme Risograph `#py-footer`, `Desk Globe` & Splash-Once Fix (2026-12-24)

### Latest Updates
- **Splash-once on refresh (`splash.template.html`):** Stored `py-splash-seen` in `sessionStorage` on intro completion/skip so refreshing lands directly on the ready site; `#replay` still replays the full intro.
- **`Desk Globe` integration (`components/ui/desk-globe.tsx`, `components/ui/desk-globe.css`, `reveal.jsx`):** Replaced the duplicate-silhouette `FooterBeacon` mount with `@aadilghani1`'s `Desk Globe` (spinning globe + articulated desk lamp + plaque + cobalt `SPIN` key), starting on `India · Pune · 18.52N` and styled in the exact light-theme risograph palette (`#fffef6` / `#f7f5eb` / `#c4c1b7` / `#101010` / `#1f3bff` halftone). *(Old unused `footer-beacon.*` left untouched on disk.)*
- **Light-theme Risograph `#py-footer` (`splash.template.html`, `footer-runtime.js`):**
  - Switched `#py-footer` onto the `--concrete` (`#dad8d0`) paper ground with theme-ready CSS vars (`--paper`, `--rule`, `--muted`, `--accent-text`) for future dark/light modes.
  - Matched hero/navbar motifs: drafting `.rule` + cobalt diamond, tilted `#fffdf3` `"built?"` sticker + halftone + cobalt ticks, `CONTACT ↗`-style `.mail` stamp with `#nav-impact` burst & shadow inversion, cream `.copy-mail` stamp, printed `#fffdf3` `rex.exe` cartridge (light cream track, `22×21` ink T-Rex, cobalt accents, 500-pt night-mode invert), and `3px` cobalt underline wipes + `(3px, -3px)` arrow nudges in `.dir-grid`.
  - Fixed narrow `375px` `rex.exe` idle overlap (`pl.x = 20`, shifted idle label right).
- **QA (`verify.cjs`):** Updated footer checks from `#footer-beacon` to `#footer-globe .fig-desk-globe` + `.spin-key`. Verified `npm run build` (`0`), `tsc --noEmit` (`0`), `node --check footer-runtime.js` (`0`), splash-first / reload-skip / `#replay` flow, `0.0px` width alignment at `1440px`, `0` overflow, `0` fonts `< 12px`, and clean visual shots (`riso-1440-head-full.png`, `riso-1440-mail-hover.png`, `riso-1440-bottom.png`, `riso-375-rex-fixed.png`, `riso-375-bottom.png`).

---

## Previous Milestone: `#py-footer` Redesign & QA Verification (2026-12-23)

### Summary of Changes
- **Agent 1 — Design & Theme (`splash.template.html`)**
  - Tightened `#closing` bottom spacing into `#py-footer` with the eased `--fade: clamp(120px, 18vh, 220px)` concrete→ink gradient blend and matching `.dust` fade mask.
  - Restored animated `.rule` drafting construction lines (`.l`, `.r`, and center cobalt `9px` diamond `b`), instant under `prefers-reduced-motion: reduce`.
  - Added `.meta-strip` (`07 — Contact` / `Pune, IN · 2026`).
  - Upgraded `.head` to a responsive 2-column grid pairing headline, copy, `.mail` primary CTA (`4px 4px 0 var(--signal)`), and `.copy-mail` secondary button with the `#footer-beacon` slot.
  - Renamed `.game .bar` → `.game-bar` and `.links` → `.dir-grid` / `.dir-links` (3-column `Elsewhere` / `Based in` / `Colophon`) to eliminate CSS collisions with the fixed top navbar.
  - Added `.sr` visually-hidden live-region styles, `>= 44px` tap targets, `3px solid var(--signal)` `:focus-visible` outlines, and full reduced-motion fallbacks.
- **Agent 2 — Animation & Vector Art (`components/ui/footer-beacon.tsx`, `components/ui/footer-beacon.css`, `footer-runtime.js`)**
  - Built `FooterBeacon`, a dark-mode `react-isokit` sequel to `DeployPipeline` modeling the `PY → PUNE (18.52N 73.85E) → REPLY` relay with pressable cobalt `PING` key, animated signal pulses, antenna mast beacon, counter (`#00`, `#01`, ...), and instant reduced-motion fallback.
  - Added live Pune IST clock (`.ist-clock`), `.copy-mail` clipboard API + textarea fallback with `data-copied="true"` and `.sr` announcement, hardened `.in` `IntersectionObserver`, reduced-motion static `.dust`, and fixed `rex.exe` initial blank paint (`draw()` in `resize()`), centered overlays, compact `<430px` HUD, and cobalt drafting reticles.
- **Agent 3 — Integration & Build (`reveal.jsx`)**
  - Imported and mounted `<FooterBeacon/>` once into `#footer-beacon` inside the `{once: true}` `splash:done` handler.
  - Scoped `framer-motion` `inView` selector from `footer` to `#about footer` so `#py-footer` keeps `opacity: 1`.
  - Confirmed `npm run build` and `tsc --noEmit` pass (exit `0`).
- **Agent 4 — QA, Accessibility & Verification (`verify.cjs`, `progress.md`, `AGENT-LOG.md`)**
  - Expanded `verify.cjs` with full `#py-footer` assertions (opacity, overflow, `.in`, `game-bar`/`dir-links`, non-uniform `canvas.rex` pixels, `FooterBeacon` SVG, interactive `PING` relay, live IST clock, `.copy-mail`, `>= 44px` tap targets, `>= 12px` text floor, back-to-top, and `console`/`pageerror` checks) and updated 3 legacy `nav` selectors to `nav.bar` after `<nav class="dir-links">` introduced Playwright strict-mode ambiguity.
  - Captured desktop (`1280×810`) and mobile (`375×810`, reduced motion) screenshots into scratch storage.

### Design References Applied
- Native portfolio palette & type tokens: `--concrete: #dad8d0`, `--ink: #0a0a0a`, `--signal: #1f3bff`, halftone dot-screen shadow, hard offset `4px 4px` shadows, `Orbitron` 900, `Fraunces` 500 italic, `Share Tech Mono`.
- `react-isokit` isometric block idiom (`@aadilghani1`, already installed) adapted into `FooterBeacon` to pair with the hero `DeployPipeline` — zero new packages added.
- Note: Inspiration links `paris-film-diary.pages.dev/#club` and `sarthakpatil.vercel.app/#analytics` remain logged in `COLLABORATION.md` if the user wants to drop screenshots/notes for a follow-up pass.

### Build & Verification Status
- `npm run build` — **PASS** (exit `0`, confirmed prior to QA run)
- `tsc --noEmit` — **PASS** (exit `0`, confirmed prior to QA run)
- `node D:\faltugiri\Portfolio\verify.cjs` — **FAIL (pre-existing assertion)**
  - Line 31 (`assert.equal(await page.locator('.panel:visible').count(), 2)`) failed with `8 !== 2` (page currently has 8 visible `.panel` sections: `#work`, `#archive`, `#experience`, `#analytics`, `#recognition`, `#leadership`, `#about`, `#closing`). Preserved intact per instructions.
- Dedicated `#py-footer` QA run across `1280×810` (`no-preference`) & `375×810` (`reduce`):
  - **PASS** — Visible & `opacity: 1` (both viewports)
  - **PASS** — Zero horizontal overflow (`1265 <= 1280`, `360 <= 375`)
  - **PASS** — `#py-footer.in` applied; instant full-width rules + `45deg` diamond under `reduce`
  - **PASS** — `.game-bar` and `.dir-links` visible on desktop & mobile (navbar collisions resolved)
  - **PASS** — `canvas.rex` painted & non-uniform (`1071×240`, 25 colors desktop; `301×224`, 43 colors mobile)
  - **PASS** — `#footer-beacon .footer-beacon svg` rendered (`380×275` desktop, `304×220` mobile)
  - **PASS** — Interactive `.ping-key` click (`1280×810`): `ready · 18.52N` → `sending` → `ack · 18.52N`, counter `#00` → `#01`
  - **PASS** — `.ist-clock` live format (`Local time · HH:MM IST`)
  - **PASS** — `.copy-mail` switches to `Copied` with `data-copied="true"` and `.sr` announcement `"Email copied to clipboard."`
  - **PASS** — All 6 links/buttons inside `#py-footer` have height `>= 44px` (`minH: 44`, `dir-link: 52.7px`)
  - **PASS** — `button.top` scrolls to `scrollY === 0` (`fromY: 4649` desktop, `3482` mobile)
  - **PASS** — Zero `pageerror` and zero `console.error` events
  - **MINOR FAIL (375px only)** — `FooterBeacon` readout spans (`Press ping`, `ready · 18.52N`) computed at `11.5px` (0.5px below the `12px` floor).

### Open Polish Follow-Ups (Resolved in Polish Pass)
1. **DONE — Full-width alignment (`splash.template.html`):** Removed `max-width: 1280px` from `.panel` and `#py-footer .wrap` so every section and the footer align flush with `nav.bar` and hero (`var(--edge)` margins) — verified `0.0px` diff across `1920px` (`1617px`), `1280px` (`1073px`), and `375px` (`303.8px`).
2. **DONE — Dino character upgrade (`footer-runtime.js`):** Replaced `16×16` sprite with a crisp `22×21` (`S = 3`, integer-snapped) T-Rex silhouette featuring sweeping tail, brow/snout, notched jaw, nostril, L-shaped claw arm, cobalt eye + glint (`×` on `segfault`), dorsal/chest cobalt accents, `idle`/`run A`/`run B`/`jump` poses, and height-aware cobalt ground shadow.
3. **DONE — Mobile `12px` font floor (`components/ui/footer-beacon.css`):** Bumped mobile `.ik-cap` from `11.5px` → `12px`; verified `smallFonts: []` at `1920px`, `1280px`, and `375px`.
4. **DONE — `#closing .slogan-final` typography (`splash.template.html`):** Scoped selector to `#closing .slogan-final` so `Fraunces` 500 italic is no longer overridden by `.panel p:not(.meta)` (`96px` at `1920px`, `89.6px` at `1280px`, `32px` at `375px`).
5. *Remaining outside footer scope:* `verify.cjs` line 31 still asserts `.panel:visible` count `=== 2` (page currently renders `8` visible `.panel` sections); left unchanged.

### Polish Pass Screenshots (Scratch Storage)
- `C:\Users\PRATHAMESH\.gemini\antigravity-cli\brain\ad72a23e-6909-4118-b78c-a41cdf23252f\scratch\dino-closeup.png`
- `C:\Users\PRATHAMESH\.gemini\antigravity-cli\brain\ad72a23e-6909-4118-b78c-a41cdf23252f\scratch\footer-v2-1280-top.png`
- `C:\Users\PRATHAMESH\.gemini\antigravity-cli\brain\ad72a23e-6909-4118-b78c-a41cdf23252f\scratch\footer-v2-1280.png`
- `C:\Users\PRATHAMESH\.gemini\antigravity-cli\brain\ad72a23e-6909-4118-b78c-a41cdf23252f\scratch\footer-v2-1920.png`
- `C:\Users\PRATHAMESH\.gemini\antigravity-cli\brain\ad72a23e-6909-4118-b78c-a41cdf23252f\scratch\footer-v2-375.png`

### Git Status
- **Git is intentionally NOT initialized** in `D:\faltugiri\Portfolio` per user instruction (no `git init` performed).

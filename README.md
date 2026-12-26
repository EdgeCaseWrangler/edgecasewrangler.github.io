# EdgeCaseWrangler

Stephanie's skills site: an illustrated treasure map of the builds she's made while learning AI, and the bugs each one taught her to find. Its look is the Glitterdeep Style, her own design system: bright colors with accessibility built in. The site explains it in its own section. It will live at edgecasewrangler.com on GitHub Pages.

## What's in Here

| Path | What it is |
|---|---|
| `index.html` | The whole site: intro, the map, six build cards, My Process (how I build and test), the Workshop (builds still in progress, not on the map yet), the Dance Floor, the learning path and the fine print |
| `404.html` | The page GitHub Pages shows for an address that does not exist. Its links start with `/`, because it can show at any depth |
| `css/site.css` | Colors, layout and the Comfort Settings variations (the Glitterdeep Style) |
| `js/comfort.js` | Comfort Settings panel (look, colorblind palettes, patterns, fonts, spacing, motion, text size) |
| `js/floor.js` | The Dance Floor: sound button, beat, bass bump and the dancing gem character (the cave, lasso and bugs are drawn in `index.html` and moved in `css/site.css`) |
| `js/stamps.js` | Stamp Book, a sticker-collecting game: 12 stamps, the find announcements and a downloadable picture of the stamps you found |
| `audio/build-and-bounce.flac` | The Dance Floor music: a 12.8-second loop (8 bars at 150 BPM), lossless so it loops without a gap |
| `fonts/` | Self-hosted fonts with their SIL Open Font License files |
| `tests/quality-gate.mjs` | Quality Gate: fails while anything below is unfinished |
| `.wardens/popups.json` | Pop-ups the Wardens open when they review a pull request, by button name. Rename a button here too if it changes on the page |
| `.github/workflows/publish.yml` | Runs the Quality Gate on every push to `main` and publishes only when it passes |
| `LICENSE.txt` | MIT License, for the code |
| `NOTICE.md` | What the MIT License covers, and what stays all rights reserved |
| `CNAME` | Notes the domain. Publishing through the workflow ignores this file, so the domain is also set in Settings > Pages |

## Run the Quality Gate

```
node tests/quality-gate.mjs
```

It checks for leftover placeholders, the page language, image alt text, broken in-page links, missing local files, anything loading from another site, private client names, and any audio or video set to autoplay. It exits with code 1 when something fails.

The names list is never in the repo. On a computer it's `tests/private-names.txt`, which git ignores. On GitHub it's an optional repository secret called `PRIVATE_NAMES`. With neither, the check prints a reminder to read the page by eye instead of failing, and it only ever prints a count, never a name.

## How Publishing Works

Every push to `main` starts `.github/workflows/publish.yml` on GitHub. Job 1 runs the Quality Gate. If anything fails, job 1 turns red, job 2 never starts and the last good version stays live. If it passes, job 2 publishes to GitHub Pages. Each action is pinned to a full commit ID, so the code that runs can't be swapped by moving a tag.

## Why It's Built This Way

Each choice below has a reason, and a way it goes wrong if you skip it.

1. **Plain HTML, CSS and JavaScript, no framework.** A one-page portfolio doesn't need React or a build step. *Goes wrong:* a framework adds hundreds of dependencies, and an `npm audit fix --force` can break the whole site (it happened on Moonday: vulnerabilities went from 3 to 20).
2. **Every color is a CSS variable.** The comfort panel flips one `data-` attribute on `<html>` and the whole page changes. *Goes wrong:* hard-coded colors mean one forgotten button stays dark text on a dark background in Midnight mode.
3. **Fonts are self-hosted.** Google Fonts sends each visitor's IP address to Google. *Goes wrong:* a site loading Google Fonts was ruled to break the GDPR in a 2022 German court case (LG München, 3 O 17493/20), and it's the same privacy issue flagged in the A11y Crash Course and Shields Up.
4. **The map is a numbered list of links, drawn as a trail.** The SVG trail is `aria-hidden` decoration; the `<ol>` carries the meaning. CSS grid places stops 4 to 6 right to left so the picture snakes, while the HTML stays in 1 to 6 order. *Goes wrong:* if the order lived only in the picture, keyboard and screen reader users would jump around the map in a different order from what sighted visitors see (WCAG 1.3.2 Meaningful Sequence, 2.4.3 Focus Order).
5. **Color is never the only cue.** Each stop has a number, and the optional patterns add a texture per color. *Goes wrong:* "click the pink one" means nothing to someone with red-weak vision (WCAG 1.4.1 Use of Color).
6. **Labels are set with `textContent`, never `innerHTML`.** *Goes wrong:* `innerHTML` runs whatever HTML it's handed, which is how cross-site scripting (XSS) gets in.
7. **The settings window is a native `<dialog>` opened with `showModal()`.** The browser handles trapping focus, Escape to close and hiding the page behind it. *Goes wrong:* hand-built pop-ups often let Tab wander behind the window, leaving keyboard users lost.
8. **Motion respects `prefers-reduced-motion`,** and the panel can turn it off or back on. *Goes wrong:* twinkling or moving elements can trigger dizziness or nausea for people with vestibular disorders (WCAG 2.3.3).
9. **Storage is wrapped in `try/catch`.** *Goes wrong:* private browsing can block `localStorage`, and an uncaught error there would stop the whole script, so the settings button would do nothing.
10. **Highlighted placeholders, counted at the top.** Placeholders are `<mark class="ph">` so they can't be skimmed past, and the Quality Gate refuses to pass while any remain. *Goes wrong:* "Lorem ipsum" or "link here" shipping to a recruiter.
11. **Sound waits for a click, and you can see that it's there.** The music has no `autoplay` and only downloads inside the Turn On Sound click, and bouncing bars plus a big Turn On Sound button show there's music. *Goes wrong:* sound that starts by itself drowns out screen readers (WCAG 1.4.2 Audio Control), and loading it up front downloads megabytes on a phone for people who never press play.
12. **The beat shows without sound.** With sound off, the floor dances to a steady tempo; with sound on, a Web Audio `AnalyserNode` listens to the bass. *Goes wrong:* a visual that only reacts to sound shows nothing to Deaf visitors or anyone browsing muted.
13. **The shake is small, on the stage only, and stops for calm motion.** It's a 6 pixel nudge, never the text you're reading, and Pause Dancing is always there. *Goes wrong:* screen shaking can make people with vestibular disorders dizzy or sick, and moving content that runs over 5 seconds with no off switch fails WCAG 2.2.2 Pause, Stop, Hide.
14. **Lights change at most 2.5 times a second.** *Goes wrong:* more than 3 flashes a second can trigger seizures in people with photosensitive epilepsy (WCAG 2.3.1).
15. **Every stamp can be found without a mouse.** Secrets are real buttons, settings and links, and each find is announced in a polite live region instead of a pop-up. *Goes wrong:* a hover-only secret locks out keyboard and screen reader users, and a pop-up that grabs focus loses a keyboard user's place.
16. **Stamps stay on the visitor's device.** They live in `localStorage`, and the downloadable stamp picture is drawn on a `<canvas>` in the browser. *Goes wrong:* sending finds to a server would mean tracking visitors, plus a privacy policy and a server to secure.
17. **Hire the Wrangler is a link that looks like a button.** It jumps to the Dance Floor, where the hiring words come first, so it's an `<a href>`, not a `<button>` with a script. *Goes wrong:* a scripted button does nothing if the script fails, and a screen reader says "button" for something that moves you around the page.
18. **The email address is written out beside Email Me.** *Goes wrong:* a `mailto:` link opens the visitor's mail app, and on a computer with none set up, nothing happens at all, so a hiring manager would think it's broken. The trade-off: a public address can collect spam.
19. **The lasso's parts are nested, not timed by hand.** One group aims, the rope stretches inside it and the loop rides on the rope's end. *Goes wrong:* three separate animations drift apart, and the loop floats away from its rope.
20. **The Dance Floor is one panel, in reading order.** The hiring words, the stage and the music controls sit in the page in the order you see them, so Tab follows your eyes and a phone simply stacks them. *Goes wrong:* moving pieces around with CSS alone can send keyboard focus jumping back and forth across the screen.
21. **The cave stands still while the dancers bounce.** The cave drawing sits behind the part of the scene that shakes on the beat, and its rock color is mixed from the theme's own plum and lilac. *Goes wrong:* if the walls shook too, a gap would flash at the stage's edges, and fixed colors would ignore the visitor's Comfort Settings.

## License

The code is MIT: anyone may learn from it and reuse it. The words, music, pictures, EdgeCaseWrangler name and the Glitterdeep Style are © 2026 EdgeCaseWrangler, all rights reserved. See `NOTICE.md`.

## Sources

- MDN, `<dialog>`: https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog
- MDN, `prefers-reduced-motion`: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
- MDN, `innerHTML` security considerations: https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML#security_considerations
- W3C, WCAG 2.2: https://www.w3.org/TR/WCAG22/
- choosealicense.com, MIT License: https://choosealicense.com/licenses/mit/
- Fontsource (self-hosted open source fonts): https://fontsource.org/
- MDN, autoplay guide for media and Web Audio: https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay
- MDN, `AnalyserNode`: https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode
- W3C, Understanding SC 2.3.1 Three Flashes or Below Threshold: https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold
- W3C, Understanding SC 2.2.2 Pause, Stop, Hide: https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide
- W3C, Understanding SC 1.4.2 Audio Control: https://www.w3.org/WAI/WCAG22/Understanding/audio-control
- GitHub Docs, custom domains for GitHub Pages: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site
- GitHub Docs, publishing with a custom GitHub Actions workflow: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- GitHub Docs, security hardening for GitHub Actions (pin actions to a full commit SHA): https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions
- GitHub Docs, about pull request reviews: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/about-pull-request-reviews

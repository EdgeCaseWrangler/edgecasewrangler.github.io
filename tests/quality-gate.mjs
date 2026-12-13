// Quality Gate for EdgeCaseWrangler: the automatic proofreader that blocks a broken update.
// (Not the same thing as the one-time go-live checklist, which lives outside this repo.)
// Run it with:  node tests/quality-gate.mjs
//
// Why a script instead of a checklist in my head: a checklist gets skipped at 11 PM.
// A script can't forget a step, and it fails loudly (exit code 1). The GitHub Action in
// .github/workflows/publish.yml runs it on every push and only publishes when it passes.
//
// It needs nothing installed: only Node's built-in fs and path modules.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'css', 'site.css'), 'utf8');
const problems = [];
const passes = [];
const check = (ok, pass, fail) => (ok ? passes : problems).push(ok ? pass : fail);

// 1. No highlighted placeholders left (the draft counter itself doesn't count).
const placeholders = [...html.matchAll(/<mark class="ph"(?! id="ph-count")[^>]*>([\s\S]*?)<\/mark>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
check(placeholders.length === 0, 'No placeholders left', `${placeholders.length} placeholders still highlighted:\n    - ${placeholders.join('\n    - ')}`);

// 2. The page declares its language, so screen readers pronounce it correctly.
check(/<html[^>]*\slang="[a-z-]+"/i.test(html), 'Page language is set', 'The <html> tag needs a lang attribute');

// 3. Every image has alt text (empty alt="" is fine for decoration).
const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
const noAlt = imgs.filter((t) => !/\salt=/.test(t));
check(noAlt.length === 0, `All ${imgs.length} images have alt text`, `${noAlt.length} images are missing alt text`);

// 4. Every #anchor link points at an id that exists.
const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const badAnchors = [...html.matchAll(/href="#([^"]*)"/g)].map((m) => m[1]).filter((a) => !ids.has(a));
check(badAnchors.length === 0, 'All in-page links land somewhere', `Links to missing ids: ${badAnchors.join(', ')}`);

// 5. Every local file the page loads actually exists.
const localRefs = [
  ...[...html.matchAll(/(?:data-src|src|href)="(?!https?:|#|mailto:)([^"]+)"/g)].map((m) => m[1]),
  ...[...css.matchAll(/url\("\.\.\/([^"]+)"\)/g)].map((m) => m[1])
];
const missing = localRefs.filter((f) => !existsSync(join(root, f)));
check(missing.length === 0, `All ${localRefs.length} local files exist`, `Missing files: ${missing.join(', ')}`);

// 6. Nothing loads from another site: no trackers, no Google Fonts, no CDN scripts.
//    Plain <a href> links out are fine; they only load when a visitor clicks.
const outside = [
  ...[...html.matchAll(/<(?:script|link|img|iframe)\b[^>]*(?:src|href)="(https?:[^"]+)"/gi)].map((m) => m[1]),
  ...[...css.matchAll(/url\("?(https?:[^")]+)/g)].map((m) => m[1]),
  ...[...css.matchAll(/@import/g)].map(() => '@import in CSS')
];
check(outside.length === 0, 'No outside requests', `Loads from other sites: ${outside.join(', ')}`);

// 7. NDA guard: client names from past contracts must never appear.
//    The names come from one of two private places, so they never sit in the public repo:
//    - on a computer: tests/private-names.txt (one per line), which .gitignore keeps out of git
//    - on GitHub: a repository secret called PRIVATE_NAMES (one per line), which the
//      workflow hands to this script. GitHub hides secret values from public logs.
//    Only a count is ever printed, never a name, so a hit can't leak through the log itself.
//    With neither one, the check is a reminder to read the page by eye, not a failure.
const namesFile = join(root, 'tests', 'private-names.txt');
const namesText = existsSync(namesFile) ? readFileSync(namesFile, 'utf8') : (process.env.PRIVATE_NAMES || '');
const names = namesText.split('\n').map((s) => s.trim()).filter(Boolean);
const reminders = [];
if (names.length) {
  const hits = names.filter((n) => html.toLowerCase().includes(n.toLowerCase()));
  check(hits.length === 0, `None of ${names.length} private names appear`, `Private names found on the page: ${hits.length}`);
} else {
  reminders.push('No private names list, so read the page by eye for client names before launch');
}

// 8. Sound waits for a click. No <audio> or <video> may autoplay (WCAG 1.4.2), and audio
//    should use preload="none" so it doesn't download for visitors who never press play.
//    (The Dance Floor loop uses no tag at all: js/floor.js fetches it inside the click.)
const media = [...html.matchAll(/<(?:audio|video)\b[^>]*>/gi)].map((m) => m[0]);
const autoplay = media.filter((t) => /\sautoplay\b/i.test(t));
const preloads = media.filter((t) => /^<audio/i.test(t) && !/preload="none"/i.test(t));
check(autoplay.length === 0 && preloads.length === 0, `Sound waits for a click (${media.length} media tag${media.length === 1 ? '' : 's'} checked)`,
  `Media problems: ${autoplay.length} set to autoplay, ${preloads.length} audio tags without preload="none"`);

console.log('\nEdgeCaseWrangler Quality Gate\n');
passes.forEach((p) => console.log('  ✓ ' + p));
problems.forEach((p) => console.log('  ✗ ' + p));
reminders.forEach((p) => console.log('  ! ' + p));
console.log(problems.length ? `\n${problems.length} thing(s) to fix before this can publish.\n` : '\nQuality Gate passed. Clear to publish.\n');
process.exit(problems.length ? 1 : 0);

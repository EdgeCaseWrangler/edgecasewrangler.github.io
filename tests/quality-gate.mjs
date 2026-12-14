// Quality Gate for EdgeCaseWrangler: the automatic proofreader that blocks a broken update.
// (Not the same thing as the one-time go-live checklist, which lives outside this repo.)
// Run it with:  node tests/quality-gate.mjs
//
// Why a script instead of a checklist in my head: a checklist gets skipped at 11 PM.
// A script can't forget a step, and it fails loudly (exit code 1). The GitHub Action in
// .github/workflows/publish.yml runs it on every push and only publishes when it passes.
//
// It needs nothing installed: only Node's built-in fs and path modules.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(root, 'css', 'site.css'), 'utf8');
const problems = [];
const passes = [];
const check = (ok, pass, fail) => (ok ? passes : problems).push(ok ? pass : fail);

// Every web page in the site gets checked: the homepage and each demo under builds/.
// (Skipped: git's own files, the tests themselves and the publishing workflow.)
const skip = new Set(['.git', '.github', 'tests', 'node_modules']);
const findPages = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (skip.has(e.name) ? [] : findPages(join(dir, e.name))) : e.name.endsWith('.html') ? [join(dir, e.name)] : []);
// markup is the page minus its <script> blocks and code samples (<pre> and <code>).
// Those can show broken HTML on purpose as a lesson, and that text isn't part of the page.
const pages = findPages(root).map((file) => {
  const html = readFileSync(file, 'utf8');
  // (A <script src="..."> tag is kept, so the files it loads still get checked.)
  const markup = html.replace(/<script\b(?![^>]*\ssrc=)[\s\S]*?<\/script>|<(pre|code)\b[\s\S]*?<\/\1>/gi, '');
  return { file, name: relative(root, file), html, markup };
});
const allHtml = pages.map((p) => p.html).join('\n');
// Each check runs on every page. A failure names the page, so you know where to look.
const each = (fn) => pages.flatMap((p) => fn(p).map((x) => `${p.name}: ${x}`));
console.log(`\nChecking ${pages.length} page${pages.length === 1 ? '' : 's'}: ${pages.map((p) => p.name).join(', ')}`);

// 1. No highlighted placeholders left (the draft counter itself doesn't count).
const placeholders = each((p) => [...p.html.matchAll(/<mark class="ph"(?! id="ph-count")[^>]*>([\s\S]*?)<\/mark>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim()));
check(placeholders.length === 0, 'No placeholders left', `${placeholders.length} placeholders still highlighted:\n    - ${placeholders.join('\n    - ')}`);

// 2. Every page declares its language, so screen readers pronounce it correctly.
//    Only the first <html> tag counts: a page saved from another tool can arrive wrapped
//    inside a second, empty document, and then screen readers get the wrapper's (missing) language.
const docs = (p) => (p.markup.match(/<html\b[^>]*>/gi) || []);
const noLang = pages.filter((p) => !/\slang="[a-z-]+"/i.test(docs(p)[0] || '')).map((p) => p.name);
const wrapped = pages.filter((p) => docs(p).length > 1).map((p) => p.name);
check(noLang.length === 0 && wrapped.length === 0, 'Page language is set (one document per page)',
  [noLang.length ? `These pages need a lang attribute on their first <html> tag: ${noLang.join(', ')}` : '',
   wrapped.length ? `These pages hold more than one <html> document: ${wrapped.join(', ')}` : ''].filter(Boolean).join('\n    '));

// 3. Every image has alt text (empty alt="" is fine for decoration).
//    A practice page in a demo can leave a bug in on purpose for learners to find.
//    Those tags carry data-planted-bug, so the gate counts them and lets them pass.
const imgs = pages.flatMap((p) => [...p.markup.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]));
const planted = imgs.filter((t) => /\sdata-planted-bug\b/.test(t)).length;
const noAlt = each((p) => [...p.markup.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]).filter((t) => !/\salt=/.test(t) && !/\sdata-planted-bug\b/.test(t)));
check(noAlt.length === 0, `All ${imgs.length} images have alt text${planted ? ` (${planted} left out on purpose as practice bugs)` : ''}`, `${noAlt.length} images are missing alt text:\n    - ${noAlt.join('\n    - ')}`);

// 4. Every #anchor link points at an id that exists on the same page.
//    A demo may switch views by its own hash: href="#hunt" shows the section with
//    id="view-hunt". Those count as landing somewhere too.
const badAnchors = each((p) => {
  const ids = new Set([...p.markup.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  return [...p.markup.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]).filter((a) => !ids.has(a) && !ids.has('view-' + a));
});
check(badAnchors.length === 0, 'All in-page links land somewhere', `Links to missing ids: ${badAnchors.join(', ')}`);

// 5. Every local file a page loads actually exists (paths count from that page's folder).
const localRefs = [
  ...pages.flatMap((p) => [...p.markup.matchAll(/(?:data-src|src|href)="(?!https?:|#|mailto:|data:|javascript:)([^"]+)"/g)]
    .map((m) => ({ from: p.name, path: join(dirname(p.file), m[1].split(/[?#]/)[0]) }))),
  ...[...css.matchAll(/url\("\.\.\/([^"]+)"\)/g)].map((m) => ({ from: 'css/site.css', path: join(root, m[1]) }))
];
const missing = localRefs.filter((r) => !existsSync(r.path)).map((r) => `${r.from} → ${relative(root, r.path)}`);
check(missing.length === 0, `All ${localRefs.length} local files exist`, `Missing files: ${missing.join(', ')}`);

// 6. Nothing loads from another site: no trackers, no Google Fonts, no CDN scripts.
//    Plain <a href> links out are fine; they only load when a visitor clicks.
const outside = [
  ...each((p) => [
    ...[...p.html.matchAll(/<(?:script|link|img|iframe|source|audio|video)\b[^>]*(?:src|href)="(https?:[^"]+)"/gi)].map((m) => m[1]),
    ...[...p.html.matchAll(/url\(["']?(https?:[^"')]+)/g)].map((m) => m[1]),
    ...[...p.html.matchAll(/@import/g)].map(() => '@import in a style block')
  ]),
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
  const lower = allHtml.toLowerCase();
  const hits = names.filter((n) => lower.includes(n.toLowerCase()));
  check(hits.length === 0, `None of ${names.length} private names appear`, `Private names found on the site: ${hits.length}`);
} else {
  reminders.push('No private names list, so read the pages by eye for client names before launch');
}

// 8. Sound waits for a click. No <audio> or <video> may autoplay (WCAG 1.4.2), and audio
//    should use preload="none" so it doesn't download for visitors who never press play.
//    (The Dance Floor loop uses no tag at all: js/floor.js fetches it inside the click.)
const media = pages.flatMap((p) => [...p.html.matchAll(/<(?:audio|video)\b[^>]*>/gi)].map((m) => m[0]));
const autoplay = media.filter((t) => /\sautoplay\b/i.test(t));
const preloads = media.filter((t) => /^<audio/i.test(t) && !/preload="none"/i.test(t));
check(autoplay.length === 0 && preloads.length === 0, `Sound waits for a click (${media.length} media tag${media.length === 1 ? '' : 's'} checked)`,
  `Media problems: ${autoplay.length} set to autoplay, ${preloads.length} audio tags without preload="none"`);

console.log('EdgeCaseWrangler Quality Gate\n');
passes.forEach((p) => console.log('  ✓ ' + p));
problems.forEach((p) => console.log('  ✗ ' + p));
reminders.forEach((p) => console.log('  ! ' + p));
console.log(problems.length ? `\n${problems.length} thing(s) to fix before this can publish.\n` : '\nQuality Gate passed. Clear to publish.\n');
process.exit(problems.length ? 1 : 0);

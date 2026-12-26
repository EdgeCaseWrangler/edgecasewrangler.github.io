// Checks that the two comfort scripts agree on which settings exist.
//
//   node --test tests/comfort-settings.test.mjs
//
// Why: js/prepaint.js applies saved settings before the page paints, and js/comfort.js
// builds the Comfort Settings window and saves them. Each has its own list of setting
// names. Add a setting to comfort.js and forget prepaint.js, and the setting works on
// the page you change it on, then flashes back to the default on every page load.
// Nothing would look broken in a quick check, so this test looks for it instead.
//
// It needs nothing installed: only Node's built-in modules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL(`../js/${file}`, import.meta.url), 'utf8');

test('prepaint.js and comfort.js know the same settings', () => {
  const prepaint = read('prepaint.js');
  const comfort = read('comfort.js');

  // prepaint.js: the list it loops over, plus skin and scale, which it handles on their own lines.
  const list = prepaint.match(/\[([^\]]+)\]\.forEach/);
  assert.ok(list, 'Could not find the setting list in prepaint.js');
  const inPrepaint = new Set(list[1].match(/'([a-z]+)'/g).map((s) => s.slice(1, -1)));
  if (/s\.skin/.test(prepaint)) inPrepaint.add('skin');
  if (/s\.scale/.test(prepaint)) inPrepaint.add('scale');

  // comfort.js: every setting has a default, so DEFAULTS is the full list.
  const defaults = comfort.match(/const DEFAULTS = \{([^}]+)\}/);
  assert.ok(defaults, 'Could not find DEFAULTS in comfort.js');
  const inComfort = new Set([...defaults[1].matchAll(/([a-z]+):/g)].map((m) => m[1]));

  assert.deepEqual([...inPrepaint].sort(), [...inComfort].sort(),
    'The setting names differ. Add the missing ones to js/prepaint.js or js/comfort.js.');
});

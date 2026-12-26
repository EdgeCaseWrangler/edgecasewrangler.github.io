/*
  Pre-paint comfort settings for EdgeCaseWrangler.

  Every page loads this in its <head>, before the stylesheet's colors reach the screen, so a
  visitor who chose Midnight or Lexend last time never sees a flash of the default look first.

  Why it's its own file: it used to be pasted into each page, six copies in all. Add a setting
  to one copy and the other pages quietly ignore it. One file means one place to change, and a
  future Content Security Policy can allow this file by name instead of a hash for each copy.

  It stays tiny and old-fashioned (var, no arrow functions) because it blocks the first paint
  and has to run in every browser. The rest of the comfort code is in comfort.js.
*/
try {
  var s = JSON.parse(localStorage.getItem('ecw-comfort') || '{}'), r = document.documentElement;
  // Keep this list in step with the settings in comfort.js (tests/comfort-settings.test.mjs checks).
  ['font', 'space', 'cvd', 'patterns', 'rm'].forEach(function (k) { if (s[k]) r.setAttribute('data-' + k, s[k]); });
  if (s.scale) r.style.setProperty('--scale', s.scale);
  var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  r.setAttribute('data-skin', s.skin && s.skin !== 'auto' ? s.skin : (dark ? 'midnight' : 'day'));
} catch (e) { /* Private browsing can block storage; the default look still works. */ }

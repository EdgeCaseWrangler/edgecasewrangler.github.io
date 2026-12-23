/*
  Stamp Book for EdgeCaseWrangler.

  Why it's written this way:
  - Finds are saved in localStorage, on the visitor's own device. No account, no server,
    no tracking: the site never learns who found what. Clearing browser data clears the book.
  - Every one of the 12 stamps is earned through a real link, button or setting, so mouse,
    touch, keyboard and screen reader users can all find them. A secret you can only find by
    hovering with a mouse would quietly lock some visitors out.
  - Each find is announced in a polite live region (role="status"). Screen readers read it
    once they finish their current sentence, and keyboard focus never jumps away. A popup
    that steals focus would lose a keyboard user's place on the page.
  - The downloadable stamp picture is drawn on a <canvas> by the browser itself. No library to keep
    updated, and nothing is uploaded anywhere: the picture is made on the visitor's device.
  - Text goes in with textContent, never innerHTML, the same XSS-safe habit as comfort.js.
*/
{
  const KEY = 'ecw-stamps';
  // The six stop stamps follow the map's order and gem colors (index.html, the .stops list),
  // so "Visit stop 1" leads to the stop drawn as 1. Reorder both together.
  const STAMPS = [
    { id: 'glitterdeep', name: 'The Glitterdeep', secret: false, color: 'pink', glyph: '1', hint: 'Visit stop 1 on the map.' },
    { id: 'moonday', name: 'Moonday', secret: false, color: 'tang', glyph: '2', hint: 'Visit stop 2 on the map.' },
    { id: 'shields', name: 'Shields Up', secret: false, color: 'sun', glyph: '3', hint: 'Visit stop 3 on the map.' },
    { id: 'shelf', name: 'Team Device Shelf', secret: false, color: 'mint', glyph: '4', hint: 'Visit stop 4 on the map.' },
    { id: 'a11y', name: 'A11y Crash Course', secret: false, color: 'sky', glyph: '5', hint: 'Visit stop 5 on the map.' },
    { id: 'console', name: 'Sparkle QA Console', secret: false, color: 'lilac', glyph: '6', hint: 'Visit stop 6 on the map.' },
    { id: 'dance', name: 'The Dance Floor', secret: false, color: 'rainbow', glyph: '♪', hint: 'Visit the Dance Floor stop at the end of the map.' },
    { id: 'sparkle', name: 'Stray Sparkle', secret: true, color: 'sun', glyph: '✦', hint: "One sparkle on the map isn't like the others." },
    { id: 'comfort', name: 'Comfort Keeper', secret: true, color: 'mint', glyph: '☾', hint: 'Make this site comfy for you.' },
    { id: 'boop', name: 'Gem Boop', secret: true, color: 'sky', glyph: '◆', hint: 'The dancer loves a friendly boop.' },
    { id: 'bug', name: 'Bug Spotter', secret: true, color: 'tang', glyph: '!', hint: "A QA tester's site would never have a typo. Right?" },
    { id: 'blueprint', name: 'Blueprint Peeker', secret: true, color: 'lilac', glyph: '{ }', hint: 'Peek at how this site is built.' }
  ];
  const byId = Object.fromEntries(STAMPS.map((s) => [s.id, s]));

  const load = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
      return new Set(Array.isArray(saved) ? saved.filter((id) => byId[id]) : []);
    } catch (e) { return new Set(); }
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...found])); } catch (e) { /* storage blocked: finds last until the tab closes */ } };
  let found = load();

  const $ = (id) => document.getElementById(id);
  const grid = $('stamp-grid'), count = $('stamp-count'), total = $('stamp-total');
  const toast = $('toast'), note = $('stamps-note'), dl = $('stamps-download'), clearBtn = $('stamps-clear');
  let toastTimer = 0;

  const say = (text) => {
    clearTimeout(toastTimer);
    toast.textContent = text;
    toastTimer = setTimeout(() => { toast.textContent = ''; }, 6000);
  };

  const render = () => {
    const n = found.size;
    count.textContent = n + ' of ' + STAMPS.length;
    total.textContent = n + ' of ' + STAMPS.length + ' found';
    dl.disabled = n === 0;
    if (n === 0) note.textContent = 'Find a stamp first, then your picture is ready to download.';
    // Clear an old note once it stops being true, such as "empty again" after a new find.
    else if (/^(Find a stamp|Your Stamp Book is empty)/.test(note.textContent)) note.textContent = '';
    grid.replaceChildren(...STAMPS.map((s) => {
      const have = found.has(s.id);
      const li = document.createElement('li');
      li.className = 'stamp' + (have ? ' found' : '');
      const sticker = document.createElement('span');
      sticker.className = 'sticker c-' + s.color;
      sticker.setAttribute('aria-hidden', 'true');
      sticker.textContent = have || !s.secret ? s.glyph : '?';
      const name = document.createElement('span');
      name.className = 'st-name';
      name.textContent = have || !s.secret ? s.name : 'Secret Stamp';
      const status = document.createElement('span');
      status.className = 'st-hint';
      status.textContent = have ? 'Found!' : 'Not found yet. ' + s.hint;
      li.append(sticker, name, status);
      return li;
    }));
  };

  // Finds that land together (say, a click that earns a stop and a secret) are gathered for
  // a moment and announced in one message. Writing two messages back to back makes screen
  // readers skip the first, so a visitor would never hear about one of their stamps.
  let fresh = [], extras = [], announceTimer = 0;
  const announce = () => {
    const n = found.size, names = fresh.map((s) => s.name);
    const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
    const kind = fresh.every((s) => s.secret) ? 'Secret stamp' : 'Stamp';
    const more = extras.join(' ');
    fresh = []; extras = [];
    say(kind + (names.length > 1 ? 's' : '') + ' found: ' + list + '. ' +
      (n === STAMPS.length ? 'That\'s all ' + STAMPS.length + ', your Stamp Book is complete!' : n + ' of ' + STAMPS.length + ' in your Stamp Book.') +
      (more ? ' ' + more : ''));
  };
  // extra: a line to read after the find, in the same message.
  const award = (id, extra) => {
    const s = byId[id];
    if (!s || found.has(id)) return;
    found.add(id); save(); render();
    fresh.push(s);
    if (extra) extras.push(extra);
    clearTimeout(announceTimer);
    announceTimer = setTimeout(announce, 150);
  };
  document.addEventListener('ecw:stamp', (e) => award(e.detail));

  // Stop stamps: earned by picking that stop on the map, or by using its card (a click
  // or keyboard focus inside it). Each stamp is tied to one card, so it can't be earned
  // by a different card that happens to be on screen.
  // Why not "the card scrolled into view": the cards sit two or three to a row, so a jump
  // to stop 1 also showed stop 2 and stamped it (bug QA-02 in the QA test run).
  const visits = { 'b-glitterdeep': 'glitterdeep', 'b-moonday': 'moonday', 'b-shields': 'shields',
    'b-shelf': 'shelf', 'b-a11y': 'a11y', 'b-console': 'console', 'dance-floor': 'dance' };
  const fromHash = (hash) => visits[(hash || '').slice(1)];
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (link && fromHash(link.getAttribute('href'))) award(fromHash(link.getAttribute('href')));
  });
  award(fromHash(location.hash));   // arriving from a link such as the case study's "Back to stop 5"
  Object.keys(visits).forEach((cardId) => {
    const card = $(cardId);
    if (!card) return;
    const visit = () => award(visits[cardId]);
    card.addEventListener('click', visit);
    card.addEventListener('focusin', visit);
  });
  // The Dance Floor is one wide stage with nothing beside it, so staying on screen for a
  // moment still counts as a visit there. The short wait means scrolling past doesn't.
  const floor = $('dance-floor');
  if (floor && 'IntersectionObserver' in window) {
    let timer = 0;
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !timer) timer = setTimeout(() => award('dance'), 1200);
      if (!e.isIntersecting) { clearTimeout(timer); timer = 0; }
    }, { threshold: 0.35 }).observe(floor);
  }

  // The secrets.
  const sparkle = $('stray-sparkle');
  if (sparkle) sparkle.addEventListener('click', () => award('sparkle'));
  const bug = $('planted-bug');
  if (bug) bug.addEventListener('click', () => {
    const report = 'Bug report filed: "reqeusts" should be "requests". Nice catch, it stays as a souvenir.';
    if (found.has('bug')) say(report); else award('bug', report);
  });
  const blueprint = $('blueprint');
  if (blueprint) blueprint.addEventListener('toggle', () => { if (blueprint.open) award('blueprint'); });

  // The dialog, same pattern as Comfort Settings: showModal() handles focus and Escape.
  const dlg = $('stamps'), opener = $('stamps-open');
  opener.addEventListener('click', () => { render(); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); });
  $('stamps-close').addEventListener('click', () => (dlg.close ? dlg.close() : dlg.removeAttribute('open')));
  dlg.addEventListener('close', () => opener.focus());

  // Clearing takes two presses, so one slip doesn't wipe a full book. A native confirm()
  // box would also work, but it freezes the page and can't be styled to be readable.
  // The second press has no time limit: a 5-second window was too short for some
  // screen reader and switch users (WCAG 2.2.1 Timing Adjustable). Closing the Stamp
  // Book is the way to back out, and it puts the button back as it was.
  let armed = false;
  const disarm = () => {
    if (!armed) return;
    armed = false;
    clearBtn.textContent = 'Clear My Stamps';
    note.textContent = '';
  };
  clearBtn.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      clearBtn.textContent = 'Press Again to Clear';
      note.textContent = 'Press again to empty your Stamp Book, or press Done to keep your stamps.';
      return;
    }
    armed = false;
    found = new Set(); save(); render();
    clearBtn.textContent = 'Clear My Stamps';
    note.textContent = 'Your Stamp Book is empty again. Happy hunting!';
  });
  dlg.addEventListener('close', disarm);

  // ---------- The downloadable stamp picture ----------
  // Colors come from the live CSS variables, so a visitor using a colorblind palette or
  // high contrast gets a sticker sheet in those same colors.
  const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  const drawSheet = async () => {
    const W = 1080, H = 1350;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const display = '"Bagel Fat One", "Trebuchet MS", sans-serif';
    const body = '"Nunito", "Trebuchet MS", sans-serif';
    try { await Promise.all([document.fonts.load('64px "Bagel Fat One"'), document.fonts.load('800 30px "Nunito"')]); } catch (e) { /* fallback fonts are fine */ }

    const deep = cssVar('--deep') || '#2A0B3F', ink = cssVar('--deep-text') || '#FFF4FA', onBright = cssVar('--on-bright') || '#2A0B3F';
    const palette = ['--pink', '--tang', '--sun', '--mint', '--sky', '--lilac'].map(cssVar);

    // Page and glitter dots
    g.fillStyle = deep; g.fillRect(0, 0, W, H);
    g.fillStyle = cssVar('--glint') || 'rgba(192,168,255,.35)';
    for (let y = 18; y < H; y += 34) for (let x = (y / 34) % 2 ? 18 : 35; x < W; x += 34) { g.beginPath(); g.arc(x, y, 2, 0, Math.PI * 2); g.fill(); }

    // Shrinks a line's font, a pixel at a time, until it fits inside maxW, so no word runs off the edge.
    // The Bagel Fat One title is about 1,160px wide at 72px, wider than the 1,080px sheet.
    const fit = (text, weight, size, family, maxW, min = 18) => {
      do { g.font = weight + size + 'px ' + family; } while (g.measureText(text).width > maxW && --size > min);
    };
    const margin = 60;

    // Title and rainbow ribbon
    g.textAlign = 'center'; g.fillStyle = ink;
    fit('My EdgeCaseWrangler Stamp Book', '', 72, display, W - margin * 2); g.fillText('My EdgeCaseWrangler Stamp Book', W / 2, 140);
    fit('Stickers I found at EdgeCaseWrangler', '700 ', 34, body, W - margin * 2); g.fillText('Stickers I found at EdgeCaseWrangler', W / 2, 200);
    palette.forEach((col, i) => { g.fillStyle = col; g.fillRect(140 + i * 133, 236, 133, 16); });

    // Only the stickers this visitor found, packed three to a row.
    const mine = STAMPS.filter((s) => found.has(s.id));
    const cols = 3, cellW = 300, cellH = 235, left = (W - cols * cellW) / 2, top = 300;
    mine.forEach((s, i) => {
      const cx = left + (i % cols) * cellW + cellW / 2, cy = top + Math.floor(i / cols) * cellH + 90;
      let fill;
      if (s.color === 'rainbow') {
        fill = g.createLinearGradient(cx - 80, cy - 80, cx + 80, cy + 80);
        palette.forEach((col, k) => fill.addColorStop(k / (palette.length - 1), col));
      } else fill = cssVar('--' + s.color);
      g.save(); g.translate(cx, cy); g.rotate(((i % 3) - 1) * 0.08);
      g.fillStyle = ink; g.beginPath(); g.arc(6, 6, 82, 0, Math.PI * 2); g.fill();   // sticker shadow
      g.fillStyle = fill; g.beginPath(); g.arc(0, 0, 82, 0, Math.PI * 2); g.fill();
      g.lineWidth = 8; g.strokeStyle = ink; g.stroke();
      g.fillStyle = onBright; g.font = '64px ' + display; g.textBaseline = 'middle';
      g.fillText(s.glyph, 0, 4);
      g.restore();
      g.fillStyle = ink; fit(s.name, '800 ', 30, body, cellW - 16); g.textBaseline = 'alphabetic';
      g.fillText(s.name, cx, cy + 128);
    });

    g.fillStyle = ink;
    const day = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    const footer = mine.length + ' of ' + STAMPS.length + ' stickers  ·  ' + day + '  ·  edgecasewrangler.com';
    fit(footer, '700 ', 30, body, W - margin * 2); g.fillText(footer, W / 2, H - 50);
    return c;
  };

  dl.addEventListener('click', async () => {
    if (!found.size) return;
    dl.disabled = true; note.textContent = 'Making your stamp picture…';
    try {
      const canvas = await drawSheet();
      canvas.toBlob((blob) => {
        if (!blob) { note.textContent = "Your browser couldn't make the image. Try another browser?"; dl.disabled = false; return; }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'my-edgecasewrangler-stamps.png';
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        note.textContent = 'Downloaded my-edgecasewrangler-stamps.png with your ' + found.size + (found.size === 1 ? ' sticker.' : ' stickers.');
        dl.disabled = false;
      }, 'image/png');
    } catch (e) {
      note.textContent = "Something went wrong making the image. Try again?";
      dl.disabled = false;
    }
  });

  render();
}

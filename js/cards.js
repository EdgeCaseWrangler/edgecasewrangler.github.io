/*
  Flip cards and demo tours for EdgeCaseWrangler.

  Why it's written this way:
  - Both sides of every card are plain HTML in the page. Without JavaScript, visitors see
    the front and the back stacked, so nothing is ever locked away. This script hides the
    back and shows the buttons only once it's running.
  - The flip is a real <button> with aria-expanded, so keyboards reach it with Tab and
    screen readers hear whether the case study side is open. A card you can only flip by
    hovering would lock out keyboard, touch and screen reader users.
  - After a flip, focus moves to the side that just appeared, so nobody is left on a
    button that has vanished. Losing focus drops a keyboard user back at the top of the page.
  - The tour uses the browser's own <dialog> with showModal(). It keeps focus inside the
    popup, closes with Escape and returns focus to the button that opened it, for free.
  - Step changes are read out by a polite live region, and focus stays on the Next button,
    so you can press it again and again without hunting for it.
  - The demo loads in a frame only when someone asks for it, and is unloaded on close,
    so a demo never runs or makes noise in the background.
  - Text goes in with textContent, never innerHTML, the same XSS-safe habit as comfort.js.
  - It's wrapped in (() => { ... })(), a function that runs once, so its names stay private
    and an early "return" is allowed. A bare { } block can't return, and that one mistake
    would stop the whole script with a syntax error.
*/
(() => {
  const rm = () => {
    const pref = document.documentElement.dataset.rm;
    if (pref === '1') return true;
    if (pref === '0') return false;
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  /* ---------- Flip cards ---------- */
  document.querySelectorAll('.build').forEach((card) => {
    const front = card.querySelector('.face.side-front'), back = card.querySelector('.face.side-back');
    if (!front || !back) return;
    card.classList.add('flippable');
    back.hidden = true;
    card.querySelectorAll('.js-only').forEach((el) => { el.hidden = false; });
    const toFront = front.querySelector('.flip-btn'), toBack = back.querySelector('.flip-btn');

    const show = (showBack) => {
      const swap = () => {
        front.hidden = showBack;
        back.hidden = !showBack;
        toFront.setAttribute('aria-expanded', String(showBack));
        (showBack ? back : toFront).focus();
      };
      if (rm()) { swap(); return; }
      card.classList.add('turn-out');
      setTimeout(() => {
        swap();
        card.classList.remove('turn-out');
        card.classList.add('turn-in');
        setTimeout(() => card.classList.remove('turn-in'), 200);
      }, 180);
    };
    toFront.addEventListener('click', () => show(true));
    toBack.addEventListener('click', () => show(false));
  });

  /* ---------- Demo tours ---------- */
  const dlg = document.getElementById('tour');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  const $ = (id) => document.getElementById(id);
  const title = $('tour-title'), stage = $('tour-stage'), count = $('tour-count');
  const prev = $('tour-prev'), next = $('tour-next'), stepsBox = $('tour-steps');
  const demoBox = $('tour-demo'), frameBox = $('tour-frame'), tab = $('tour-tab'), again = $('tour-again');
  let steps = [], at = 0, current = null;

  const showStep = (i) => {
    at = i;
    stage.replaceChildren(steps[i].cloneNode(true));
    count.textContent = 'Step ' + (i + 1) + ' of ' + steps.length + ': ' + steps[i].dataset.title;
    prev.disabled = i === 0;
    next.textContent = i === steps.length - 1 ? 'Try the Real Demo' : 'Next';
  };
  const showTour = () => {
    frameBox.replaceChildren();
    demoBox.hidden = true;
    stepsBox.hidden = false;
    dlg.classList.remove('wide');
    showStep(0);
  };
  const showDemo = () => {
    const f = document.createElement('iframe');
    f.src = current.dataset.demo;
    f.title = current.dataset.name + ' demo';
    frameBox.replaceChildren(f);
    tab.href = current.dataset.demo;
    stepsBox.hidden = true;
    demoBox.hidden = false;
    dlg.classList.add('wide');
    again.focus();
  };

  // Visitors without JavaScript get a plain link straight to the demo instead of the tour button.
  // Once this script runs, the tour button takes over, so the fallback link comes out.
  document.querySelectorAll('.no-js').forEach((el) => el.remove());

  document.querySelectorAll('[data-tour]').forEach((btn) => {
    btn.addEventListener('click', () => {
      current = document.getElementById('tour-' + btn.dataset.tour);
      if (!current) return;
      steps = [...current.content.querySelectorAll('.tour-step')];
      title.textContent = current.dataset.name + ': Quick Tour';
      showTour();
      dlg.showModal();
      next.focus();
    });
  });
  prev.addEventListener('click', () => { if (at > 0) showStep(at - 1); });
  next.addEventListener('click', () => { if (at < steps.length - 1) showStep(at + 1); else showDemo(); });
  again.addEventListener('click', () => { showTour(); next.focus(); });
  $('tour-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => { frameBox.replaceChildren(); });
})();

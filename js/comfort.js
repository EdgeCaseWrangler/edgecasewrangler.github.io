/*
  Comfort settings for EdgeCaseWrangler.

  Why it's written this way:
  - The whole file sits inside { } so its names can't collide with anything else on the page.
  - Choices live in one OPTIONS table, and the radio buttons are built from it. Adding a new
    look means adding one line, not copying a block of HTML and forgetting to rename an id.
  - Labels are set with textContent, never innerHTML. innerHTML parses text as code, which is
    how cross-site scripting (XSS) sneaks in. It's the same habit Shields Up teaches.
  - Saving is wrapped in try/catch, because private browsing can refuse storage. When it does,
    the page still works; it just forgets your choices next visit.
*/
{
  const KEY = 'ecw-comfort';
  const root = document.documentElement;
  const OPTIONS = {
    skin: [['auto', 'Match my device'], ['day', 'Day'], ['midnight', 'Midnight'], ['calm', 'Calm'], ['contrast', 'High contrast']],
    cvd: [['none', 'Standard'], ['protan', 'Red-weak'], ['deutan', 'Green-weak'], ['tritan', 'Blue-yellow'], ['mono', 'Grayscale']],
    patterns: [['0', 'Off'], ['1', 'On']],
    font: [['playful', 'Playful'], ['lexend', 'Lexend'], ['atkinson', 'Atkinson Hyperlegible'], ['system', "My device's font"]],
    space: [['normal', 'Normal'], ['roomy', 'Roomy'], ['extra', 'Extra roomy']],
    rm: [['auto', 'Match my device'], ['1', 'Calm, no motion'], ['0', 'Sparkly']]
  };
  const DEFAULTS = { skin: 'auto', cvd: 'none', patterns: '0', font: 'playful', space: 'normal', rm: 'auto', scale: '1' };

  const load = () => {
    try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
    catch (e) { return { ...DEFAULTS }; }
  };
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked: keep going */ } };
  let state = load();

  // "Match my device" follows the viewer's dark mode, from the host page's data-theme
  // or from the operating system setting.
  const darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const resolveSkin = () => {
    if (state.skin !== 'auto') return state.skin;
    const t = root.getAttribute('data-theme');
    if (t === 'dark') return 'midnight';
    if (t === 'light') return 'day';
    return darkMQ && darkMQ.matches ? 'midnight' : 'day';
  };

  const apply = () => {
    const skin = resolveSkin();
    if (root.getAttribute('data-skin') !== skin) root.setAttribute('data-skin', skin);
    ['cvd', 'patterns', 'font', 'space'].forEach((k) => root.setAttribute('data-' + k, state[k]));
    if (state.rm === 'auto') root.removeAttribute('data-rm'); else root.setAttribute('data-rm', state.rm);
    root.style.setProperty('--scale', state.scale);
    // The slider's raw value is 0.9 to 1.5, so screen readers said "1". aria-valuetext
    // makes them say "100%", the same as the number shown beside the slider.
    const pct = Math.round(state.scale * 100) + '%';
    const out = document.getElementById('scale-out');
    if (out) out.textContent = pct;
    const slider = document.getElementById('scale');
    if (slider) slider.setAttribute('aria-valuetext', pct);
  };

  // Changing any setting earns the Comfort Keeper stamp. A custom event keeps this file
  // from needing to know how stamps work; stamps.js listens for it.
  const earnComfort = () => document.dispatchEvent(new CustomEvent('ecw:stamp', { detail: 'comfort' }));

  // Build each group of radio buttons from the OPTIONS table.
  const form = document.getElementById('comfort-form');
  form.querySelectorAll('.opts').forEach((box) => {
    const key = box.dataset.key;
    OPTIONS[key].forEach(([value, label]) => {
      const wrap = document.createElement('label');
      wrap.className = 'opt';
      const input = document.createElement('input');
      input.type = 'radio'; input.name = key; input.value = value;
      input.checked = state[key] === value;
      input.addEventListener('change', () => { state[key] = value; save(state); apply(); earnComfort(); });
      const text = document.createElement('span');
      text.textContent = label;
      wrap.append(input, text);
      box.append(wrap);
    });
  });

  const scale = document.getElementById('scale');
  scale.value = state.scale;
  scale.addEventListener('input', () => { state.scale = scale.value; save(state); apply(); earnComfort(); });

  document.getElementById('comfort-reset').addEventListener('click', () => {
    state = { ...DEFAULTS }; save(state);
    form.querySelectorAll('input[type="radio"]').forEach((i) => { i.checked = state[i.name] === i.value; });
    scale.value = state.scale; apply();
  });

  // <dialog> with showModal() traps focus, closes on Escape and hides the page behind it
  // from screen readers, all built into the browser instead of hand-rolled.
  const dlg = document.getElementById('comfort');
  // More than one button can open it, so remember which one did. Closing then puts you back
  // where you were instead of always jumping to the button at the top of the page.
  let opener = document.getElementById('comfort-open');
  document.querySelectorAll('#comfort-open, [data-comfort-open]').forEach((button) => button.addEventListener('click', () => {
    opener = button;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }));
  document.getElementById('comfort-close').addEventListener('click', () => dlg.close ? dlg.close() : dlg.removeAttribute('open'));
  dlg.addEventListener('close', () => opener.focus());

  if (darkMQ && darkMQ.addEventListener) darkMQ.addEventListener('change', apply);
  const themeWatch = new MutationObserver(apply);
  themeWatch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  // Draft helper: count highlighted placeholders and say so at the top.
  // The Quality Gate (tests/quality-gate.mjs) refuses to pass while any remain.
  const marks = document.querySelectorAll('mark.ph:not(#ph-count)').length;
  if (marks > 0) {
    document.getElementById('ph-count').textContent = marks + (marks === 1 ? ' spot' : ' spots');
    document.getElementById('draft-note').hidden = false;
  }

  apply();
}

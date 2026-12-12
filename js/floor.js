/*
  The Dance Floor, bonus stop 7.

  Why it's written this way:
  - Sound never starts by itself (WCAG 1.4.2, Audio Control). The <audio> tag has no
    autoplay and preload="none", so the song doesn't even download until someone presses
    Turn On Sound. Phone data stays untouched for everyone who never presses it.
  - Browsers block sound that starts without a tap anyway, Web Audio included (MDN's
    autoplay guide), so the AudioContext is created in the click handler, not at load.
  - With sound off, the floor still dances to a steady tempo, so visitors browsing muted
    still see the beat. With sound on, an AnalyserNode listens to the low notes (about
    45 to 140 Hz) and bumps the floor on real bass hits.
  - The shake is a 6 pixel nudge on the stage only, never the text you're reading, and it
    stops completely for calm motion (the device setting or the Comfort Settings switch).
  - Lights change at most 2.5 times a second, safely under WCAG 2.3.1's limit of 3 flashes
    a second, which protects people with photosensitive seizure disorders.
  - Anything that moves for more than 5 seconds needs a way to stop it (WCAG 2.2.2), so
    Pause Dancing is always there. The animation also sleeps when the stage is off screen
    or the tab is hidden, which saves batteries.
*/
{
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  if (stage) {
    const root = document.documentElement;
    const world = $('world'), sprite = $('sprite'), song = $('song');
    const soundBtn = $('sound-btn'), soundLabel = $('sound-label'), soundState = $('sound-state');
    const danceBtn = $('dance-btn'), calmNote = $('calm-note'), status = $('floor-status');
    const tiles = [...stage.querySelectorAll('.tiles i')];
    const speakers = [...stage.querySelectorAll('.speaker')];

    const BPM = Number(stage.dataset.bpm) || 120;
    const beatMs = 60000 / BPM;
    const MIN_GAP = 400; // ms between bumps: at most 2.5 changes a second
    stage.style.setProperty('--beat', beatMs + 'ms');

    const rmMQ = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    const motionOK = () => {
      const rm = root.getAttribute('data-rm');
      if (rm === '1') return false;
      if (rm === '0') return true;
      return !(rmMQ && rmMQ.matches);
    };

    let dancing = true, inView = false, soundOn = false;
    let ctx = null, analyser = null, bins = null, avg = 0, last = 0, nextBeat = 0, raf = 0, lit = -1;

    // One bass hit: light the next tile, thump the world, squash the dancer.
    const bump = (now) => {
      last = now;
      lit = (lit + 1) % tiles.length;
      tiles.forEach((t, i) => t.classList.toggle('lit', i === lit));
      if (!motionOK() || !world.animate) return;
      world.animate([{ transform: 'translate(0, 0)' }, { transform: 'translate(0, 6px)' }, { transform: 'translate(-2px, -1px)' }, { transform: 'translate(0, 0)' }],
        { duration: 180, easing: 'ease-out' });
      sprite.animate([{ transform: 'scale(1, 1)' }, { transform: 'scale(1.06, .92)' }, { transform: 'scale(1, 1)' }], { duration: 180, easing: 'ease-out' });
      speakers.forEach((s) => s.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }], { duration: 160 }));
    };

    const tick = (now) => {
      raf = 0;
      if (!(dancing && inView && motionOK() && !document.hidden)) return;
      if (soundOn && analyser) {
        analyser.getByteFrequencyData(bins);
        const bass = (bins[1] + bins[2] + bins[3]) / 3;
        avg = avg * 0.92 + bass * 0.08;              // a slow running average of the bass
        if (bass > avg * 1.25 && bass > 140 && now - last > MIN_GAP) bump(now);
      } else if (now >= nextBeat) {
        bump(now);
        nextBeat = now + Math.max(beatMs, MIN_GAP);
      }
      raf = requestAnimationFrame(tick);
    };
    const run = () => { if (!raf) raf = requestAnimationFrame(tick); };

    const setState = () => {
      const ok = motionOK();
      stage.classList.toggle('dancing', dancing && ok);
      danceBtn.hidden = !ok;
      calmNote.hidden = ok;
      danceBtn.textContent = dancing ? 'Pause Dancing' : 'Start Dancing';
      if (!ok || !dancing) tiles.forEach((t) => t.classList.remove('lit'));
      run();
    };

    const showSound = () => {
      soundBtn.dataset.on = String(soundOn);
      soundLabel.textContent = soundOn ? 'Turn Off Sound' : 'Turn On Sound';
      soundState.textContent = soundOn ? 'Sound is on.' : 'Sound stays off until you turn it on.';
    };

    soundBtn.addEventListener('click', async () => {
      if (soundOn) { song.pause(); return; }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!ctx && AC) {
          ctx = new AC();
          const src = ctx.createMediaElementSource(song);
          analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          bins = new Uint8Array(analyser.frequencyBinCount);
          src.connect(analyser);
          analyser.connect(ctx.destination);
        }
        if (ctx && ctx.state === 'suspended') await ctx.resume();
        song.volume = 0.7;
        await song.play();
        status.textContent = 'Playing Build and Bounce Vocal Mix.';
      } catch (e) {
        status.textContent = "The song couldn't play right now. Try again in a moment?";
      }
    });
    song.addEventListener('play', () => { soundOn = true; showSound(); run(); });
    song.addEventListener('pause', () => { soundOn = false; showSound(); status.textContent = 'Sound off.'; run(); });
    song.addEventListener('error', () => { status.textContent = "The song file didn't load."; });

    danceBtn.addEventListener('click', () => { dancing = !dancing; setState(); });

    sprite.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('ecw:stamp', { detail: 'boop' }));
      status.textContent = 'Boop! The gem sprite giggles.';
      if (motionOK() && sprite.animate) sprite.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 600, easing: 'ease-in-out' });
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => { inView = entries[0].isIntersecting; run(); }, { threshold: 0.1 }).observe(stage);
    } else inView = true;
    document.addEventListener('visibilitychange', run);
    if (rmMQ && rmMQ.addEventListener) rmMQ.addEventListener('change', setState);
    new MutationObserver(setState).observe(root, { attributes: true, attributeFilter: ['data-rm'] });

    showSound();
    setState();
  }
}

/*
  The Dance Floor, the music note at the end of the map.

  Why it's written this way:
  - Sound never starts by itself (WCAG 1.4.2, Audio Control). The music file is only
    fetched inside the Turn On Sound click handler, so it doesn't even download for anyone
    who never presses it. Phone data stays untouched for them.
  - The music is a 12.8-second loop (exactly 8 bars at 150 BPM), so it plays through Web
    Audio's AudioBufferSourceNode with loop = true. An <audio loop> tag can leave a tiny
    gap at the seam, and MP3 files carry encoder padding (silence) at both ends, so the
    loop is a lossless FLAC with 6 ms fades at the ends to stop the seam from clicking.
  - Turning sound off suspends the AudioContext instead of stopping the loop, so turning
    it back on picks up exactly where it left off.
  - Browsers block sound that starts without a tap anyway, Web Audio included (MDN's
    autoplay guide), so the AudioContext is created in the click handler, not at load.
  - With sound off, the floor still dances to a steady tempo, so visitors browsing muted
    still see the beat. With sound on, the floor follows the music's own clock
    (ctx.currentTime): the loop is exactly 150 BPM, so every beat lands on a known time.
    Turning sound off pauses that clock too, so the lights stay in step when it comes back.
  - Why the clock and not a bass detector: the first version listened for bass hits with an
    AnalyserNode. This loop's bass is so loud it maxes out the analyser's 0 to 255 scale, so
    "25% louder than average" stopped being possible a few beats in. How far the bass
    dipped between hits depended on the screen's frame rate, so it kept working on fast
    desktop screens but froze on phones and iPads running at 60 frames a second.
  - The shake is a 6 pixel nudge on the stage only, never the text you're reading, and it
    stops completely for calm motion (the device setting or the Comfort Settings switch).
  - Lights change about 2.5 times a second (one per beat), safely under WCAG 2.3.1's limit
    of 3 flashes a second, which protects people with photosensitive seizure disorders.
  - The Volume slider is a plain <input type="range">, so arrow keys, Home/End and screen
    readers work with no extra code. It works before sound is on too, so you can set it
    quiet first and never get a loud surprise. Your level is saved in your own browser.
  - Volume changes glide over a few hundredths of a second (setTargetAtTime). Jumping the
    level instantly can make a tiny click, called zipper noise, as you drag.
  - The beat comes from the music's clock, not its loudness, so turning the music down never
    makes the gem dance less. Even at 0 it still dances on the beat.
  - Anything that moves for more than 5 seconds needs a way to stop it (WCAG 2.2.2), so
    Pause Dancing is always there. The animation also sleeps when the stage is off screen
    or the tab is hidden, which saves batteries.
*/
{
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  if (stage) {
    const root = document.documentElement;
    const world = $('world'), sprite = $('sprite');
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
    const volIn = $('volume'), volOut = $('volume-out'), VOL_KEY = 'ecw-volume';
    let gain = null;
    let ctx = null, startAt = 0, lastBeat = -1, nextBeat = 0, raf = 0, lit = -1;

    // One beat: light the next tile, thump the world, squash the dancer.
    const bump = () => {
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
      if (soundOn && ctx) {
        // Which beat of the music are we on? The music's clock is the same on every device,
        // whatever the screen's frame rate, so the lights can't drift or stall.
        const beat = Math.floor((ctx.currentTime - startAt) * BPM / 60);
        if (beat !== lastBeat) { lastBeat = beat; bump(); }
      } else if (now >= nextBeat) {
        bump();
        nextBeat = now + Math.max(beatMs, MIN_GAP);
      }
      raf = requestAnimationFrame(tick);
    };
    const run = () => { if (!raf) raf = requestAnimationFrame(tick); };

    const setState = () => {
      const ok = motionOK();
      stage.classList.toggle('dancing', dancing && ok);
      $('sound-cue').classList.toggle('still', !dancing); // paused dance stills the music-cue bars too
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

    // Volume: 0 to 100 on the slider, 0 to 1 for Web Audio.
    const level = () => Number(volIn.value) / 100;
    const showVolume = () => {
      volOut.textContent = volIn.value + '%';
      volIn.setAttribute('aria-valuetext', volIn.value + ' percent');
    };
    try {
      const saved = localStorage.getItem(VOL_KEY);
      if (saved !== null && saved >= 0 && saved <= 100) volIn.value = saved;
    } catch (e) { /* storage blocked: start at 70 */ }
    showVolume();
    volIn.addEventListener('input', () => {
      showVolume();
      if (gain) gain.gain.setTargetAtTime(level(), ctx.currentTime, 0.03);
      try { localStorage.setItem(VOL_KEY, volIn.value); } catch (e) { /* storage blocked: keep going */ }
    });

    const SRC = stage.dataset.src;
    let buffer = null, loading = false;

    const setSound = (on) => { soundOn = on; showSound(); run(); };

    soundBtn.addEventListener('click', async () => {
      if (loading) return;
      try {
        if (soundOn) {
          await ctx.suspend();
          setSound(false);
          status.textContent = 'Sound off.';
          return;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) throw new Error('No Web Audio');
        if (!ctx) {
          ctx = new AC();                            // created on a tap, so the browser allows it
          gain = ctx.createGain();
          gain.gain.value = level();
          gain.connect(ctx.destination);
        }
        if (!buffer) {
          loading = true;
          status.textContent = 'Loading the music…';
          const res = await fetch(SRC);
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const data = await res.arrayBuffer();
          // The callback form keeps older Safari happy; newer browsers also return a promise.
          buffer = await new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail));
          const loop = ctx.createBufferSource();
          loop.buffer = buffer;
          loop.loop = true;                          // sample-exact looping, no gap at the seam
          loop.connect(gain);
          startAt = ctx.currentTime;                 // beat 0 of the loop starts now
          loop.start(startAt);
        }
        if (ctx.state === 'suspended') await ctx.resume();
        setSound(true);
        status.textContent = 'Playing the Build and Bounce loop.';
      } catch (e) {
        status.textContent = "The music couldn't play right now. Try again in a moment?";
      } finally {
        loading = false;
      }
    });

    // The button's label changes too, but not every screen reader reads a new label on the
    // button you're on, so the status line says what happened, like the sound button does.
    danceBtn.addEventListener('click', () => {
      dancing = !dancing; setState();
      status.textContent = dancing ? 'Dancing again.' : 'Dancing paused.';
    });

    sprite.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('ecw:stamp', { detail: 'boop' }));
      status.textContent = 'Boop! The dancing gem giggles.';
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

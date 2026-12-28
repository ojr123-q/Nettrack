/* Synthesised sound: no audio files. Browsers allow it only after a touch. The apps allow it from the start, so there the opening is heard. */
(function (root) {
  'use strict';
  let ac = null, out, mus, on = { sound: true, music: true }, next = 0, beat = 0, timer = 0;
  const PENT = [0, 2, 4, 7, 9], hz = n => 262 * Math.pow(2, n / 12), deg = i => PENT[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);
  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try {
      ac = new C(); out = ac.createGain(); out.gain.value = .5; mus = ac.createGain(); mus.gain.value = .16;
      const cp = ac.createDynamicsCompressor(); out.connect(cp); mus.connect(cp); cp.connect(ac.destination);
      next = ac.currentTime + .1; timer = setInterval(music, 120);
    } catch (e) { ac = null; }
  }
  function tone(f, d, type, v, when, dest, slide) {
    if (!ac) return;
    const t = when || ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v || .3, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(dest || out); o.start(t); o.stop(t + d + .03);
  }
  function noise(d, f, v, wait) {
    if (!ac) return;
    const n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = v; s.connect(q); q.connect(g); g.connect(out); s.start(ac.currentTime + (wait || 0));
  }
  const BASS = [-15, -15, -20, -17];
  function music() {
    if (!ac || ac.state !== 'running' || document.getElementById('intro')) return; // the opening has its own sounds
    if (next < ac.currentTime - .3) next = ac.currentTime + .05;
    while (next < ac.currentTime + .3) {
      if (on.music) {
        const bar = Math.floor(beat / 8) % 4, k = beat % 8;
        if (k === 0 || k === 5) tone(hz(BASS[bar]), .7, 'sine', .8, next, mus);
        if ([0, 3, 4, 6].includes(k) || Math.random() < .2) tone(hz(deg((bar * 2 + [0, 2, 4, 1, 5, 3, 2, 4][k]) % 8)), .32, 'triangle', .5, next, mus);
      }
      beat++; next += .24;
    }
  }
  const glass = (f, v, wait, long) => [[1, 1], [2.32, .5], [4.25, .28], [6.1, .12]].forEach(([r, a]) => tone(f * r, long / Math.sqrt(r), 'sine', v * a, ac && ac.currentTime + wait));
  const S = {
    wink: n => { tone(n ? 760 : 480, .13, 'sine', .34, 0, 0, n ? 1750 : 1150); tone(n ? 1520 : 960, .06, 'triangle', .08, ac && ac.currentTime + .07); }, // the big eye, then the small one
    lid: () => { glass(1480, .2, 0, .6); glass(1320, .24, .32, .5); glass(1390, .11, .4, .3); noise(.03, 5200, .5, .32); }, // it lifts, then lands with a rattle
    tap: () => tone(520, .07, 'triangle', .22),
    lock: n => { noise(.08, 1800, .5); tone(hz(deg(n)), .16, 'triangle', .35); },
    join: n => tone(hz(deg(n + 1)), .18, 'triangle', .32),
    bank: n => { for (let i = 0; i < Math.min(8, 2 + n); i++) tone(hz(deg(i + 2)), .26, 'triangle', .3, ac && ac.currentTime + i * .045); tone(120, .2, 'sine', .6, ac && ac.currentTime + .26, 0, 60); noise(.4, 620, .55, .26); if (n >= 8) [12, 19, 24].forEach(s => tone(hz(s), .55, 'sine', .13, ac && ac.currentTime + .4)); },
    pay: n => { tone(hz(deg(4 + Math.min(n, 9))), .16, 'triangle', .2); },
    beat: c => { tone(62 + 20 * c, .13, 'sine', .75, 0, 0, 44); tone(150 + 70 * c, .08, 'triangle', .06 + .1 * c, 0, 0, 95); }, // rises as the pike closes in
    empty: () => tone(220, .16, 'sine', .3, 0, 0, 150),
    snap: () => { noise(.22, 900, 1.2); tone(300, .35, 'sawtooth', .22, 0, 0, 60); },
    charge: () => { tone(98, .28, 'sawtooth', .14, 0, 0, 160); },
    gold: () => { tone(hz(24), .2, 'sine', .22); tone(hz(31), .3, 'sine', .22, ac && ac.currentTime + .1); },
    epic: () => [4, 7, 9].forEach((d, i) => tone(hz(deg(d)), .3, 'sine', .22, ac && ac.currentTime + .25 + i * .07)),
    omen: n => { [0, 7, 12, 19].forEach((d, i) => tone(hz(12 + d + (n > 4 ? 5 : 0)), .7, 'sine', .16, ac && ac.currentTime + i * .13)); }, // something great has swum in
    legend: () => { tone(98, .7, 'sine', .5, 0, 0, 49); [0, 4, 7, 12, 16, 19].forEach((d, i) => tone(hz(7 + d), .6, 'triangle', .24, ac && ac.currentTime + .12 + i * .075)); },
    myth: () => { noise(1.1, 300, .8, .1); tone(65, 1.2, 'sine', .6, 0, 0, 33); for (const [b, at] of [[0, .5], [5, .95], [12, 1.4]]) [0, 4, 7, 11, 14].forEach((d, i) => tone(hz(7 + b + d), .9, 'triangle', .15, ac && ac.currentTime + at + i * .05)); },
    frenzy: () => [0, 1, 2, 3, 5].forEach((d, i) => tone(hz(deg(d + 3)), .16, 'square', .12, ac && ac.currentTime + i * .08)),
    over: () => [5, 4, 2, 0].forEach((d, i) => tone(hz(deg(d)), .3, 'triangle', .3, ac && ac.currentTime + i * .13)),
    win: () => [0, 2, 4, 5, 7, 9].forEach((d, i) => tone(hz(deg(d + 2)), .28, 'triangle', .28, ac && ac.currentTime + i * .08)),
    tick: () => tone(880, .05, 'square', .08)
  };
  root.Sfx = { init, get live() { return !!ac && ac.state === 'running'; }, set: (k, v) => { on[k] = v; }, play: (n, a) => { if (ac && on.sound && S[n]) S[n](a || 0); }, suspend: () => ac && ac.suspend().catch(() => {}), resume: () => ac && ac.resume().catch(() => {}) };
})(window);

'use strict';
/* Sesler dosyasız üretilir: kısa tonlar ve süzülmüş gürültü. */
const Snd = (() => {
  let ac, out, buf;
  function on() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .5;
        const cmp = ac.createDynamicsCompressor(); out.connect(cmp); cmp.connect(ac.destination);
        buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { ac = null; }
  }
  const T = (type, f0, f1, dur, v, dl = 0) => { const t = ac.currentTime + dl, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02); };
  const N = (dur, v, ft, f0, f1, q = 1, dl = 0) => { const t = ac.currentTime + dl, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; f.type = ft; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5, dur + .03); };
  const S = {
    swing() { N(.11, .3, 'bandpass', 900, 2600, 1.4); }, swingBig() { N(.2, .42, 'bandpass', 380, 1700, 1.2); }, dodge() { N(.18, .28, 'bandpass', 1500, 380, 1); },
    hit() { N(.07, .6, 'lowpass', 3800, 500); T('triangle', 210, 70, .09, .55); }, kabza() { T('square', 1180, 940, .07, .16); T('triangle', 1870, 1500, .12, .2); T('sine', 160, 60, .1, .7); N(.05, .5, 'highpass', 2600, 1800); },
    heavy() { T('sine', 150, 42, .2, .95); N(.13, .7, 'lowpass', 2600, 240); }, power() { T('sine', 180, 36, .32, 1); N(.18, .85, 'lowpass', 5200, 300); T('triangle', 880, 860, .3, .24); T('triangle', 1320, 1300, .34, .18, .02); T('sine', 1760, 1740, .36, .12, .04); },
    perfect() { T('sine', 1320, 1320, .3, .26); T('sine', 1980, 1980, .36, .2, .05); }, block() { T('triangle', 520, 300, .11, .4); N(.07, .45, 'bandpass', 2200, 1200, 2); }, break() { N(.32, .8, 'lowpass', 3000, 160); T('sawtooth', 260, 60, .3, .3); },
    hurt() { T('sawtooth', 240, 90, .17, .32); N(.11, .55, 'lowpass', 1700, 240); }, die() { T('triangle', 380, 70, .32, .38); N(.24, .38, 'lowpass', 2000, 160); },
    cast() { T('sine', 720, 1280, .1, .15); }, rune() { T('triangle', 990, 990, .14, .18); T('triangle', 1480, 1480, .2, .14, .06); }, hum() { T('sine', 220, 262, .24, .12); }, charge() { T('sine', 260, 420, .22, .12); }, ready() { T('triangle', 1560, 1560, .12, .3); },
    fire() { N(.34, .65, 'bandpass', 500, 2400, .8); T('sawtooth', 130, 60, .26, .2); }, ice() { for (let i = 0; i < 5; i++) T('triangle', 1800 + i * 370, 1500 + i * 300, .2, .11, i * .035); N(.2, .3, 'highpass', 4000, 6500); }, fall() { T('sine', 1300, 190, .33, .2); }, meteor() { T('sine', 110, 27, .7, 1.1); N(.6, .95, 'lowpass', 2400, 90); },
    blink() { T('sine', 380, 1700, .13, .2); }, toss() { N(.24, .36, 'bandpass', 800, 1900, 2.4); }, clang() { T('triangle', 1420, 1350, .24, .24); T('triangle', 2230, 2140, .2, .14); }, catch() { T('triangle', 640, 520, .1, .3); }, raise() { N(.05, .24, 'highpass', 1800, 2600); },
    aim() { T('square', 210, 190, .03, .09); }, shoot() { T('square', 330, 80, .08, .28); N(.1, .5, 'bandpass', 2400, 700, .9); }, shootBig() { T('sine', 190, 40, .26, .95); N(.17, .8, 'lowpass', 4200, 280); T('triangle', 1320, 1300, .24, .18); }, dry() { T('square', 240, 190, .04, .12); T('square', 200, 160, .04, .1, .07); }, reload() { T('square', 190, 240, .04, .16); N(.09, .2, 'bandpass', 1400, 2600, 2); }, boom() { T('sine', 130, 34, .4, 1); N(.32, .85, 'lowpass', 3200, 140); }, zap() { T('sawtooth', 1900, 300, .11, .22); N(.1, .4, 'highpass', 3200, 6200); }, load() { T('square', 420, 640, .05, .2); T('square', 760, 760, .05, .16, .06); }, crank() { T('square', 160, 145, .03, .13); },
    warn() { T('sine', 300, 260, .14, .14); }, tick() { T('triangle', 1040, 1040, .05, .17); }, foe() { N(.13, .4, 'bandpass', 500, 1500, 1.1); }, twang() { T('triangle', 420, 170, .12, .28); }, slam() { T('sine', 100, 34, .3, .95); N(.2, .6, 'lowpass', 1100, 120); }, no() { T('square', 150, 130, .06, .1); }, win() { [523, 659, 784, 1046].forEach((f, i) => T('triangle', f, f, .4, .22, i * .1)); },
    coin() { T('triangle', 1180, 1180, .06, .16); T('triangle', 1770, 1770, .12, .15, .045); }, level() { [659, 880, 1175].forEach((f, i) => T('triangle', f, f, .3, .2, i * .07)); T('sine', 330, 330, .4, .16); }, chest() { N(.16, .4, 'bandpass', 420, 900, 2); T('triangle', 240, 330, .16, .3); [784, 988, 1318].forEach((f, i) => T('triangle', f, f, .22, .13, .1 + i * .06)); },
    door() { N(.5, .42, 'bandpass', 240, 520, 2.4); for (let i = 0; i < 5; i++) T('square', 150 + i * 12, 130, .05, .1, i * .085); }, roar() { T('sawtooth', 150, 62, .75, .5); T('sawtooth', 97, 48, .85, .45, .03); N(.7, .5, 'lowpass', 900, 200); }, forge() { T('triangle', 1650, 1500, .3, .22); T('triangle', 2480, 2300, .26, .14); N(.05, .5, 'highpass', 2200, 1600); }, ui() { T('triangle', 620, 760, .07, .16); }
  };
  const last = {};
  function play(n) { if (!ac || !CFG.sound || !S[n]) return; const t = ac.currentTime; if (t - (last[n] || -1) < .028) return; last[n] = t; try { S[n](); } catch (e) { } }
  return { on, play };
})();
sfx = Snd.play;

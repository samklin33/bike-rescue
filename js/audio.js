/* 全部用 WebAudio 合成，沒有音檔。預設靜音，按了喇叭鈕才會出聲。 */
(function (root) {
  'use strict';
  let ac = null, out = null, on = false, rainG = null, eng = null, engG = null, noiseBuf = null, next = 0, step = 0, mode = 'day';
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function init() {
    if (ac) return; const A = root.AudioContext || root.webkitAudioContext; if (!A) return;
    ac = new A(); out = ac.createGain(); out.gain.value = 0.5; const cp = ac.createDynamicsCompressor(); out.connect(cp); cp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; rainG = ac.createGain(); rainG.gain.value = 0; n.connect(f); f.connect(rainG); rainG.connect(out); n.start();
    eng = ac.createOscillator(); eng.type = 'triangle'; engG = ac.createGain(); engG.gain.value = 0; eng.connect(engG); engG.connect(out); eng.start();
  }
  function tone(f, t, d, type, v, to) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02); }
  function noise(t, d, v, fr) { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = fr; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + d); }
  const SFX = {
    xfer(e, t) { tone(hz((e.dir > 0 ? 72 : 67) + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31][Math.min(13, e.n - 1)]), t, 0.09, 'square', 0.1); },
    rescue(e, t) { [0, 4, 7, 12].forEach((n, i) => tone(hz(67 + n + Math.min(e.combo, 6)), t + i * 0.06, 0.22, 'square', 0.13)); },
    pre(e, t) { tone(hz(76), t, 0.1, 'triangle', 0.2); tone(hz(83), t + 0.08, 0.16, 'triangle', 0.2); },
    bump(e, t) { noise(t, 0.16, 0.5 * Math.min(1, e.p + 0.3), 700); tone(110, t, 0.14, 'sine', 0.4, 45); },
    scooter(e, t) { tone(900, t, 0.18, 'square', 0.08, 300); },
    honk(e, t) { for (const f of [392, 494]) { tone(f, t, 0.13, 'sawtooth', 0.12); tone(f, t + 0.16, 0.32, 'sawtooth', 0.12); } },
    tea(e, t) { [79, 83, 86, 91].forEach((n, i) => tone(hz(n), t + i * 0.05, 0.12, 'sine', 0.25)); },
    angry(e, t) { tone(220, t, 0.18, 'square', 0.07, 130); },
    storm(e, t) { noise(t, 1.6, 0.8, 260); },
    end(e, t) { },
  };
  // 垃圾車的《給愛麗絲》（貝多芬，早就公版了）
  const ELISE = [76, 75, 76, 75, 76, 71, 74, 72, 69, 0, 0, 60, 64, 69, 71, 0, 0, 64, 68, 71, 72, 0, 0, 64, 76, 75, 76, 75, 76, 71, 74, 72, 69, 0, 0, 60, 64, 69, 71, 0, 0, 64, 72, 71, 69, 0, 0, 0];
  const BASS = [45, 45, 52, 45, 41, 41, 48, 41, 43, 43, 50, 43, 40, 40, 47, 44], LEAD = [69, 0, 72, 74, 0, 76, 74, 72, 69, 0, 72, 69, 67, 0, 64, 0, 67, 0, 69, 72, 0, 74, 72, 69, 71, 0, 68, 0, 64, 0, 68, 71];
  function music(S) {
    if (ac.currentTime > next + 0.5) next = ac.currentTime + 0.05;
    while (next < ac.currentTime + 0.12) {
      const G = S.garbage;
      if (G) { const n = ELISE[step % ELISE.length], d = Math.hypot(G.x - S.truck.x, G.y - S.truck.y); if (n) tone(hz(n + 12), next, 0.24, 'square', 0.035 + 0.09 * Math.max(0, 1 - d / 1300)); next += 0.2; }
      else {
        const sp = S.stormOn ? 0.17 : S.t > 114 ? 0.135 : 0.15, b = BASS[(step >> 2) % 16], l = LEAD[step % 32];
        if (step % 4 === 0 || step % 8 === 6) tone(hz(b), next, 0.2, 'triangle', 0.26);
        if (l && (step >> 5) % 2 === 0) tone(hz(l), next, 0.13, 'square', 0.036); else if (l && step % 2 === 0) tone(hz(l + 12), next, 0.1, 'triangle', 0.07);
        if (step % 4 === 2) noise(next, 0.05, 0.1, 6000); if (step % 8 === 4) noise(next, 0.1, 0.17, 1800); next += sp;
      }
      step++;
    }
  }
  root.Sound = {
    toggle() { init(); if (!ac) return false; on = !on; if (on) ac.resume(); else ac.suspend(); return on; },
    get on() { return on; },
    event(e) { if (on && SFX[e.type]) SFX[e.type](e, ac.currentTime); },
    end(won) { if (on) (won ? [67, 71, 74, 79, 83, 86] : [67, 66, 65, 64]).forEach((n, i) => tone(hz(n), ac.currentTime + i * (won ? 0.09 : 0.24), won ? 0.3 : 0.32, 'square', 0.12)); },
    frame(S, playing) {
      if (!on) return; const t = ac.currentTime, sp = Math.hypot(S.truck.vx, S.truck.vy);
      rainG.gain.setTargetAtTime(playing ? S.storm * 0.16 : 0, t, 0.2); engG.gain.setTargetAtTime(playing ? 0.05 + sp / 9000 : 0, t, 0.08); eng.frequency.setTargetAtTime(48 + sp * 0.16, t, 0.06);
      if (playing) music(S);
    },
  };
})(self);

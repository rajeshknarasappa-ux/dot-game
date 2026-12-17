/**
 * Web Audio API neon sound synthesizer for DOT GAME.
 */
const SoundFX = (() => {
  let enabled = true;
  let ctx = null;

  function getCtx() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type = 'sine', volume = 0.08, delay = 0) {
    if (!enabled) return;
    const audio = getCtx();
    if (!audio) return;

    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isEnabled: () => enabled,
    toggle() {
      enabled = !enabled;
      if (enabled) playTone(520, 0.09, 'triangle', 0.07);
      return enabled;
    },
    playLine(isAi = false) {
      playTone(isAi ? 360 : 480, 0.09, 'triangle', 0.07);
    },
    playBox(isAi = false) {
      const base = isAi ? 392 : 587;
      playTone(base, 0.11, 'sine', 0.09, 0);
      playTone(base * 1.25, 0.14, 'sine', 0.09, 0.07);
    },
    playWin() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        playTone(f, 0.18, 'triangle', 0.09, i * 0.09);
      });
    },
    playLose() {
      [392, 349.23, 293.66].forEach((f, i) => {
        playTone(f, 0.2, 'sawtooth', 0.05, i * 0.11);
      });
    },
    playClick() {
      playTone(620, 0.05, 'sine', 0.04);
    },
  };
})();

/**
 * Short alert tone when a focus segment ends in the browser (no OS "timer" API).
 * Mirrors native notification chime intent; unlocks AudioContext after user gestures via session start.
 */
export function playFocusBoundaryWebAlert(): void {
  if (typeof window === 'undefined') return;

  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;

    const ctx = new Ctor();
    const run = () => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.18);
      osc.onended = () => void ctx.close();
    };

    if (ctx.state === 'suspended') {
      void ctx.resume().then(run);
    } else {
      run();
    }
  } catch {
    // Autoplay policy or missing Web Audio
  }
}

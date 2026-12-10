let activeAudioCtx: AudioContext | null = null;
let ringIntervalId: number | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!activeAudioCtx || activeAudioCtx.state === 'closed') {
    activeAudioCtx = new Ctx();
  }
  if (activeAudioCtx.state === 'suspended') {
    void activeAudioCtx.resume().catch(() => {});
  }
  return activeAudioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain = 0.08,
  type: OscillatorType = 'sine'
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function stopCallRinging(): void {
  if (ringIntervalId !== null) {
    window.clearInterval(ringIntervalId);
    ringIntervalId = null;
  }
}

export function startOutgoingRingback(): void {
  stopCallRinging();
  const triggerCycle = () => {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      // Soft iOS-inspired warm dual-tone ringback pulse
      playTone(ctx, 440, 0, 0.85, 0.055, 'sine');
      playTone(ctx, 480, 0, 0.85, 0.045, 'sine');
    } catch {
      // Ignore autoplay errors until next user gesture
    }
  };
  triggerCycle();
  ringIntervalId = window.setInterval(triggerCycle, 2800);
}

export function startIncomingRingtone(): void {
  stopCallRinging();
  const triggerCycle = () => {
    const ctx = getAudioContext();
    if (ctx) {
      try {
        // Gentle melodic FaceTime-inspired arpeggio chime
        playTone(ctx, 523.25, 0.0, 0.24, 0.075, 'triangle'); // C5
        playTone(ctx, 659.25, 0.14, 0.24, 0.075, 'triangle'); // E5
        playTone(ctx, 783.99, 0.28, 0.28, 0.08, 'triangle'); // G5
        playTone(ctx, 987.77, 0.44, 0.45, 0.065, 'sine'); // B5
      } catch {
        // Ignore browser autoplay restrictions before interaction
      }
    }
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([180, 120, 180]);
      }
    } catch {
      // Ignore vibration errors
    }
  };
  triggerCycle();
  ringIntervalId = window.setInterval(triggerCycle, 2400);
}

export function playCallConnectedChime(): void {
  stopCallRinging();
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 698.46, 0, 0.14, 0.06, 'sine'); // F5
    playTone(ctx, 880, 0.09, 0.22, 0.065, 'sine'); // A5
  } catch {
    // Ignore
  }
}

export function playCallEndedTone(): void {
  stopCallRinging();
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 659.25, 0, 0.12, 0.055, 'sine'); // E5
    playTone(ctx, 493.88, 0.1, 0.22, 0.05, 'sine'); // B4
  } catch {
    // Ignore
  }
}

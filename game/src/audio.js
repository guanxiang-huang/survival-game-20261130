// FERNVALE's sounds: every one is synthesized live with WebAudio — no audio
// files, no network. The context is created on the first user gesture, and
// the whole module stays silent when there is no AudioContext (headless).
let audioContext = null;
let muted = false;
let fireNoise = null;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (fireNoise !== null) fireNoise.gain.value = muted ? 0 : 0.05;
  return muted;
}

/** Create the context from a user gesture; safe to call more than once. */
export function ensureAudio() {
  if (audioContext !== null) return;
  const Ctor = window.AudioContext ?? window.webkitAudioContext;
  if (Ctor === undefined) return;
  try {
    audioContext = new Ctor();
    startFireCrackle();
  } catch {
    audioContext = null;
  }
}

function tone(frequency, duration, type, volume, slideTo) {
  if (audioContext === null || muted) return;
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(audioContext.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function noiseBurst(duration, volume, lowpass) {
  if (audioContext === null || muted) return;
  const now = audioContext.currentTime;
  const length = Math.max(1, Math.floor(audioContext.sampleRate * duration));
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = audioContext.createGain();
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(audioContext.destination);
  source.start(now);
}

/** The campfire's quiet crackle, a looped filtered-noise node. */
function startFireCrackle() {
  if (audioContext === null) return;
  const length = audioContext.sampleRate * 2;
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 420;
  const gain = audioContext.createGain();
  gain.gain.value = 0.05;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(audioContext.destination);
  source.start();
  fireNoise = { gain: gain.gain, source };
}

/** One named sound effect, called from the world's event stream. */
export function playSound(name) {
  if (audioContext === null || muted) return;
  if (audioContext.state === 'suspended') void audioContext.resume();
  switch (name) {
    case 'chop':
      noiseBurst(0.09, 0.25, 900);
      tone(140, 0.08, 'triangle', 0.18, 70);
      break;
    case 'gather':
      tone(660, 0.09, 'sine', 0.16, 990);
      tone(880, 0.12, 'sine', 0.12, 1320);
      break;
    case 'build':
      tone(110, 0.16, 'triangle', 0.25, 55);
      noiseBurst(0.12, 0.2, 500);
      break;
    case 'eat':
      tone(320, 0.07, 'square', 0.1, 240);
      tone(280, 0.09, 'square', 0.1, 200);
      break;
    case 'cook':
      tone(520, 0.14, 'sine', 0.14, 780);
      break;
    case 'hurt':
      tone(220, 0.25, 'sawtooth', 0.22, 70);
      break;
    case 'wolf-down':
      tone(520, 0.16, 'triangle', 0.18, 780);
      break;
    case 'wolf-spawn':
      tone(90, 0.6, 'sawtooth', 0.14, 55);
      break;
    case 'night':
      tone(196, 0.5, 'sine', 0.12, 147);
      tone(147, 0.7, 'sine', 0.1, 98);
      break;
    case 'day':
      tone(523, 0.16, 'sine', 0.12);
      tone(659, 0.16, 'sine', 0.12);
      tone(784, 0.3, 'sine', 0.12);
      break;
    case 'denied':
      tone(180, 0.12, 'square', 0.08, 140);
      break;
    case 'win':
      tone(523, 0.2, 'sine', 0.14);
      tone(659, 0.2, 'sine', 0.14);
      tone(784, 0.2, 'sine', 0.14);
      tone(1047, 0.5, 'sine', 0.16);
      break;
    case 'lose':
      tone(330, 0.4, 'sine', 0.14, 220);
      tone(220, 0.7, 'sine', 0.12, 110);
      break;
    default:
      break;
  }
}

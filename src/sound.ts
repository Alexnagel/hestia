// Focus sounds, made here rather than sampled: a soft wooden knock whose pitch follows
// the size of what has focus and whose place follows it across the screen.
// The TV has few audio outputs and IPTV has failed on a busy one, so the output is let
// go after a short silence, and always before an app opens.
import { STAGE_WIDTH, clamp } from './dom';

interface Note {
  frequency: number;
  volume: number;
  /** In milliseconds. */
  length: number;
  /** In seconds after the sound starts. */
  delay?: number;
  wave?: OscillatorType;
}

type Size = 'small' | 'normal' | 'large';

const RELEASE_AFTER_MS = 8000;
const CENTRE = STAGE_WIDTH / 2;
/** Larger things sound lower. */
const PITCH: Record<Size, number> = { small: 1.26, normal: 1, large: 0.8 };

let output: AudioContext | null = null;
let enabled = true;
let releaseTimer = 0;
let lastPlayed = 0;

function openOutput(): AudioContext {
  output ??= new AudioContext({ latencyHint: 'interactive' });
  if (output.state === 'suspended') void output.resume();
  clearTimeout(releaseTimer);
  releaseTimer = setTimeout(releaseSound, RELEASE_AFTER_MS);
  return output;
}

function playNote(audio: AudioContext, destination: AudioNode, start: number, note: Note): void {
  const end = start + note.length / 1000;
  const oscillator = audio.createOscillator();
  oscillator.type = note.wave ?? 'sine';
  // The quick drop in pitch is what makes it a knock
  oscillator.frequency.setValueAtTime(note.frequency * 1.35, start);
  oscillator.frequency.exponentialRampToValueAtTime(note.frequency, start + 0.006);

  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(note.volume, start + 0.0015);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  oscillator.connect(gain).connect(destination);
  oscillator.start(start);
  oscillator.stop(end + 0.01);
}

/** Plays notes at a place across the stage, unless another sound started less than `minimumGap` ms ago. */
function play(notes: Note[], x: number, minimumGap = 0): void {
  if (!enabled) return;
  const now = performance.now();
  const sinceLast = now - lastPlayed;
  if (sinceLast < minimumGap) return;
  const loudness = sinceLast < 160 ? 0.6 : 1; // softer while keys repeat
  lastPlayed = now;
  try {
    const audio = openOutput();
    const pan = audio.createStereoPanner();
    pan.pan.value = clamp((x / CENTRE - 1) * 0.6, -0.6, 0.6);
    const lowPass = audio.createBiquadFilter();
    lowPass.type = 'lowpass';
    lowPass.frequency.value = 3600;
    lowPass.connect(pan).connect(audio.destination);

    const start = audio.currentTime + 0.004;
    for (const note of notes) {
      playNote(audio, lowPass, start + (note.delay ?? 0), { ...note, volume: note.volume * loudness });
    }
  } catch {
    // No sound is better than a launcher that stops
  }
}

export function playMove(x = CENTRE, size: Size = 'normal'): void {
  const pitch = PITCH[size];
  play(
    [
      { frequency: 415 * pitch, volume: 0.09, length: 42 },
      { frequency: 1180 * pitch, volume: 0.035, length: 16, wave: 'triangle' },
    ],
    x,
    55,
  );
}

export function playSelect(x = CENTRE): void {
  play(
    [
      { frequency: 262, volume: 0.12, length: 80 },
      { frequency: 784, volume: 0.04, length: 34, wave: 'triangle' },
      { frequency: 392, volume: 0.07, length: 95, delay: 0.055 },
    ],
    x,
  );
}

export function playBack(): void {
  play(
    [
      { frequency: 330, volume: 0.08, length: 60 },
      { frequency: 220, volume: 0.08, length: 90, delay: 0.05 },
    ],
    CENTRE,
  );
}

/** There is nothing further that way. */
export function playEdge(x = CENTRE): void {
  play([{ frequency: 150, volume: 0.06, length: 45 }], x, 180);
}

/** Gives the TV its audio output back. */
export async function releaseSound(): Promise<void> {
  clearTimeout(releaseTimer);
  const closing = output;
  output = null;
  await closing?.close();
}

export function enableSound(on: boolean): void {
  enabled = on;
  if (!on) void releaseSound();
}

export function isSoundOpen(): boolean {
  return output !== null;
}

/**
 * Pitch detection using normalized autocorrelation.
 * Local-only processing - no audio ever leaves the browser.
 */

export interface PitchDetection {
  frequency: number;
  clarity: number;
}

export interface NoteInfo {
  /** MIDI note number (fractional) */
  midi: number;
  /** Nearest MIDI note number (integer) */
  midiRounded: number;
  /** Note name, e.g. "A4" */
  note: string;
  /** Note name without octave, e.g. "A" */
  noteName: string;
  octave: number;
  /** Offset from the nearest equal-tempered note, in cents (-50..50) */
  cents: number;
  frequency: number;
}

export const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

const MIN_FREQUENCY = 65; // ~C2 - below almost all human voices
const MAX_FREQUENCY = 1300; // high whistle register
const CLARITY_THRESHOLD = 0.8;

/**
 * Detects the fundamental frequency of a time-domain audio buffer.
 * Returns null when the signal is silent, too noisy, or unstable.
 */
export function detectPitch(
  input: Float32Array,
  sampleRate: number
): PitchDetection | null {
  const n = input.length;
  const maxLag = Math.floor(sampleRate / MIN_FREQUENCY);
  const minLag = Math.floor(sampleRate / MAX_FREQUENCY);
  if (n <= maxLag + 1) return null;

  // Silence gate (RMS)
  let rms = 0;
  for (let i = 0; i < n; i++) rms += input[i] * input[i];
  rms = Math.sqrt(rms / n);
  if (rms < 0.006) return null;

  const windowLength = Math.min(n - maxLag, 2048);
  const correlations = new Float32Array(maxLag + 1);
  let bestLag = -1;
  let bestCorrelation = 0;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    let energyA = 0;
    let energyB = 0;
    for (let i = 0; i < windowLength; i++) {
      const a = input[i];
      const b = input[i + lag];
      sum += a * b;
      energyA += a * a;
      energyB += b * b;
    }
    const denominator = Math.sqrt(energyA * energyB);
    const correlation = denominator === 0 ? 0 : sum / denominator;
    correlations[lag] = correlation;
    if (correlation > bestCorrelation) {
      bestCorrelation = correlation;
      bestLag = lag;
    }
  }

  if (bestLag < minLag || bestCorrelation < CLARITY_THRESHOLD) return null;

  // The global-best lag can sit at a distant multiple of the true period
  // (numerical ties at correlation ~1.0) and the raw curve is broad, so
  // scanning nearby lags by threshold alone would bias the pitch sharp.
  // Instead, take the FIRST local maximum whose correlation is close to
  // the global best - this resolves octave errors and period-multiple
  // ties without biasing the estimate.
  let period = bestLag;
  for (let lag = minLag + 1; lag < maxLag; lag++) {
    if (
      correlations[lag] > correlations[lag - 1] &&
      correlations[lag] >= correlations[lag + 1] &&
      correlations[lag] >= bestCorrelation * 0.93
    ) {
      period = lag;
      break;
    }
  }

  // Parabolic interpolation for sub-sample precision.
  let refinedLag = period;
  const y1 = correlations[period - 1] ?? correlations[period];
  const y2 = correlations[period];
  const y3 = correlations[period + 1] ?? correlations[period];
  const denom = y1 - 2 * y2 + y3;
  if (Math.abs(denom) > 1e-9) {
    const shift = (0.5 * (y1 - y3)) / denom;
    if (Math.abs(shift) < 1) refinedLag = period + shift;
  }

  return {
    frequency: sampleRate / refinedLag,
    clarity: bestCorrelation,
  };
}

/** Converts a frequency in Hz to note information. */
export function frequencyToNote(frequency: number): NoteInfo {
  const midi = 69 + 12 * Math.log2(frequency / 440);
  const midiRounded = Math.round(midi);
  const noteName = NOTE_NAMES[((midiRounded % 12) + 12) % 12];
  const octave = Math.floor(midiRounded / 12) - 1;
  return {
    midi,
    midiRounded,
    note: `${noteName}${octave}`,
    noteName,
    octave,
    cents: (midi - midiRounded) * 100,
    frequency,
  };
}

/** Converts a MIDI note number (may be fractional) to frequency in Hz. */
export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Human-friendly octave-and-semitone description, e.g. "2 octaves + 3 semitones". */
export function formatSemitones(semitones: number): string {
  const octaves = Math.floor(semitones / 12);
  const rest = semitones % 12;
  if (octaves === 0) return `${rest} semitone${rest === 1 ? "" : "s"}`;
  if (rest === 0) return `${octaves} octave${octaves === 1 ? "" : "s"}`;
  return `${octaves} octave${octaves === 1 ? "" : "s"} + ${rest} semitone${rest === 1 ? "" : "s"}`;
}

/**
 * Approximate voice-type label for a vocal range (entertainment only).
 * Based loosely on common classical ranges; explicitly NOT a diagnosis.
 */
export function classifyRange(lowMidi: number, highMidi: number): {
  label: string;
  description: string;
} {
  const span = highMidi - lowMidi;
  const center = (lowMidi + highMidi) / 2;

  if (center >= 64 && highMidi >= 79) {
    return {
      label: "Soprano-like range",
      description:
        "Your range sits high, similar to a soprano register. Many pop and musical-theatre melodies will feel comfortable.",
    };
  }
  if (center >= 59) {
    return {
      label: "Mezzo / Alto-like range",
      description:
        "Your range sits in a middle-high register, similar to mezzo-soprano or alto voices. Versatile across most pop songs.",
    };
  }
  if (center >= 52) {
    return {
      label: "Tenor-like range",
      description:
        "Your range sits in a higher male register, similar to a tenor voice.",
    };
  }
  if (center >= 45) {
    return {
      label: "Baritone-like range",
      description:
        "Your range sits in a middle-low register, similar to a baritone voice - the most common male register.",
    };
  }
  return {
    label: "Bass-like range",
    description: `Your comfortable range sits low, similar to a bass register (${span} semitones wide).`,
  };
}

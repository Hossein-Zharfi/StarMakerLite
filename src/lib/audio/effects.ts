/**
 * Voice effect engine built on the Web Audio API.
 * All processing happens in an OfflineAudioContext, entirely in the browser.
 */

import { audioBufferToWav } from "./wav";

export type EffectId =
  | "original"
  | "echo"
  | "reverb"
  | "robot"
  | "pitch-up"
  | "pitch-down"
  | "radio"
  | "megaphone";

export interface EffectDefinition {
  id: EffectId;
  name: string;
  description: string;
  supportsIntensity: boolean;
}

export const EFFECTS: EffectDefinition[] = [
  {
    id: "original",
    name: "Original",
    description: "Clean, unprocessed voice.",
    supportsIntensity: false,
  },
  {
    id: "echo",
    name: "Echo",
    description: "Classic repeating delay, like singing into a canyon.",
    supportsIntensity: true,
  },
  {
    id: "reverb",
    name: "Reverb",
    description: "Spacious room ambience, from subtle to cathedral.",
    supportsIntensity: true,
  },
  {
    id: "robot",
    name: "Robot",
    description: "Metallic ring-modulation for a machine-like voice.",
    supportsIntensity: true,
  },
  {
    id: "pitch-up",
    name: "Chipmunk",
    description: "Raises pitch for a bright, squeaky character.",
    supportsIntensity: true,
  },
  {
    id: "pitch-down",
    name: "Deep Voice",
    description: "Lowers pitch for a deep, cinematic character.",
    supportsIntensity: true,
  },
  {
    id: "radio",
    name: "Radio",
    description: "Narrow bandpass, like an old AM broadcast.",
    supportsIntensity: true,
  },
  {
    id: "megaphone",
    name: "Megaphone",
    description: "Gritty distortion with a honking mid-range.",
    supportsIntensity: true,
  },
];

function clampIntensity(intensity: number): number {
  return Math.max(0, Math.min(1, intensity));
}

/** Generates a decaying-noise impulse response for the convolver reverb. */
function buildImpulse(
  ctx: OfflineAudioContext,
  seconds: number,
  decay: number
): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(rate * seconds));
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return impulse;
}

function makeDistortionCurve(amount: number): Float32Array {
  const samples = 44100;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

/** Wires the effect chain for a source node and returns the output node. */
function buildChain(
  ctx: OfflineAudioContext,
  source: AudioBufferSourceNode,
  effect: EffectId,
  intensity: number
): AudioNode {
  const t = clampIntensity(intensity);

  switch (effect) {
    case "echo": {
      const output = ctx.createGain();
      const dry = ctx.createGain();
      dry.gain.value = 0.8;
      source.connect(dry).connect(output);

      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.22 + t * 0.08;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.15 + t * 0.5;
      const wet = ctx.createGain();
      wet.gain.value = 0.25 + t * 0.45;
      source.connect(delay);
      delay.connect(feedback).connect(delay);
      delay.connect(wet).connect(output);
      return output;
    }
    case "reverb": {
      const output = ctx.createGain();
      const dry = ctx.createGain();
      dry.gain.value = 0.85 - t * 0.35;
      source.connect(dry).connect(output);

      const convolver = ctx.createConvolver();
      convolver.buffer = buildImpulse(ctx, 1.2 + t * 2.6, 2.4 - t);
      const wet = ctx.createGain();
      wet.gain.value = 0.2 + t * 0.65;
      source.connect(convolver).connect(wet).connect(output);
      return output;
    }
    case "robot": {
      const output = ctx.createGain();
      const carrier = ctx.createGain();
      carrier.gain.value = 0.5;
      const modulator = ctx.createOscillator();
      modulator.frequency.value = 30 + t * 60;
      const modDepth = ctx.createGain();
      modDepth.gain.value = 0.35 + t * 0.45;
      modulator.connect(modDepth).connect(carrier.gain);
      source.connect(carrier);
      // A touch of the dry signal keeps the words intelligible.
      const dry = ctx.createGain();
      dry.gain.value = 0.35 - t * 0.2;
      carrier.connect(output);
      source.connect(dry).connect(output);
      modulator.start();
      return output;
    }
    case "radio": {
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.value = 1500 - t * 500;
      bandpass.Q.value = 0.8 + t * 1.6;
      const highpass = ctx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 400;
      source.connect(bandpass).connect(highpass);
      return highpass;
    }
    case "megaphone": {
      const shaper = ctx.createWaveShaper();
      shaper.curve = makeDistortionCurve(20 + t * 120);
      shaper.oversample = "2x";
      const highpass = ctx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 450 + t * 250;
      const presence = ctx.createBiquadFilter();
      presence.type = "peaking";
      presence.frequency.value = 2200;
      presence.gain.value = 6 + t * 8;
      source.connect(shaper).connect(highpass).connect(presence);
      return presence;
    }
    case "original":
    default:
      return source;
  }
}

/**
 * Renders an AudioBuffer through an effect chain.
 * Pitch effects use playback-rate shifting (duration changes accordingly).
 */
export async function applyEffect(
  buffer: AudioBuffer,
  effect: EffectId,
  intensity: number
): Promise<AudioBuffer> {
  const t = clampIntensity(intensity);
  let rate = 1;
  if (effect === "pitch-up") rate = 1 + 0.1 * Math.max(0.25, t);
  if (effect === "pitch-down") rate = 1 - 0.1 * Math.max(0.25, t);

  const needsTail = effect === "echo" || effect === "reverb";
  const sourceDuration = buffer.duration / rate;
  const tailSeconds = needsTail ? 2.5 : 0;
  const length = Math.ceil(
    (sourceDuration + tailSeconds) * buffer.sampleRate
  );

  const ctx = new OfflineAudioContext(
    buffer.numberOfChannels,
    length,
    buffer.sampleRate
  );
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;

  const chainOut = buildChain(ctx, source, effect, intensity);

  // Gentle limiter keeps every effect from clipping.
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 20;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.2;
  const makeup = ctx.createGain();
  makeup.gain.value = 1.1;

  chainOut.connect(compressor).connect(makeup).connect(ctx.destination);
  source.start(0);

  return ctx.startRendering();
}

/** Applies an effect and encodes the result as a WAV blob. */
export async function renderEffectToWav(
  buffer: AudioBuffer,
  effect: EffectId,
  intensity: number
): Promise<Blob> {
  const rendered = await applyEffect(buffer, effect, intensity);
  return audioBufferToWav(rendered);
}

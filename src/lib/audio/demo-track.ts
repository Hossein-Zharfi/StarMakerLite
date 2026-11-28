/**
 * Generates "StarMakerLite Demo Track" - an original 8-bar backing loop
 * (Am - F - C - G) rendered with an OfflineAudioContext.
 * 100% original composition, safe to bundle and redistribute.
 */

const BPM = 96;
const SAMPLE_RATE = 44100;

// Am - F - C - G, played twice
const PROGRESSION: number[][] = [
  [57, 60, 64], // Am
  [53, 57, 60], // F
  [48, 52, 55], // C
  [55, 59, 62], // G
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export async function generateDemoTrack(): Promise<AudioBuffer> {
  const beat = 60 / BPM;
  const bar = beat * 4;
  const bars = 8;
  const duration = bar * bars + 1;
  const ctx = new OfflineAudioContext(
    2,
    Math.ceil(duration * SAMPLE_RATE),
    SAMPLE_RATE
  );

  // Master chain
  const master = ctx.createGain();
  master.gain.value = 0.9;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.ratio.value = 4;
  master.connect(compressor).connect(ctx.destination);

  for (let b = 0; b < bars; b++) {
    const chord = PROGRESSION[b % PROGRESSION.length];
    const barStart = b * bar;

    // Bass: root note, one octave down, on beats 1 and 3
    for (const beatOffset of [0, 2]) {
      const t = barStart + beatOffset * beat;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = midiToFreq(chord[0] - 24);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.32, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + beat * 1.8);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + beat * 1.9);
    }

    // Pad: soft chord sustained through the bar
    for (const note of chord) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = midiToFreq(note);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, barStart);
      gain.gain.linearRampToValueAtTime(0.07, barStart + 0.25);
      gain.gain.setValueAtTime(0.07, barStart + bar - 0.3);
      gain.gain.linearRampToValueAtTime(0.0001, barStart + bar);
      osc.connect(gain).connect(master);
      osc.start(barStart);
      osc.stop(barStart + bar + 0.05);
    }

    // Arpeggio: eighth-note plucks over the chord
    const pattern = [0, 1, 2, 1, 0, 1, 2, 1];
    pattern.forEach((chordIndex, step) => {
      const t = barStart + step * (beat / 2);
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.value = midiToFreq(chord[chordIndex] + 12);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.05, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + beat * 0.45);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 2400;
      osc.connect(filter).connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + beat * 0.5);
    });

    // Soft hi-hat on off-beats (filtered noise burst)
    for (let step = 0; step < 8; step++) {
      if (step % 2 === 0) continue;
      const t = barStart + step * (beat / 2);
      const noise = ctx.createBufferSource();
      const noiseBuffer = ctx.createBuffer(1, 2000, SAMPLE_RATE);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      }
      noise.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 7000;
      const gain = ctx.createGain();
      gain.gain.value = 0.04;
      noise.connect(filter).connect(gain).connect(master);
      noise.start(t);
    }
  }

  return ctx.startRendering();
}

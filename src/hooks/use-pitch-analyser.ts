"use client";

import { useEffect, useRef, useState } from "react";
import { detectPitch, frequencyToNote, type NoteInfo } from "@/lib/audio/pitch";

export interface LivePitch {
  note: NoteInfo;
  clarity: number;
  /** RMS input level 0..1 */
  level: number;
}

export interface UsePitchAnalyserResult {
  pitch: LivePitch | null;
  analyser: AnalyserNode | null;
}

/**
 * Live pitch tracking from a MediaStream using an AnalyserNode +
 * autocorrelation. Exposes the AnalyserNode so visualizers can share it.
 */
export function usePitchAnalyser(
  stream: MediaStream | null,
  enabled: boolean
): UsePitchAnalyserResult {
  const [pitch, setPitch] = useState<LivePitch | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!stream || !enabled) {
      setPitch(null);
      setAnalyser(null);
      return;
    }

    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioContextCtor();
    const source = ctx.createMediaStreamSource(stream);
    const node = ctx.createAnalyser();
    node.fftSize = 2048;
    node.smoothingTimeConstant = 0;
    source.connect(node);
    ctxRef.current = ctx;
    setAnalyser(node);

    const buffer = new Float32Array(node.fftSize);
    let frame = 0;
    let cancelled = false;

    const loop = () => {
      if (cancelled) return;
      frame++;
      // ~30 updates per second is plenty and keeps React renders cheap.
      if (frame % 2 === 0) {
        node.getFloatTimeDomainData(buffer);
        let sum = 0;
        for (let i = 0; i < buffer.length; i++) sum += buffer[i] * buffer[i];
        const level = Math.sqrt(sum / buffer.length);
        const detection = detectPitch(buffer, ctx.sampleRate);
        if (detection) {
          setPitch({
            note: frequencyToNote(detection.frequency),
            clarity: detection.clarity,
            level,
          });
        } else {
          setPitch((previous) =>
            previous ? { ...previous, clarity: 0 } : null
          );
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    return () => {
      cancelled = true;
      setAnalyser(null);
      setPitch(null);
      source.disconnect();
      void ctx.close();
      ctxRef.current = null;
    };
  }, [stream, enabled]);

  return { pitch, analyser };
}

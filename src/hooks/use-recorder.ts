"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { extensionForMime, pickRecordingMimeType } from "@/lib/audio/download";

export type RecorderState = "idle" | "recording" | "paused";

export interface RecordingResult {
  blob: Blob;
  url: string;
  durationSeconds: number;
  extension: string;
}

export interface UseRecorderResult {
  state: RecorderState;
  elapsedSeconds: number;
  result: RecordingResult | null;
  isSupported: boolean;
  start: () => Promise<boolean>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  reset: () => void;
}

/**
 * MediaRecorder wrapper with a pause/resume state machine and timer.
 * Chunks stay in memory only; nothing is uploaded.
 */
export function useRecorder(stream: MediaStream | null): UseRecorderResult {
  const [state, setState] = useState<RecorderState>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [result, setResult] = useState<RecordingResult | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const accumulatedRef = useRef(0);
  const urlRef = useRef<string | null>(null);

  const isSupported =
    typeof MediaRecorder !== "undefined" &&
    pickRecordingMimeType() !== "";

  // Elapsed-time ticker
  useEffect(() => {
    if (state !== "recording") return;
    const timer = setInterval(() => {
      setElapsedSeconds(
        Math.floor((accumulatedRef.current + (performance.now() - startedAtRef.current)) / 1000)
      );
    }, 250);
    return () => clearInterval(timer);
  }, [state]);

  const releaseUrl = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  }, []);

  const start = useCallback(async (): Promise<boolean> => {
    if (!stream || !isSupported) return false;
    releaseUrl();
    setResult(null);
    setElapsedSeconds(0);
    accumulatedRef.current = 0;
    chunksRef.current = [];

    const mimeType = pickRecordingMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );
    } catch {
      return false;
    }

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      const mime = recorder.mimeType || mimeType || "audio/webm";
      const blob = new Blob(chunksRef.current, { type: mime });
      const url = URL.createObjectURL(blob);
      const seconds = Math.floor(accumulatedRef.current / 1000);
      urlRef.current = url;
      if (blob.size > 0) {
        setResult({
          blob,
          url,
          durationSeconds: seconds,
          extension: extensionForMime(mime),
        });
      }
    };

    recorderRef.current = recorder;
    startedAtRef.current = performance.now();
    try {
      recorder.start(250);
    } catch {
      // e.g. the track ended between permission and start - surface it
      // through the normal "could not start" path instead of throwing.
      return false;
    }
    setState("recording");
    return true;
  }, [stream, isSupported, releaseUrl]);

  const pause = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "recording") return;
    recorder.pause();
    accumulatedRef.current += performance.now() - startedAtRef.current;
    setState("paused");
  }, []);

  const resume = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "paused") return;
    recorder.resume();
    startedAtRef.current = performance.now();
    setState("recording");
  }, []);

  const stop = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    if (recorder.state === "recording") {
      accumulatedRef.current += performance.now() - startedAtRef.current;
    }
    recorder.stop();
    setState("idle");
  }, []);

  const reset = useCallback(() => {
    recorderRef.current = null;
    chunksRef.current = [];
    accumulatedRef.current = 0;
    releaseUrl();
    setResult(null);
    setElapsedSeconds(0);
    setState("idle");
  }, [releaseUrl]);

  useEffect(() => {
    return () => releaseUrl();
  }, [releaseUrl]);

  return {
    state,
    elapsedSeconds,
    result,
    isSupported,
    start,
    pause,
    resume,
    stop,
    reset,
  };
}

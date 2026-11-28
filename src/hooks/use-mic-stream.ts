"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type MicStatus =
  | "idle"
  | "requesting"
  | "granted"
  | "denied"
  | "unavailable"
  | "error";

export interface UseMicStreamResult {
  status: MicStatus;
  stream: MediaStream | null;
  errorMessage: string;
  request: () => Promise<void>;
  stop: () => void;
}

const STATUS_MESSAGES: Record<MicStatus, string> = {
  idle: "",
  requesting: "Waiting for microphone permission...",
  granted: "Microphone connected",
  denied:
    "Microphone access was denied. You can allow it in your browser's site settings and try again.",
  unavailable:
    "No microphone was found on this device, or your browser does not support audio capture.",
  error: "The microphone could not be started. Please try again.",
};

/**
 * Requests and holds a microphone MediaStream.
 * Permission is only requested after an explicit user action (request()).
 */
export function useMicStream(): UseMicStreamResult {
  const [status, setStatus] = useState<MicStatus>("idle");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
    setStatus("idle");
  }, []);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const request = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setStatus("unavailable");
      return;
    }
    setStatus("requesting");
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
        },
      });
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = mediaStream;
      setStream(mediaStream);
      setStatus("granted");
    } catch (error) {
      const err = error as DOMException;
      if (err.name === "NotFoundError" || err.name === "OverconstrainedError") {
        setStatus("unavailable");
      } else if (err.name === "NotAllowedError" || err.name === "SecurityError") {
        setStatus("denied");
      } else {
        setStatus("error");
      }
    }
  }, []);

  return {
    status,
    stream,
    errorMessage: STATUS_MESSAGES[status],
    request,
    stop,
  };
}

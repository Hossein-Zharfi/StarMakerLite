"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface OscilloscopeProps {
  analyser: AnalyserNode | null;
  className?: string;
  height?: number;
  /** Amber accent color used for the trace */
  color?: string;
}

/**
 * Lightweight canvas oscilloscope drawing the live waveform.
 * Renders an idle flat line when no analyser is connected.
 */
export function Oscilloscope({
  analyser,
  className,
  height = 96,
  color = "#f59e0b",
}: OscilloscopeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frame = 0;
    let cancelled = false;
    const buffer = analyser ? new Float32Array(analyser.fftSize) : null;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const draw = () => {
      if (cancelled) return;
      frame++;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Grid lines
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      ctx.lineWidth = Math.max(2, h * 0.03);
      ctx.strokeStyle = color;
      ctx.lineJoin = "round";
      ctx.beginPath();

      if (analyser && buffer) {
        analyser.getFloatTimeDomainData(buffer);
        const step = w / buffer.length;
        for (let i = 0; i < buffer.length; i++) {
          const y = h / 2 + buffer[i] * (h / 2) * 0.9;
          const x = i * step;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        // Idle: gentle animated line
        ctx.strokeStyle = "rgba(245,158,11,0.35)";
        for (let x = 0; x <= w; x += 4) {
          const t = frame * 0.05;
          const y = h / 2 + Math.sin(x * 0.02 + t) * h * 0.04;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [analyser, color]);

  return (
    <div
      className={cn(
        "w-full rounded-lg border border-border/60 bg-black/40 overflow-hidden",
        className
      )}
      style={{ height }}
      role="img"
      aria-label="Live audio waveform"
    >
      <canvas ref={canvasRef} className="h-full w-full" />
    </div>
  );
}

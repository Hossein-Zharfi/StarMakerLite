"use client";

import { useEffect, useRef, useState } from "react";
import {
  Guitar,
  Mic,
  MicOff,
  Square,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToolPage } from "@/components/tool-page";
import { useMicStream } from "@/hooks/use-mic-stream";
import { usePitchAnalyser } from "@/hooks/use-pitch-analyser";
import { NOTE_NAMES, midiToFrequency } from "@/lib/audio/pitch";
import { cn } from "@/lib/utils";

/** Target notes from C3 to C6. */
const TARGET_NOTES: { label: string; midi: number }[] = (() => {
  const notes: { label: string; midi: number }[] = [];
  for (let midi = 48; midi <= 84; midi++) {
    notes.push({
      label: `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`,
      midi,
    });
  }
  return notes;
})();

export function PitchDetector({ onBack }: { onBack: () => void }) {
  const mic = useMicStream();
  const { pitch } = usePitchAnalyser(mic.stream, mic.status === "granted");
  const [targetMidi, setTargetMidi] = useState<number | null>(null);
  const [targetAudio, setTargetAudio] = useState<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);

  // Live readings
  const live = pitch && pitch.clarity >= 0.8 ? pitch.note : null;
  const cents = live ? Math.max(-50, Math.min(50, live.cents)) : 0;

  // Target comparison
  const targetFreq = targetMidi !== null ? midiToFrequency(targetMidi) : null;
  const centsOff =
    live && targetMidi !== null ? (live.midi - targetMidi) * 100 : null;
  const inTune = centsOff !== null && Math.abs(centsOff) <= 15;

  // Reference tone playback
  const playTone = async () => {
    if (targetMidi === null) return;
    stopTone();
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = midiToFrequency(targetMidi);
    gain.gain.value = 0;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    gain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 0.05);
    gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
    oscillatorRef.current = osc;
    setTargetAudio(ctx);
    osc.onended = () => void ctx.close();
    setTimeout(() => stopTone(), 1400);
  };

  const stopTone = () => {
    try {
      oscillatorRef.current?.stop();
    } catch {
      /* already stopped */
    }
    oscillatorRef.current = null;
    setTargetAudio(null);
  };

  useEffect(() => {
    return () => {
      try {
        oscillatorRef.current?.stop();
      } catch {
        /* noop */
      }
    };
  }, []);

  return (
    <ToolPage
      icon={<Guitar className="h-5 w-5" aria-hidden="true" />}
      badge="Real-time pitch tracking"
      title="Pitch Detector"
      intro="See the exact note you are singing or playing, in real time. Pick a target note to check how accurately you hit it."
      onBack={onBack}
    >
      {(mic.status === "denied" || mic.status === "unavailable" || mic.status === "error") && (
        <Alert variant="destructive" className="mb-6">
          <MicOff aria-hidden="true" />
          <AlertDescription>{mic.errorMessage}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col items-center gap-2 text-center">
            <div className="font-mono text-7xl font-bold tabular-nums sm:text-8xl">
              {live ? live.note : "--"}
            </div>
            <div className="text-sm text-muted-foreground">
              {live ? `${live.frequency.toFixed(1)} Hz` : "Sing or play a note"}
            </div>

            {/* Clarity meter */}
            <div className="mt-2 flex w-64 flex-col items-center gap-1">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-150"
                  style={{ width: `${Math.min(100, (pitch?.clarity ?? 0) * 100)}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground">
                Signal clarity: {Math.round((pitch?.clarity ?? 0) * 100)}%
              </span>
            </div>

            {/* Cents needle */}
            <div className="mt-6 w-full max-w-md">
              <div className="relative h-10 rounded-lg border border-border/60 bg-muted/40">
                {/* Center marker */}
                <div className="absolute left-1/2 top-0 h-full w-0.5 -translate-x-1/2 bg-primary" aria-hidden="true" />
                <div
                  className="absolute top-1 h-8 w-1.5 rounded-full bg-foreground transition-all duration-150"
                  style={{ left: `calc(${50 + cents}% - 3px)` }}
                  aria-hidden="true"
                />
                <span className="absolute left-1 top-10 -mt-0.5 text-[10px] text-muted-foreground">
                  -50
                </span>
                <span className="absolute right-1 top-10 -mt-0.5 text-[10px] text-muted-foreground">
                  +50
                </span>
                <span className="absolute left-1/2 top-10 -mt-0.5 -translate-x-1/2 text-[10px] text-muted-foreground">
                  in tune
                </span>
              </div>
            </div>
          </div>

          {/* Target note mode */}
          <div className="mt-12 border-t border-border/60 pt-6">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Target className="h-4 w-4 text-primary" aria-hidden="true" />
              Target note mode
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose a note, listen to the reference tone and try to match it.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Select
                value={targetMidi !== null ? String(targetMidi) : ""}
                onValueChange={(value) => {
                  stopTone();
                  setTargetMidi(value ? Number(value) : null);
                }}
              >
                <SelectTrigger className="w-36" aria-label="Target note">
                  <SelectValue placeholder="Pick a note" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {TARGET_NOTES.map((note) => (
                    <SelectItem key={note.midi} value={String(note.midi)}>
                      {note.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                onClick={() => void playTone()}
                disabled={targetMidi === null}
              >
                {targetAudio ? (
                  <>
                    <Square className="mr-2 h-4 w-4" aria-hidden="true" />
                    Playing...
                  </>
                ) : (
                  "Play reference tone"
                )}
              </Button>

              {targetMidi !== null && (
                <div
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium",
                    centsOff === null
                      ? "bg-muted text-muted-foreground"
                      : inTune
                        ? "bg-emerald-500/15 text-emerald-500"
                        : "bg-amber-500/15 text-amber-500"
                  )}
                  aria-live="polite"
                >
                  {centsOff === null
                    ? "Target set - sing now"
                    : inTune
                      ? `In tune! (${centsOff >= 0 ? "+" : ""}${centsOff.toFixed(0)} cents)`
                      : `${centsOff > 0 ? "Too sharp" : "Too flat"} (${centsOff >= 0 ? "+" : ""}${centsOff.toFixed(0)} cents)`}
                </div>
              )}
            </div>
          </div>

          {/* Start button */}
          {mic.status !== "granted" && (
            <div className="mt-10 flex justify-center border-t border-border/60 pt-6">
              <Button size="lg" onClick={() => void mic.request()} disabled={mic.status === "requesting"}>
                <Mic className="mr-2 h-5 w-5" aria-hidden="true" />
                {mic.status === "requesting" ? "Waiting for permission..." : "Start pitch detector"}
              </Button>
            </div>
          )}
          {mic.status === "granted" && (
            <div className="mt-10 flex justify-center border-t border-border/60 pt-6">
              <Button variant="outline" onClick={mic.stop}>
                <Square className="mr-2 h-4 w-4" aria-hidden="true" />
                Stop microphone
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
        Pitch is detected with autocorrelation analysis, entirely on your
        device. Works best with a single clear tone in a quiet room.
      </p>
    </ToolPage>
  );
}

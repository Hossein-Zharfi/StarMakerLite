"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Mic,
  MicOff,
  RotateCcw,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ToolPage } from "@/components/tool-page";
import { useMicStream } from "@/hooks/use-mic-stream";
import { usePitchAnalyser } from "@/hooks/use-pitch-analyser";
import {
  classifyRange,
  formatSemitones,
  type NoteInfo,
} from "@/lib/audio/pitch";
import { makeFilename } from "@/lib/audio/download";
import { cn } from "@/lib/utils";

type Phase = "instructions" | "low" | "high" | "result";

/** Minimum clarity (0..1) for a pitch reading to count as stable. */
const STABLE_CLARITY = 0.85;

export function VocalRangeTest({ onBack }: { onBack: () => void }) {
  const mic = useMicStream();
  const { pitch } = usePitchAnalyser(mic.stream, mic.status === "granted");

  const [phase, setPhase] = useState<Phase>("instructions");
  const [lowNote, setLowNote] = useState<NoteInfo | null>(null);
  const [highNote, setHighNote] = useState<NoteInfo | null>(null);
  const [candidate, setCandidate] = useState<NoteInfo | null>(null);

  const candidateStartRef = useRef(0);
  const lastCandidateRef = useRef<string | null>(null);
  const stablePitch =
    pitch && pitch.clarity >= STABLE_CLARITY ? pitch.note : null;
  const stableRef = useRef<NoteInfo | null>(null);

  // Mirror the latest stable pitch into a ref for the RAF tracker.
  useEffect(() => {
    stableRef.current = stablePitch;
  }, [stablePitch]);

  // Stability tracking: a note becomes "lockable" after being held ~0.7s.
  const isTesting = phase === "low" || phase === "high";
  useEffect(() => {
    if (!isTesting) return;
    let raf = 0;
    const loop = () => {
      const note = stableRef.current;
      const now = performance.now();
      if (!note) {
        lastCandidateRef.current = null;
        setCandidate(null);
      } else if (lastCandidateRef.current !== note.note) {
        lastCandidateRef.current = note.note;
        candidateStartRef.current = now;
        setCandidate(null);
      } else if (now - candidateStartRef.current >= 700) {
        setCandidate(note);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isTesting]);

  const begin = async () => {
    if (mic.status !== "granted") {
      await mic.request();
    }
    setPhase("low");
  };

  const lock = () => {
    if (!candidate) return;
    if (phase === "low") {
      setLowNote(candidate);
      setPhase("high");
    } else {
      if (lowNote && candidate.midi <= lowNote.midi) {
        toast.error("That note is not higher than your locked low note", {
          description: "Sing your highest comfortable note, then lock it.",
        });
        return;
      }
      setHighNote(candidate);
      setPhase("result");
    }
    setCandidate(null);
  };

  const reset = () => {
    setLowNote(null);
    setHighNote(null);
    setCandidate(null);
    setPhase("instructions");
  };

  const semitones =
    lowNote && highNote ? Math.round(highNote.midi - lowNote.midi) : 0;
  const classification =
    lowNote && highNote ? classifyRange(lowNote.midiRounded, highNote.midiRounded) : null;

  const shareText =
    lowNote && highNote
      ? `My approximate vocal range on StarMakerLite: ${lowNote.note} to ${highNote.note} (${formatSemitones(
          semitones
        )}) - ${classification?.label}. Test yours at StarMakerLite!`
      : "";

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "My StarMakerLite vocal range", text: shareText });
        return;
      } catch {
        /* user cancelled */
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      toast.success("Result copied to clipboard");
    } catch {
      toast.error("Could not copy result");
    }
  };

  const downloadCard = () => {
    if (!lowNote || !highNote) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 640;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    const gradient = ctx.createLinearGradient(0, 0, 1080, 640);
    gradient.addColorStop(0, "#1c1917");
    gradient.addColorStop(1, "#0c0a09");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1080, 640);

    ctx.fillStyle = "#f59e0b";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText("StarMakerLite", 60, 90);
    ctx.fillStyle = "#a8a29e";
    ctx.font = "26px sans-serif";
    ctx.fillText("Approximate Vocal Range Result", 60, 135);

    ctx.fillStyle = "#fafaf9";
    ctx.font = "bold 120px sans-serif";
    ctx.fillText(lowNote.note, 60, 340);
    ctx.fillText(highNote.note, 60, 480);

    ctx.fillStyle = "#f59e0b";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText("LOWEST", 350, 300);
    ctx.fillText("HIGHEST", 350, 440);

    ctx.fillStyle = "#fafaf9";
    ctx.font = "32px sans-serif";
    ctx.fillText(
      `${formatSemitones(semitones)} wide · ${classification?.label ?? ""}`,
      60,
      560
    );

    ctx.fillStyle = "#78716c";
    ctx.font = "22px sans-serif";
    ctx.fillText("Approximate result for fun & practice - not a professional assessment.", 60, 605);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = makeFilename("starmakerlite-vocal-range", "png");
      anchor.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  };

  return (
    <ToolPage
      icon={<Activity className="h-5 w-5" aria-hidden="true" />}
      badge="Approximate · entertainment"
      title="Vocal Range Test"
      intro="Find the lowest and highest notes you can sing comfortably. Sing into your microphone, hold each note until it is stable, then lock it in."
      onBack={onBack}
    >
      {(mic.status === "denied" || mic.status === "unavailable" || mic.status === "error") && (
        <Alert variant="destructive" className="mb-6">
          <MicOff aria-hidden="true" />
          <AlertDescription>{mic.errorMessage}</AlertDescription>
        </Alert>
      )}

      {phase === "instructions" && (
        <Card>
          <CardContent className="p-6 sm:p-8">
            <h2 className="text-lg font-semibold">Before you start</h2>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
              <li className="flex gap-2">
                <span className="mt-1 text-primary">1.</span>
                Warm up your voice first - hum gently or sing an easy song for a
                minute.
              </li>
              <li className="flex gap-2">
                <span className="mt-1 text-primary">2.</span>
                Sing each note softly and comfortably. Never strain or force a
                note - if it hurts, stop.
              </li>
              <li className="flex gap-2">
                <span className="mt-1 text-primary">3.</span>
                Use a quiet room and get close (10-20 cm) to your microphone.
              </li>
            </ul>
            <Alert className="mt-6">
              <AlertDescription className="text-xs leading-relaxed">
                Results are approximate and depend on your microphone,
                environment, warm-up and technique. This is a fun practice tool,
                not a professional voice classification.
              </AlertDescription>
            </Alert>
            <Button size="lg" className="mt-6" onClick={() => void begin()}>
              <Mic className="mr-2 h-5 w-5" aria-hidden="true" />
              {mic.status === "granted" ? "Start the test" : "Enable mic & start"}
            </Button>
          </CardContent>
        </Card>
      )}

      {isTesting && (
        <Card>
          <CardContent className="p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-xl",
                  phase === "low" ? "bg-sky-400/15 text-sky-400" : "bg-rose-400/15 text-rose-400"
                )}
              >
                {phase === "low" ? (
                  <ArrowDown className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <ArrowUp className="h-5 w-5" aria-hidden="true" />
                )}
              </span>
              <div>
                <h2 className="text-lg font-semibold">
                  {phase === "low" ? "Sing your LOWEST comfortable note" : "Sing your HIGHEST comfortable note"}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Hold the note steady for about a second, then lock it.
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-col items-center gap-3">
              <div className="font-mono text-7xl font-bold tabular-nums">
                {stablePitch ? stablePitch.note : "--"}
              </div>
              <div className="text-sm text-muted-foreground">
                {stablePitch
                  ? `${stablePitch.frequency.toFixed(1)} Hz`
                  : "Listening... sing a steady note"}
              </div>
              <div className="flex h-2 w-64 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${Math.min(100, (pitch?.clarity ?? 0) * 100)}%` }}
                />
              </div>
              <div
                className="flex h-8 items-center gap-2 text-sm"
                aria-live="polite"
              >
                {candidate ? (
                  <span className="flex items-center gap-1.5 font-medium text-emerald-500">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Note is stable - ready to lock
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    Keep the note steady...
                  </span>
                )}
              </div>
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button size="lg" onClick={lock} disabled={!candidate}>
                <Check className="mr-2 h-5 w-5" aria-hidden="true" />
                Lock this note
              </Button>
              <Button variant="outline" size="lg" onClick={reset}>
                Start over
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {phase === "result" && lowNote && highNote && (
        <Card className="border-primary/40">
          <CardContent className="p-6 sm:p-8">
            <div className="text-center">
              <h2 className="text-lg font-semibold">Your approximate range</h2>
              <div className="mt-6 flex items-end justify-center gap-6 sm:gap-10">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-sky-400">
                    Lowest
                  </div>
                  <div className="font-mono text-5xl font-bold sm:text-6xl">
                    {lowNote.note}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {lowNote.frequency.toFixed(1)} Hz
                  </div>
                </div>
                <div className="pb-3 text-3xl text-muted-foreground" aria-hidden="true">
                  →
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-rose-400">
                    Highest
                  </div>
                  <div className="font-mono text-5xl font-bold sm:text-6xl">
                    {highNote.note}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {highNote.frequency.toFixed(1)} Hz
                  </div>
                </div>
              </div>

              <div className="mx-auto mt-8 max-w-md rounded-xl bg-muted/50 p-5 text-left">
                <div className="text-center">
                  <div className="text-2xl font-bold text-primary">
                    {formatSemitones(semitones)}
                  </div>
                  <div className="mt-1 text-sm font-medium">
                    {classification?.label}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {classification?.description}
                  </p>
                </div>
              </div>

              <p className="mx-auto mt-4 max-w-md text-xs leading-relaxed text-muted-foreground">
                Approximate result based on pitch detection. It varies with
                warm-up, time of day, technique and microphone quality - treat
                it as a fun benchmark, not a fixed voice type.
              </p>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button onClick={() => void handleShare()}>
                  <Share2 className="mr-2 h-4 w-4" aria-hidden="true" />
                  Share result
                </Button>
                <Button variant="outline" onClick={downloadCard}>
                  <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                  Download result card
                </Button>
                <Button variant="ghost" onClick={reset}>
                  <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </ToolPage>
  );
}

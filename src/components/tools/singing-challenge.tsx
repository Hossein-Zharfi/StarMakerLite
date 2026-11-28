"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Trophy,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Share2,
  Check,
  X,
  Music2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ToolPage } from "@/components/tool-page";
import { useMicStream } from "@/hooks/use-mic-stream";
import { usePitchAnalyser } from "@/hooks/use-pitch-analyser";
import { NOTE_NAMES, midiToFrequency } from "@/lib/audio/pitch";
import { cn } from "@/lib/utils";

interface Challenge {
  id: string;
  name: string;
  description: string;
  notes: number[]; // MIDI notes, original melodies
}

const CHALLENGES: Challenge[] = [
  {
    id: "warmup",
    name: "Warm-up",
    description: "4 easy notes",
    notes: [60, 62, 64, 67],
  },
  {
    id: "rising",
    name: "Rising Star",
    description: "6 notes, climbing",
    notes: [57, 60, 62, 64, 65, 69],
  },
  {
    id: "melody",
    name: "Melody Run",
    description: "8-note original melody",
    notes: [60, 62, 64, 65, 64, 62, 67, 60],
  },
];

type Status = "pick" | "running" | "result";
type NotePhase = "reference" | "sing";

const REFERENCE_MS = 1500;
const SING_WINDOW_MS = 2600;
const HIT_RATIO = 0.4;

function noteLabel(midi: number): string {
  return `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

export function SingingChallenge({ onBack }: { onBack: () => void }) {
  const mic = useMicStream();
  const { pitch } = usePitchAnalyser(mic.stream, mic.status === "granted");

  const [status, setStatus] = useState<Status>("pick");
  const [challenge, setChallenge] = useState<Challenge>(CHALLENGES[0]);
  const [noteIndex, setNoteIndex] = useState(0);
  const [notePhase, setNotePhase] = useState<NotePhase>("reference");
  const [results, setResults] = useState<boolean[]>([]);

  const framesRef = useRef({ total: 0, matched: 0 });
  const timersRef = useRef<number[]>([]);
  const oscRef = useRef<OscillatorNode | null>(null);
  const oscCtxRef = useRef<AudioContext | null>(null);

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  const stopTone = () => {
    try {
      oscRef.current?.stop();
    } catch {
      /* noop */
    }
    oscRef.current = null;
    void oscCtxRef.current?.close();
    oscCtxRef.current = null;
  };

  useEffect(() => {
    return () => {
      clearTimers();
      stopTone();
    };
  }, []);

  /** Plays a short reference tone for the current target note. */
  const playReference = useCallback(async (midi: number) => {
    const ctx = new AudioContext();
    oscCtxRef.current = ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = midiToFrequency(midi);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.2, ctx.currentTime + 0.7);
    gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 1.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    oscRef.current = osc;
    osc.stop(ctx.currentTime + 1.2);
  }, []);

  // Challenge sequence driver
  useEffect(() => {
    if (status !== "running") return;
    const target = challenge.notes[noteIndex];

    if (notePhase === "reference") {
      void playReference(target);
      const timer = window.setTimeout(() => {
        setNotePhase("sing");
        framesRef.current = { total: 0, matched: 0 };
      }, REFERENCE_MS);
      timersRef.current.push(timer);
    } else {
      const timer = window.setTimeout(() => {
        const { total, matched } = framesRef.current;
        const hit = total > 0 && matched / total >= HIT_RATIO;
        setResults((previous) => [...previous, hit]);
        if (noteIndex + 1 >= challenge.notes.length) {
          setStatus("result");
        } else {
          setNoteIndex(noteIndex + 1);
          setNotePhase("reference");
        }
      }, SING_WINDOW_MS);
      timersRef.current.push(timer);
    }
  }, [status, noteIndex, notePhase, challenge, playReference]);

  // Sample live pitch during the sing window.
  useEffect(() => {
    if (status !== "running" || notePhase !== "sing") return;
    const target = challenge.notes[noteIndex];
    framesRef.current.total++;
    if (pitch && pitch.clarity >= 0.85 && Math.abs(pitch.note.midi - target) <= 1.5) {
      framesRef.current.matched++;
    }
  }, [pitch, status, notePhase, noteIndex, challenge]);

  const start = async () => {
    if (mic.status !== "granted") {
      await mic.request();
    }
    setResults([]);
    setNoteIndex(0);
    setNotePhase("reference");
    setStatus("running");
  };

  const cancel = () => {
    clearTimers();
    stopTone();
    setStatus("pick");
  };

  const score =
    results.length > 0
      ? Math.round((results.filter(Boolean).length / results.length) * 100)
      : 0;

  const feedback =
    score >= 90
      ? { title: "Pitch perfect!", text: "Outstanding control - your voice locked onto the target notes." }
      : score >= 70
        ? { title: "Great ear!", text: "Most notes landed right on target. One more run for a perfect score?" }
        : score >= 50
          ? { title: "Solid start", text: "You matched about half the notes. Try humming the reference tone before each window." }
          : { title: "Keep practicing", text: "Pitch matching improves fast with repetition. Try the Warm-up challenge and hum along." };

  const shareText = `I scored ${score}/100 on the "${challenge.name}" singing challenge on StarMakerLite! Can you beat my pitch accuracy?`;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "My StarMakerLite challenge score", text: shareText });
        return;
      } catch {
        /* cancelled */
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      toast.success("Score copied to clipboard");
    } catch {
      toast.error("Could not copy score");
    }
  };

  const liveInTune =
    pitch && pitch.clarity >= 0.85 && status === "running" && notePhase === "sing"
      ? Math.abs(pitch.note.midi - challenge.notes[noteIndex]) <= 1.5
      : false;

  return (
    <ToolPage
      icon={<Trophy className="h-5 w-5" aria-hidden="true" />}
      badge="Transparent pitch scoring"
      title="Singing Challenge"
      intro="Listen to each reference note, then sing it back during the sing window. Your score is the share of notes you matched - measured by real pitch detection, with no mystery."
      onBack={onBack}
    >
      {(mic.status === "denied" || mic.status === "unavailable" || mic.status === "error") && (
        <Alert variant="destructive" className="mb-6">
          <MicOff aria-hidden="true" />
          <AlertDescription>{mic.errorMessage}</AlertDescription>
        </Alert>
      )}

      {status === "pick" && (
        <Card>
          <CardContent className="p-6 sm:p-8">
            <h2 className="text-lg font-semibold">1. Pick a challenge</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Challenge">
              {CHALLENGES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={challenge.id === item.id}
                  onClick={() => setChallenge(item)}
                  className={cn(
                    "rounded-xl border p-4 text-left transition-colors",
                    challenge.id === item.id
                      ? "border-primary bg-primary/10"
                      : "border-border hover:bg-accent"
                  )}
                >
                  <Music2
                    className={cn(
                      "h-5 w-5",
                      challenge.id === item.id ? "text-primary" : "text-muted-foreground"
                    )}
                    aria-hidden="true"
                  />
                  <span className="mt-2 block font-medium">{item.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {item.description}
                  </span>
                  <span className="mt-2 flex flex-wrap gap-1">
                    {item.notes.map((note, i) => (
                      <span
                        key={i}
                        className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]"
                      >
                        {noteLabel(note)}
                      </span>
                    ))}
                  </span>
                </button>
              ))}
            </div>

            <h2 className="mt-8 text-lg font-semibold">2. How scoring works</h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
              <li className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                Each note plays as a reference tone, then you get a sing window
                of about 2.5 seconds.
              </li>
              <li className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                A note counts as hit when your detected pitch stays within 1.5
                semitones for at least 40% of the window.
              </li>
              <li className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                Score = matched notes / total notes. It measures pitch
                accuracy only - not tone, emotion or style.
              </li>
            </ul>

            <Button size="lg" className="mt-8" onClick={() => void start()}>
              <Play className="mr-2 h-5 w-5" aria-hidden="true" />
              {mic.status === "granted" ? "Start challenge" : "Enable mic & start"}
            </Button>
          </CardContent>
        </Card>
      )}

      {status === "running" && (
        <Card className="border-primary/40">
          <CardContent className="p-6 sm:p-8">
            {/* Note lane */}
            <div className="flex flex-wrap justify-center gap-2" aria-label="Challenge notes">
              {challenge.notes.map((note, i) => (
                <span
                  key={i}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 font-mono text-sm transition-colors",
                    i < noteIndex && "border-border bg-muted text-muted-foreground",
                    i === noteIndex &&
                      "border-primary bg-primary/10 text-base font-bold text-primary",
                    i > noteIndex && "border-border/60 text-muted-foreground",
                    i < noteIndex && results[i] === true && "border-emerald-500/50 bg-emerald-500/10 text-emerald-500",
                    i < noteIndex && results[i] === false && "border-rose-500/50 bg-rose-500/10 text-rose-500"
                  )}
                >
                  {noteLabel(note)}
                  {i < noteIndex && (
                    results[i] ? (
                      <Check className="ml-1 inline h-3 w-3" aria-hidden="true" />
                    ) : (
                      <X className="ml-1 inline h-3 w-3" aria-hidden="true" />
                    )
                  )}
                </span>
              ))}
            </div>

            <div className="mt-8 flex flex-col items-center gap-3 text-center">
              {notePhase === "reference" ? (
                <>
                  <p className="text-sm uppercase tracking-wide text-muted-foreground">
                    Listen...
                  </p>
                  <div className="font-mono text-7xl font-bold text-primary">
                    {noteLabel(challenge.notes[noteIndex])}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    This is your target note
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm uppercase tracking-wide text-muted-foreground">
                    Sing now!
                  </p>
                  <div
                    className={cn(
                      "font-mono text-7xl font-bold transition-colors",
                      liveInTune ? "text-emerald-500" : "text-foreground"
                    )}
                    aria-live="off"
                  >
                    {pitch && pitch.clarity >= 0.85 ? pitch.note.note : "--"}
                  </div>
                  <div
                    className="flex h-2 w-56 overflow-hidden rounded-full bg-muted"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.min(100, (pitch?.clarity ?? 0) * 100)}%` }}
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {liveInTune ? "You are on the note - hold it!" : "Match the target note"}
                  </p>
                </>
              )}
            </div>

            <div className="mt-8 flex justify-center">
              <Button variant="outline" onClick={cancel}>
                Quit challenge
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {status === "result" && (
        <Card className="border-primary/40">
          <CardContent className="p-6 text-center sm:p-8">
            <p className="text-sm uppercase tracking-wide text-muted-foreground">
              Challenge complete
            </p>
            <div className="mt-4 font-mono text-7xl font-bold text-primary tabular-nums">
              {score}
              <span className="text-2xl text-muted-foreground">/100</span>
            </div>
            <h2 className="mt-3 text-xl font-bold">{feedback.title}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              {feedback.text}
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {challenge.notes.map((note, i) => (
                <span
                  key={i}
                  className={cn(
                    "flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-sm",
                    results[i]
                      ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-500"
                      : "border-rose-500/50 bg-rose-500/10 text-rose-500"
                  )}
                >
                  {noteLabel(note)}
                  {results[i] ? (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <X className="h-3 w-3" aria-hidden="true" />
                  )}
                </span>
              ))}
            </div>

            <p className="mx-auto mt-6 max-w-md text-xs leading-relaxed text-muted-foreground">
              This score measures pitch accuracy against simple reference tones
              only. It does not judge tone quality, emotion or musicality -
              keep singing for the joy of it.
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button onClick={() => void handleShare()}>
                <Share2 className="mr-2 h-4 w-4" aria-hidden="true" />
                Share score
              </Button>
              <Button variant="outline" onClick={() => void start()}>
                <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                Try again
              </Button>
              <Button variant="ghost" onClick={() => setStatus("pick")}>
                Pick another challenge
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </ToolPage>
  );
}

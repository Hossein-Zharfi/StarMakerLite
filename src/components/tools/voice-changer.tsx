"use client";

import { useRef, useState } from "react";
import {
  Mic,
  Upload,
  Download,
  Play,
  Square,
  Loader2,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ToolPage } from "@/components/tool-page";
import { Oscilloscope } from "@/components/audio/oscilloscope";
import { useMicStream } from "@/hooks/use-mic-stream";
import { useRecorder } from "@/hooks/use-recorder";
import { usePitchAnalyser } from "@/hooks/use-pitch-analyser";
import {
  EFFECTS,
  applyEffect,
  type EffectId,
} from "@/lib/audio/effects";
import { audioBufferToWav, blobToAudioBuffer } from "@/lib/audio/wav";
import { downloadBlob, makeFilename, formatDuration } from "@/lib/audio/download";
import { cn } from "@/lib/utils";

interface SourceAudio {
  buffer: AudioBuffer;
  url: string;
  label: string;
}

export function VoiceChanger({ onBack }: { onBack: () => void }) {
  const mic = useMicStream();
  const recorder = useRecorder(mic.stream);
  const { analyser } = usePitchAnalyser(mic.stream, mic.status === "granted");

  const [source, setSource] = useState<SourceAudio | null>(null);
  const [effect, setEffect] = useState<EffectId>("echo");
  const [intensity, setIntensity] = useState(60);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{ url: string; blob: Blob } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const playingRef = useRef<AudioBufferSourceNode | null>(null);
  const stopperRef = useRef<(() => void) | null>(null);

  const currentEffect = EFFECTS.find((e) => e.id === effect)!;

  const loadFile = async (file: File) => {
    if (!file.type.startsWith("audio/") && !/\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(file.name)) {
      toast.error("Unsupported file", {
        description: "Please choose an audio file (MP3, WAV, OGG, M4A...).",
      });
      return;
    }
    try {
      const buffer = await blobToAudioBuffer(file);
      installSource(buffer, file.name);
    } catch {
      toast.error("Could not decode this audio file", {
        description: "Try a different format such as MP3, WAV or OGG.",
      });
    }
  };

  const installSource = (buffer: AudioBuffer, label: string) => {
    stopPlayback();
    setResult(null);
    const blob = audioBufferToWav(buffer);
    const url = URL.createObjectURL(blob);
    setSource({ buffer, url, label });
  };

  // When a recording finishes, adopt it as the source.
  const adoptRecording = async () => {
    if (!recorder.result) return;
    try {
      const buffer = await blobToAudioBuffer(recorder.result.blob);
      installSource(buffer, "Your recording");
      recorder.reset();
    } catch {
      toast.error("Could not decode the recording");
    }
  };

  /** Plays an AudioBuffer through a live AudioContext (or dry source). */
  const playBuffer = async (buffer: AudioBuffer, withEffect: boolean) => {
    stopPlayback();
    const ctx = new AudioContext();
    const sourceNode = ctx.createBufferSource();
    sourceNode.buffer = buffer;
    if (withEffect) {
      // Result is pre-rendered WAV; play plainly.
      sourceNode.connect(ctx.destination);
    } else {
      sourceNode.connect(ctx.destination);
    }
    sourceNode.start();
    playingRef.current = sourceNode;
    stopperRef.current = () => {
      try {
        sourceNode.stop();
      } catch {
        /* already stopped */
      }
      void ctx.close();
    };
    sourceNode.onended = () => {
      void ctx.close();
      if (playingRef.current === sourceNode) playingRef.current = null;
    };
  };

  const stopPlayback = () => {
    stopperRef.current?.();
    stopperRef.current = null;
    playingRef.current = null;
  };

  const process = async () => {
    if (!source) return;
    stopPlayback();
    setProcessing(true);
    setResult(null);
    try {
      const rendered = await applyEffect(source.buffer, effect, intensity / 100);
      const blob = audioBufferToWav(rendered);
      const url = URL.createObjectURL(blob);
      setResult({ url, blob });
      toast.success(`${currentEffect.name} applied`, {
        description: "Preview the result below.",
      });
    } catch {
      toast.error("Processing failed", {
        description: "Please try a shorter audio file.",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    downloadBlob(result.blob, makeFilename(`starmakerlite-${effect}`, "wav"));
    toast.success("Processed audio downloaded");
  };

  return (
    <ToolPage
      icon={<Wand2 className="h-5 w-5" aria-hidden="true" />}
      badge="8 studio effects"
      title="Voice Changer"
      intro="Record your voice or import an audio file, pick an effect, tune the intensity and download the result as a WAV file. All effects are rendered locally with the Web Audio API."
      onBack={onBack}
    >
      {/* Step 1: source */}
      <Card className="mb-6">
        <CardContent className="p-6">
          <h2 className="text-base font-semibold">1. Record or import audio</h2>

          {!source ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-dashed border-border p-5">
                <h3 className="text-sm font-medium">Record new audio</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Use your microphone to record a clip.
                </p>
                <Oscilloscope analyser={analyser} height={64} className="mt-3" />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {recorder.state === "idle" && (
                    <Button
                      size="sm"
                      onClick={async () => {
                        if (!mic.stream) {
                          await mic.request();
                          return;
                        }
                        const ok = await recorder.start();
                        if (!ok) toast.error("Could not start recording");
                      }}
                    >
                      <Mic className="mr-2 h-4 w-4" aria-hidden="true" />
                      {mic.stream ? "Record" : "Enable mic & record"}
                    </Button>
                  )}
                  {recorder.state === "recording" && (
                    <>
                      <span className="font-mono text-sm tabular-nums text-destructive">
                        {formatDuration(recorder.elapsedSeconds)}
                      </span>
                      <Button size="sm" variant="destructive" onClick={recorder.stop}>
                        <Square className="mr-1 h-4 w-4" aria-hidden="true" />
                        Stop
                      </Button>
                    </>
                  )}
                  {recorder.result && recorder.state === "idle" && (
                    <Button size="sm" variant="secondary" onClick={() => void adoptRecording()}>
                      Use recording ({formatDuration(recorder.result.durationSeconds)})
                    </Button>
                  )}
                </div>
                {mic.status === "denied" && (
                  <p className="mt-2 text-xs text-destructive">
                    Microphone access denied. Allow it in your browser settings.
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-dashed border-border p-5">
                <h3 className="text-sm font-medium">Import an audio file</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  MP3, WAV, OGG, M4A - stays on your device.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
                  Choose file
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void loadFile(file);
                    event.target.value = "";
                  }}
                  aria-label="Import audio file"
                />
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/40 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{source.label}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDuration(source.buffer.duration)} -{" "}
                  {source.buffer.sampleRate.toLocaleString()} Hz
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void playBuffer(source.buffer, false)}
                >
                  <Play className="mr-2 h-4 w-4" aria-hidden="true" />
                  Play original
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    stopPlayback();
                    setSource(null);
                    setResult(null);
                  }}
                >
                  Replace
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step 2: effect */}
      <Card className="mb-6">
        <CardContent className="p-6">
          <h2 className="text-base font-semibold">2. Choose an effect</h2>
          <div
            className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
            role="radiogroup"
            aria-label="Voice effect"
          >
            {EFFECTS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={effect === item.id}
                onClick={() => {
                  setEffect(item.id);
                  setResult(null);
                }}
                className={cn(
                  "rounded-lg border p-3 text-left transition-colors",
                  effect === item.id
                    ? "border-primary bg-primary/10"
                    : "border-border hover:bg-accent"
                )}
              >
                <span className="block text-sm font-medium">{item.name}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                  {item.description}
                </span>
              </button>
            ))}
          </div>

          {currentEffect.supportsIntensity && (
            <div className="mt-6 max-w-md">
              <div className="flex items-center justify-between">
                <label htmlFor="intensity" className="text-sm font-medium">
                  Effect intensity
                </label>
                <span className="text-sm tabular-nums text-muted-foreground">
                  {intensity}%
                </span>
              </div>
              <Slider
                id="intensity"
                min={0}
                max={100}
                step={1}
                value={[intensity]}
                onValueChange={(value) => {
                  setIntensity(value[0]);
                  setResult(null);
                }}
                className="mt-3"
              />
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              onClick={() => void process()}
              disabled={!source || processing}
            >
              {processing ? (
                <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Wand2 className="mr-2 h-5 w-5" aria-hidden="true" />
              )}
              {processing ? "Processing..." : "Apply effect"}
            </Button>
            {!source && (
              <span className="text-xs text-muted-foreground">
                Record or import audio first.
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Step 3: result */}
      {result && (
        <Card className="mb-6 border-primary/40">
          <CardContent className="p-6">
            <h2 className="text-base font-semibold">
              Result: {currentEffect.name}
              {currentEffect.supportsIntensity ? ` at ${intensity}%` : ""}
            </h2>
            <audio src={result.url} controls className="mt-3 w-full" aria-label="Processed audio preview" />
            <div className="mt-4 flex flex-wrap gap-3">
              <Button onClick={handleDownload}>
                <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                Download WAV
              </Button>
              {source && (
                <Button variant="outline" onClick={() => void playBuffer(source.buffer, false)}>
                  <Play className="mr-2 h-4 w-4" aria-hidden="true" />
                  Compare original
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Alert>
        <AlertDescription className="text-xs leading-relaxed">
          Effects are synthesized in real time by the Web Audio API. Pitch
          effects use playback-rate shifting, so tempo changes with pitch.
          Downloads are 16-bit WAV files that play on virtually any device.
        </AlertDescription>
      </Alert>
    </ToolPage>
  );
}

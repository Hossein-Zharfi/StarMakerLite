"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Music,
  Upload,
  Play,
  Pause,
  Square,
  Mic,
  MicOff,
  Download,
  Headphones,
  Loader2,
  Disc3,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ToolPage } from "@/components/tool-page";
import { Oscilloscope } from "@/components/audio/oscilloscope";
import { useMicStream } from "@/hooks/use-mic-stream";
import { useRecorder } from "@/hooks/use-recorder";
import { generateDemoTrack } from "@/lib/audio/demo-track";
import { blobToAudioBuffer } from "@/lib/audio/wav";
import { downloadBlob, makeFilename, formatDuration } from "@/lib/audio/download";

export function KaraokeStudio({ onBack }: { onBack: () => void }) {
  const mic = useMicStream();

  const [track, setTrack] = useState<AudioBuffer | null>(null);
  const [trackLabel, setTrackLabel] = useState("");
  const [generating, setGenerating] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(80);
  const [monitor, setMonitor] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const trackGainRef = useRef<GainNode | null>(null);
  const micGainRef = useRef<GainNode | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const mixDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  const startedAtRef = useRef(0);
  const offsetRef = useRef(0);
  const rafRef = useRef(0);

  const [mixStream, setMixStream] = useState<MediaStream | null>(null);
  const recorder = useRecorder(mixStream);

  const ensureContext = useCallback((): AudioContext => {
    if (!ctxRef.current) {
      const ctx = new AudioContext();
      ctxRef.current = ctx;

      const analyserNode = ctx.createAnalyser();
      analyserNode.fftSize = 2048;

      const trackGain = ctx.createGain();
      trackGain.connect(analyserNode);
      analyserNode.connect(ctx.destination);

      const mixDest = ctx.createMediaStreamDestination();
      analyserNode.connect(mixDest);

      trackGainRef.current = trackGain;
      mixDestRef.current = mixDest;
      analyserRef.current = analyserNode;
      setAnalyser(analyserNode);
      setMixStream(mixDest.stream);
    }
    return ctxRef.current;
  }, []);

  // Attach/detach the microphone to the mix when granted.
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    if (mic.stream) {
      const source = ctx.createMediaStreamSource(mic.stream);
      const gain = ctx.createGain();
      gain.gain.value = monitor ? 0.85 : 0;
      source.connect(gain);
      gain.connect(mixDestRef.current!);
      gain.connect(ctx.destination);
      micSourceRef.current = source;
      micGainRef.current = gain;
    } else {
      micSourceRef.current?.disconnect();
      micGainRef.current?.disconnect();
      micSourceRef.current = null;
      micGainRef.current = null;
    }
  }, [mic.stream]);

  useEffect(() => {
    if (micGainRef.current) {
      micGainRef.current.gain.value = monitor ? 0.85 : 0;
    }
  }, [monitor]);

  // Playhead ticker
  useEffect(() => {
    if (!playing || !track) return;
    const tick = () => {
      const elapsed = offsetRef.current + (performance.now() - startedAtRef.current) / 1000;
      if (elapsed >= track.duration) {
        stopPlayback();
        setCurrentTime(0);
        offsetRef.current = 0;
        return;
      }
      setCurrentTime(elapsed);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [playing, track]);

  const startPlayback = (offset: number) => {
    if (!track) return;
    const ctx = ensureContext();
    void ctx.resume();
    sourceRef.current?.stop();
    const source = ctx.createBufferSource();
    source.buffer = track;
    source.connect(trackGainRef.current!);
    source.start(0, offset);
    sourceRef.current = source;
    startedAtRef.current = performance.now();
    offsetRef.current = offset;
    setPlaying(true);
    source.onended = () => {
      if (sourceRef.current === source && playing) {
        setPlaying(false);
        setCurrentTime(0);
        offsetRef.current = 0;
      }
    };
  };

  const stopPlayback = () => {
    cancelAnimationFrame(rafRef.current);
    try {
      sourceRef.current?.stop();
    } catch {
      /* already stopped */
    }
    sourceRef.current = null;
    setPlaying(false);
  };

  const togglePlay = () => {
    if (playing) {
      stopPlayback();
      offsetRef.current = currentTime;
    } else {
      startPlayback(offsetRef.current >= (track?.duration ?? 0) ? 0 : offsetRef.current);
    }
  };

  const seek = (value: number[]) => {
    const time = value[0];
    stopPlayback();
    offsetRef.current = time;
    setCurrentTime(time);
    if (playing) startPlayback(time);
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const buffer = await generateDemoTrack();
      stopPlayback();
      setTrack(buffer);
      setTrackLabel("StarMakerLite Demo Track (original)");
      setCurrentTime(0);
      offsetRef.current = 0;
      toast.success("Demo track ready", {
        description: "An original StarMakerLite backing track, free to use.",
      });
    } catch {
      toast.error("Could not generate the demo track");
    } finally {
      setGenerating(false);
    }
  };

  const handleUpload = async (file: File) => {
    try {
      const buffer = await blobToAudioBuffer(file);
      stopPlayback();
      setTrack(buffer);
      setTrackLabel(file.name);
      setCurrentTime(0);
      offsetRef.current = 0;
    } catch {
      toast.error("Could not decode this audio file", {
        description: "Use MP3, WAV, OGG or M4A files that you own.",
      });
    }
  };

  const startRecording = async () => {
    ensureContext();
    if (playing) {
      offsetRef.current = currentTime;
      startPlayback(offsetRef.current);
    }
    const ok = await recorder.start();
    if (!ok) toast.error("Could not start recording");
  };

  const handleDownload = () => {
    if (!recorder.result) return;
    downloadBlob(
      recorder.result.blob,
      makeFilename("starmakerlite-karaoke", recorder.result.extension)
    );
    toast.success("Performance downloaded");
  };

  // Cleanup
  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      void ctxRef.current?.close();
    };
  }, []);

  return (
    <ToolPage
      icon={<Music className="h-5 w-5" aria-hidden="true" />}
      badge="Sing along · record your performance"
      title="Karaoke Studio"
      intro="Play a backing track, sing along with live mic monitoring, and record your full performance - vocals and track mixed together. Bring your own audio or use our original demo track."
      onBack={onBack}
    >
      {/* Track selection */}
      <Card className="mb-6">
        <CardContent className="p-6">
          <h2 className="text-base font-semibold">1. Choose a backing track</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={generating}
              className="flex items-center gap-4 rounded-xl border border-dashed border-border p-4 text-left transition-colors hover:bg-accent disabled:opacity-60"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                {generating ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Disc3 className="h-5 w-5" aria-hidden="true" />
                )}
              </span>
              <span>
                <span className="block text-sm font-medium">
                  StarMakerLite Demo Track
                </span>
                <span className="block text-xs text-muted-foreground">
                  Original 8-bar loop (Am-F-C-G) - free to use
                </span>
              </span>
            </button>

            <label className="flex cursor-pointer items-center gap-4 rounded-xl border border-dashed border-border p-4 transition-colors hover:bg-accent">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Upload className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-medium">
                  Import your own track
                </span>
                <span className="block text-xs text-muted-foreground">
                  MP3, WAV, OGG, M4A - only audio you have rights to use
                </span>
              </span>
              <input
                type="file"
                accept="audio/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleUpload(file);
                  event.target.value = "";
                }}
                aria-label="Import backing track"
              />
            </label>
          </div>

          {track && (
            <p className="mt-4 text-sm text-muted-foreground">
              Loaded: <span className="font-medium text-foreground">{trackLabel}</span>{" "}
              ({formatDuration(track.duration)})
            </p>
          )}
        </CardContent>
      </Card>

      {/* Player */}
      <Card className="mb-6">
        <CardContent className="p-6">
          <h2 className="text-base font-semibold">2. Player</h2>

          <Oscilloscope analyser={analyser} height={88} className="mt-4" />

          <div className="mt-4 flex items-center gap-3">
            <Button
              size="icon"
              className="h-12 w-12 rounded-full"
              onClick={togglePlay}
              disabled={!track}
              aria-label={playing ? "Pause track" : "Play track"}
            >
              {playing ? (
                <Pause className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Play className="ml-0.5 h-5 w-5" aria-hidden="true" />
              )}
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                stopPlayback();
                offsetRef.current = 0;
                setCurrentTime(0);
              }}
              disabled={!track}
              aria-label="Stop and rewind"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
            </Button>
            <span className="w-20 text-center font-mono text-sm tabular-nums">
              {formatDuration(currentTime)} / {formatDuration(track?.duration ?? 0)}
            </span>
            <Slider
              value={[currentTime]}
              max={track?.duration ?? 1}
              step={0.01}
              onValueChange={seek}
              disabled={!track}
              className="flex-1"
              aria-label="Track position"
            />
            <div className="hidden items-center gap-2 sm:flex">
              <Label htmlFor="track-volume" className="text-xs text-muted-foreground">
                Vol
              </Label>
              <Slider
                id="track-volume"
                value={[volume]}
                max={100}
                onValueChange={(value) => {
                  setVolume(value[0]);
                  if (trackGainRef.current) {
                    trackGainRef.current.gain.value = value[0] / 100;
                  }
                }}
                className="w-24"
                aria-label="Track volume"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Microphone + recording */}
      <Card className="mb-6">
        <CardContent className="p-6">
          <h2 className="text-base font-semibold">3. Sing & record</h2>

          {(mic.status === "denied" || mic.status === "unavailable" || mic.status === "error") && (
            <Alert variant="destructive" className="mt-4">
              <MicOff aria-hidden="true" />
              <AlertDescription>{mic.errorMessage}</AlertDescription>
            </Alert>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {mic.status !== "granted" ? (
              <Button
                onClick={() => void mic.request()}
                disabled={mic.status === "requesting"}
              >
                <Mic className="mr-2 h-4 w-4" aria-hidden="true" />
                {mic.status === "requesting"
                  ? "Waiting for permission..."
                  : "Enable microphone"}
              </Button>
            ) : (
              <div className="flex items-center gap-6">
                <span className="flex items-center gap-2 text-sm text-emerald-500">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />
                  Mic live
                </span>
                <div className="flex items-center gap-2">
                  <Switch
                    id="monitor"
                    checked={monitor}
                    onCheckedChange={setMonitor}
                    aria-label="Microphone monitoring"
                  />
                  <Label htmlFor="monitor" className="flex items-center gap-1.5 text-sm">
                    <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                    Mic monitoring
                  </Label>
                </div>
              </div>
            )}
          </div>
          {monitor && (
            <p className="mt-2 text-xs text-amber-500">
              Wear headphones to avoid echo/feedback from your speakers.
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border/60 pt-5">
            {recorder.state === "idle" && (
              <Button
                onClick={() => void startRecording()}
                disabled={!track || !mic.stream}
              >
                <Mic className="mr-2 h-4 w-4" aria-hidden="true" />
                Record performance
              </Button>
            )}
            {recorder.state === "recording" && (
              <>
                <span className="flex items-center gap-2 font-mono text-sm text-destructive">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-destructive" aria-hidden="true" />
                  REC {formatDuration(recorder.elapsedSeconds)}
                </span>
                <Button variant="destructive" onClick={recorder.stop}>
                  <Square className="mr-2 h-4 w-4" aria-hidden="true" />
                  Stop recording
                </Button>
              </>
            )}
            {!track && mic.status === "granted" && (
              <span className="text-xs text-muted-foreground">
                Load a track first, then record.
              </span>
            )}
          </div>

          {recorder.result && (
            <div className="mt-5 rounded-xl border border-border/70 bg-muted/40 p-4">
              <h3 className="text-sm font-semibold">Your performance</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {formatDuration(recorder.result.durationSeconds)} · vocals + track mix
              </p>
              <audio
                src={recorder.result.url}
                controls
                className="mt-3 w-full"
                aria-label="Performance playback"
              />
              <div className="mt-3 flex flex-wrap gap-3">
                <Button size="sm" onClick={handleDownload}>
                  <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                  Download
                </Button>
                <Button size="sm" variant="outline" onClick={recorder.reset}>
                  Discard
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Alert>
        <AlertDescription className="text-xs leading-relaxed">
          Only sing along to tracks you own or have permission to use. Your
          performance recording is created locally and never uploaded.
        </AlertDescription>
      </Alert>
    </ToolPage>
  );
}

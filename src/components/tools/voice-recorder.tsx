"use client";

import { Mic, MicOff, Pause, Play, Square, Download, RotateCcw, Circle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ToolPage } from "@/components/tool-page";
import { Oscilloscope } from "@/components/audio/oscilloscope";
import { useMicStream } from "@/hooks/use-mic-stream";
import { useRecorder } from "@/hooks/use-recorder";
import { usePitchAnalyser } from "@/hooks/use-pitch-analyser";
import { downloadBlob, makeFilename, formatDuration } from "@/lib/audio/download";
import { cn } from "@/lib/utils";

export function VoiceRecorder({ onBack }: { onBack: () => void }) {
  const mic = useMicStream();
  const recorder = useRecorder(mic.stream);
  const { analyser } = usePitchAnalyser(mic.stream, mic.status === "granted");
  const audioUrl = recorder.result?.url ?? null;

  const handleRecord = async () => {
    if (!mic.stream) {
      await mic.request();
      return;
    }
    const started = await recorder.start();
    if (!started) {
      toast.error("Could not start recording", {
        description: "Your browser may not support audio recording.",
      });
    }
  };

  const handleDownload = () => {
    if (!recorder.result) return;
    downloadBlob(
      recorder.result.blob,
      makeFilename("starmakerlite-recording", recorder.result.extension)
    );
    toast.success("Recording downloaded");
  };

  return (
    <ToolPage
      icon={<Mic className="h-5 w-5" aria-hidden="true" />}
      badge="Free voice recorder"
      title="Voice Recorder"
      intro="Record your voice right in the browser. Click record, speak or sing, then replay and download. Everything stays on your device - nothing is uploaded."
      onBack={onBack}
    >
      <Card>
        <CardContent className="p-6">
          {/* Permission / error states */}
          {mic.status === "denied" ||
          mic.status === "unavailable" ||
          mic.status === "error" ? (
            <Alert variant="destructive" className="mb-6">
              <MicOff aria-hidden="true" />
              <AlertDescription>
                {mic.errorMessage}{" "}
                {mic.status === "denied" && (
                  <button
                    type="button"
                    className="ml-1 font-medium underline underline-offset-4"
                    onClick={() => void mic.request()}
                  >
                    Try again
                  </button>
                )}
              </AlertDescription>
            </Alert>
          ) : null}

          {/* Live waveform + timer */}
          <div className="flex flex-col items-center gap-4">
            <Oscilloscope analyser={analyser} height={120} className="max-w-xl" />
            <div
              className="font-mono text-5xl font-bold tabular-nums"
              role="timer"
              aria-label={`Recording time ${formatDuration(recorder.elapsedSeconds)}`}
            >
              {formatDuration(recorder.elapsedSeconds)}
            </div>
            <div className="flex h-6 items-center gap-2 text-sm text-muted-foreground">
              {recorder.state === "recording" && (
                <>
                  <span className="relative flex h-3 w-3">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-75" />
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-destructive" />
                  </span>
                  <span className="font-medium text-destructive">Recording</span>
                </>
              )}
              {recorder.state === "paused" && (
                <span className="font-medium text-amber-500">Paused</span>
              )}
              {recorder.state === "idle" && (
                <span>
                  {mic.status === "requesting"
                    ? "Waiting for permission..."
                    : mic.status === "granted"
                      ? "Microphone ready"
                      : "Ready to record"}
                </span>
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {recorder.state === "idle" && (
              <Button
                size="lg"
                onClick={() => void handleRecord()}
                disabled={mic.status === "requesting"}
                className="min-w-44"
              >
                {mic.stream ? (
                  <>
                    <Circle className="mr-2 h-5 w-5 fill-destructive text-destructive" aria-hidden="true" />
                    Record
                  </>
                ) : (
                  <>
                    <Mic className="mr-2 h-5 w-5" aria-hidden="true" />
                    Enable microphone
                  </>
                )}
              </Button>
            )}

            {recorder.state === "recording" && (
              <>
                <Button size="lg" variant="outline" onClick={recorder.pause}>
                  <Pause className="mr-2 h-5 w-5" aria-hidden="true" />
                  Pause
                </Button>
                <Button size="lg" variant="destructive" onClick={recorder.stop}>
                  <Square className="mr-2 h-5 w-5" aria-hidden="true" />
                  Stop
                </Button>
              </>
            )}

            {recorder.state === "paused" && (
              <>
                <Button size="lg" variant="outline" onClick={recorder.resume}>
                  <Play className="mr-2 h-5 w-5" aria-hidden="true" />
                  Resume
                </Button>
                <Button size="lg" variant="destructive" onClick={recorder.stop}>
                  <Square className="mr-2 h-5 w-5" aria-hidden="true" />
                  Stop
                </Button>
              </>
            )}
          </div>

          {/* Result */}
          {recorder.result && audioUrl && (
            <div className="mt-8 rounded-xl border border-border/70 bg-muted/40 p-5">
              <h2 className="text-sm font-semibold">Your recording</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {formatDuration(recorder.result.durationSeconds)} -{" "}
                {recorder.result.extension.toUpperCase()} -{" "}
                {(recorder.result.blob.size / 1024).toFixed(0)} KB
              </p>
              <audio
                src={audioUrl}
                controls
                className="mt-3 w-full"
                aria-label="Recording playback"
              />
              <div className="mt-4 flex flex-wrap gap-3">
                <Button onClick={handleDownload}>
                  <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                  Download
                </Button>
                <Button variant="outline" onClick={recorder.reset}>
                  <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                  Discard & re-record
                </Button>
              </div>
            </div>
          )}

          <p
            className={cn(
              "mt-6 text-center text-xs leading-relaxed text-muted-foreground"
            )}
          >
            Output format: {recorder.result?.extension.toUpperCase() ?? "WebM/Opus"} -
            the format your browser records natively. For maximum
            compatibility with other apps, run the file through the Voice
            Changer (Original effect) which exports WAV.
          </p>
        </CardContent>
      </Card>
    </ToolPage>
  );
}

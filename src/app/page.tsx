"use client";

import { useEffect, useState } from "react";
import {
  Mic,
  AudioWaveform,
  Music,
  Guitar,
  Activity,
  Trophy,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LegalDialog, type LegalPage } from "@/components/legal-dialog";
import { VoiceRecorder } from "@/components/tools/voice-recorder";
import { VoiceChanger } from "@/components/tools/voice-changer";
import { VocalRangeTest } from "@/components/tools/vocal-range-test";
import { PitchDetector } from "@/components/tools/pitch-detector";
import { KaraokeStudio } from "@/components/tools/karaoke-studio";
import { SingingChallenge } from "@/components/tools/singing-challenge";
import { cn } from "@/lib/utils";

type ToolId =
  | "recorder"
  | "changer"
  | "range-test"
  | "pitch-detector"
  | "karaoke"
  | "challenge";

interface ToolMeta {
  id: ToolId;
  name: string;
  tagline: string;
  description: string;
  icon: LucideIcon;
  badge: string;
}

const TOOLS: ToolMeta[] = [
  {
    id: "recorder",
    name: "Voice Recorder",
    tagline: "Record, replay, download",
    description:
      "One-click voice recording in your browser with a live waveform, pause/resume and free download. Nothing is uploaded.",
    icon: Mic,
    badge: "Most popular",
  },
  {
    id: "changer",
    name: "Voice Changer",
    tagline: "8 studio effects",
    description:
      "Turn your voice into a robot, add echo or reverb, shift the pitch up or down, and download the result.",
    icon: AudioWaveform,
    badge: "Fun",
  },
  {
    id: "range-test",
    name: "Vocal Range Test",
    tagline: "Find your low & high notes",
    description:
      "A guided test that detects your lowest and highest comfortable notes and maps your approximate vocal range.",
    icon: Activity,
    badge: "New",
  },
  {
    id: "karaoke",
    name: "Karaoke Studio",
    tagline: "Sing along and record",
    description:
      "Play any backing track you own - or our original demo track - and record your performance over it.",
    icon: Music,
    badge: "Studio",
  },
  {
    id: "challenge",
    name: "Singing Challenge",
    tagline: "Score your pitch",
    description:
      "Match target notes in a guided melody game and get a transparent pitch-accuracy score you can share.",
    icon: Trophy,
    badge: "Game",
  },
  {
    id: "pitch-detector",
    name: "Pitch Detector",
    tagline: "Live note & tuning",
    description:
      "See the exact note you are singing in real time, with frequency in Hz and a precise cents tuning meter.",
    icon: Guitar,
    badge: "Practice",
  },
];

const FAQ_ITEMS = [
  {
    q: "Is StarMakerLite really free?",
    a: "Yes. Every tool is completely free with no sign-up required. StarMakerLite runs entirely in your browser, so there are no server costs for your audio.",
  },
  {
    q: "Are my recordings uploaded anywhere?",
    a: "No. Recording, effects, pitch analysis and playback all happen locally on your device using the Web Audio API. A recording only exists in your browser's memory until you download or discard it.",
  },
  {
    q: "Why does the browser ask for my microphone?",
    a: "Browser security requires your explicit permission before any website can access a microphone. We only ask after you click a button that clearly needs it, and you can revoke access at any time.",
  },
  {
    q: "What audio formats can I download?",
    a: "Voice recordings download in WebM/Opus (or M4A on some Safari versions) - the format your browser records natively. Processed voice effects export as universally compatible WAV files.",
  },
  {
    q: "Can I use my own backing tracks in Karaoke Studio?",
    a: "Yes - import any audio file you own or have the rights to use (MP3, WAV, OGG, M4A). StarMakerLite never distributes commercial music; our bundled demo track is an original StarMakerLite composition.",
  },
  {
    q: "Is the vocal range test accurate?",
    a: "It gives a good approximation based on real pitch detection, but results depend on your microphone, room, warm-up and technique. Treat it as a fun practice tool, not a professional voice classification.",
  },
];

export default function Home() {
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const [legalPage, setLegalPage] = useState<LegalPage>(null);

  // Sync a shareable hash like /#recorder with the active tool.
  useEffect(() => {
    const applyHash = () => {
      const hash = window.location.hash.replace("#", "") as ToolId;
      if (TOOLS.some((t) => t.id === hash)) {
        setActiveTool(hash);
      } else if (!hash) {
        setActiveTool(null);
      }
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  const navigate = (tool: ToolId | null) => {
    setActiveTool(tool);
    window.history.pushState(
      null,
      "",
      tool ? `#${tool}` : window.location.pathname + window.location.search
    );
    window.scrollTo({ top: 0 });
  };

  const renderTool = () => {
    switch (activeTool) {
      case "recorder":
        return <VoiceRecorder onBack={() => navigate(null)} />;
      case "changer":
        return <VoiceChanger onBack={() => navigate(null)} />;
      case "range-test":
        return <VocalRangeTest onBack={() => navigate(null)} />;
      case "pitch-detector":
        return <PitchDetector onBack={() => navigate(null)} />;
      case "karaoke":
        return <KaraokeStudio onBack={() => navigate(null)} />;
      case "challenge":
        return <SingingChallenge onBack={() => navigate(null)} />;
      default:
        return null;
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        activeTool={activeTool}
        onNavigate={navigate}
        onOpenAbout={() => setLegalPage("terms")}
      />

      <main className="flex-1" id="main">
        {activeTool ? (
          renderTool()
        ) : (
          <>
            {/* Hero */}
            <section className="relative overflow-hidden border-b border-border/60">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(217,119,6,0.12),_transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.14),_transparent_60%)]"
              />
              <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
                <div className="grid items-center gap-12 lg:grid-cols-2">
                  <div>
                    <Badge variant="outline" className="mb-5 gap-2 border-primary/40 text-primary">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Free - no sign-up - 100% in your browser
                    </Badge>
                    <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
                      Your online
                      <span className="text-primary"> singing studio</span>
                    </h1>
                    <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
                      Record your voice, transform it with studio effects, find
                      your vocal range and train your pitch - all free, right in
                      your browser. Your audio never leaves your device.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => navigate("recorder")}
                        className="inline-flex h-12 items-center justify-center rounded-lg bg-primary px-6 text-base font-semibold text-primary-foreground shadow transition-opacity hover:opacity-90"
                      >
                        <Mic className="mr-2 h-5 w-5" aria-hidden="true" />
                        Start recording
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate("range-test")}
                        className="inline-flex h-12 items-center justify-center rounded-lg border border-border bg-card px-6 text-base font-semibold transition-colors hover:bg-accent"
                      >
                        Test my vocal range
                      </button>
                    </div>
                    <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                      <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                      Private by design - recordings stay on your device
                    </p>
                  </div>

                  <div className="hidden justify-center lg:flex">
                    <HeroVisualizer />
                  </div>
                </div>
              </div>
            </section>

            {/* Tools */}
            <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-labelledby="tools-heading">
              <h2 id="tools-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
                Pick your tool
              </h2>
              <p className="mt-2 max-w-2xl text-muted-foreground">
                Six focused tools that each do one job well. Choose one and
                start singing - no installation, no account.
              </p>
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {TOOLS.map((tool) => (
                  <ToolCard key={tool.id} tool={tool} onOpen={() => navigate(tool.id)} />
                ))}
              </div>
            </section>

            {/* How it works */}
            <section
              className="border-y border-border/60 bg-card/40"
              aria-labelledby="how-heading"
            >
              <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
                <h2 id="how-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
                  How it works
                </h2>
                <div className="mt-8 grid gap-6 md:grid-cols-3">
                  <StepCard
                    step="1"
                    title="Pick a tool"
                    text="Choose what you want to do: record, add effects, test your range or play a singing challenge."
                  />
                  <StepCard
                    step="2"
                    title="Allow your microphone"
                    text="Your browser asks for permission only after you click. Sing, speak or play - everything is captured locally."
                  />
                  <StepCard
                    step="3"
                    text="Listen back, download your recording, share your result and try the next tool."
                    title="Get your result"
                  />
                </div>
              </div>
            </section>

            {/* FAQ */}
            <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6" aria-labelledby="faq-heading">
              <h2 id="faq-heading" className="text-center text-2xl font-bold tracking-tight sm:text-3xl">
                Frequently asked questions
              </h2>
              <Accordion type="single" collapsible className="mt-8">
                {FAQ_ITEMS.map((item, index) => (
                  <AccordionItem key={index} value={`item-${index}`}>
                    <AccordionTrigger className="text-left text-base font-medium">
                      {item.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                      {item.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          </>
        )}
      </main>

      <SiteFooter onOpenLegal={setLegalPage} />
      <LegalDialog page={legalPage} onOpenChange={setLegalPage} />
    </div>
  );
}

function ToolCard({ tool, onOpen }: { tool: ToolMeta; onOpen: () => void }) {
  const Icon = tool.icon;
  return (
    <Card
      className="group cursor-pointer border-border/70 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      aria-label={`Open ${tool.name}`}
    >
      <CardContent className="flex h-full flex-col p-6">
        <div className="flex items-start justify-between">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <Badge variant="secondary" className="text-xs font-medium">
            {tool.badge}
          </Badge>
        </div>
        <h3 className="mt-4 text-lg font-semibold">{tool.name}</h3>
        <p className="mt-0.5 text-sm font-medium text-primary">{tool.tagline}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {tool.description}
        </p>
      </CardContent>
    </Card>
  );
}

function StepCard({
  step,
  title,
  text,
}: {
  step: string;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-xl border border-border/70 bg-background p-6">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
        {step}
      </span>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
    </div>
  );
}

/** Decorative animated equalizer for the hero. */
function HeroVisualizer() {
  const bars = [42, 68, 96, 140, 88, 120, 160, 104, 72, 128, 92, 60];
  return (
    <div
      className="relative flex h-64 w-full max-w-md items-end justify-center gap-2 rounded-2xl border border-border/60 bg-[linear-gradient(160deg,_rgba(217,119,6,0.08),_rgba(0,0,0,0.03))] p-8 dark:bg-[linear-gradient(160deg,_rgba(245,158,11,0.08),_rgba(0,0,0,0.35))]"
      aria-hidden="true"
    >
      {bars.map((height, i) => (
        <span
          key={i}
          className="w-4 rounded-full bg-gradient-to-t from-primary/70 to-primary"
          style={{
            height: `${height}px`,
            animation: `equalize ${1.4 + (i % 4) * 0.25}s ease-in-out ${i * 0.12}s infinite alternate`,
          }}
        />
      ))}
      <style jsx>{`
        @keyframes equalize {
          from {
            transform: scaleY(0.45);
          }
          to {
            transform: scaleY(1);
          }
        }
      `}</style>
    </div>
  );
}

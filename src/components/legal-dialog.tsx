"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type LegalPage = "privacy" | "terms" | "copyright" | null;

const CONTENT: Record<
  Exclude<LegalPage, null>,
  { title: string; description: string; body: React.ReactNode }
> = {
  privacy: {
    title: "Privacy Policy",
    description: "How StarMakerLite handles your audio and data.",
    body: (
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <p>
          <strong className="text-foreground">Audio stays on your device.</strong>{" "}
          All recording, playback, pitch analysis and voice effects are
          processed locally in your browser using the Web Audio API. Your voice
          is never uploaded to our servers.
        </p>
        <p>
          <strong className="text-foreground">No accounts, no tracking of recordings.</strong>{" "}
          StarMakerLite does not require registration and does not store recordings,
          biometric data or derived vocal information.
        </p>
        <p>
          <strong className="text-foreground">Microphone permission.</strong> We
          only request access to your microphone after you click a button that
          clearly needs it. You can revoke the permission at any time in your
          browser settings.
        </p>
        <p>
          <strong className="text-foreground">Local storage.</strong> Interface
          preferences (such as theme) may be stored in your browser's local
          storage. No personal data is stored there.
        </p>
      </div>
    ),
  },
  terms: {
    title: "Terms of Use",
    description: "The rules for using StarMakerLite.",
    body: (
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <p>
          StarMakerLite is provided free of charge, as-is, without warranty of any
          kind. Vocal range results and challenge scores are approximate,
          entertainment-oriented feedback and are not professional vocal or
          medical assessments.
        </p>
        <p>
          You are responsible for the audio files you import. Only use tracks
          and lyrics that you own or have the legal right to use. Do not use
          StarMakerLite to infringe copyright or applicable law.
        </p>
        <p>
          Sing along comfortably. Stop immediately if you feel strain or
          discomfort. Nothing on this site is health advice.
        </p>
        <p>
          We may update these tools and terms at any time. Continued use of the
          site means you accept the current terms.
        </p>
      </div>
    ),
  },
  copyright: {
    title: "Copyright & Content Policy",
    description: "Our commitment to respecting creators.",
    body: (
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <p>
          StarMakerLite does not host or distribute commercial songs, lyrics, album
          art or artist assets. The bundled demo backing track is an original
          StarMakerLite composition generated in your browser.
        </p>
        <p>
          You may import your own audio files for personal use. You retain all
          rights to your own recordings and imported files.
        </p>
        <p>
          If you believe content available through StarMakerLite infringes your
          rights, contact us at hello@starmakerlite.com with details and we will
          respond promptly.
        </p>
      </div>
    ),
  },
};

interface LegalDialogProps {
  page: LegalPage;
  onOpenChange: (page: LegalPage) => void;
}

export function LegalDialog({ page, onOpenChange }: LegalDialogProps) {
  const content = page ? CONTENT[page] : null;
  return (
    <Dialog open={page !== null} onOpenChange={(open) => !open && onOpenChange(null)}>
      <DialogContent className="max-h-[80vh] overflow-y-auto">
        {content && (
          <>
            <DialogHeader>
              <DialogTitle>{content.title}</DialogTitle>
              <DialogDescription>{content.description}</DialogDescription>
            </DialogHeader>
            {content.body}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

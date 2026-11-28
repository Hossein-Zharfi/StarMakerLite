"use client";

import { Mic } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SiteFooterProps {
  onOpenLegal: (page: "privacy" | "terms" | "copyright") => void;
}

export function SiteFooter({ onOpenLegal }: SiteFooterProps) {
  return (
    <footer className="mt-auto border-t border-border/70 bg-card/50">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-md">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Mic className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-base font-bold">StarMakerLite</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Your online singing studio. Every tool runs locally in your
              browser - your recordings never leave your device unless you
              explicitly download them.
            </p>
          </div>

          <nav aria-label="Legal" className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold">Legal</h2>
            <Button
              variant="link"
              className="h-auto justify-start p-0 text-sm text-muted-foreground"
              onClick={() => onOpenLegal("privacy")}
            >
              Privacy Policy
            </Button>
            <Button
              variant="link"
              className="h-auto justify-start p-0 text-sm text-muted-foreground"
              onClick={() => onOpenLegal("terms")}
            >
              Terms of Use
            </Button>
            <Button
              variant="link"
              className="h-auto justify-start p-0 text-sm text-muted-foreground"
              onClick={() => onOpenLegal("copyright")}
            >
              Copyright Policy
            </Button>
          </nav>

          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold">Contact</h2>
            <p className="text-sm text-muted-foreground">
              Questions or feedback?
            </p>
            <a
              href="mailto:hello@starmakerlite.com"
              className="text-sm text-primary underline-offset-4 hover:underline"
            >
              hello@starmakerlite.com
            </a>
          </div>
        </div>

        <div className="mt-10 border-t border-border/60 pt-6">
          <p className="text-xs leading-relaxed text-muted-foreground">
            StarMakerLite is an independent project and is not affiliated with any TV
            show, record label or other singing application. Vocal range results
            and challenge scores are approximate, for entertainment and
            practice only - they are not a professional vocal assessment.
            Please only sing along to audio files that you own or have the
            rights to use.
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            © {new Date().getFullYear()} StarMakerLite. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

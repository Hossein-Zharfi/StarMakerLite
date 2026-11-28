"use client";

import { Moon, Sun, Mic } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SiteHeaderProps {
  activeTool: string | null;
  onNavigate: (toolId: string | null) => void;
  onOpenAbout: () => void;
}

export function SiteHeader({
  activeTool,
  onNavigate,
  onOpenAbout,
}: SiteHeaderProps) {
  const { theme, setTheme } = useTheme();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/70 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate(null)}
          className="flex items-center gap-2 text-left"
          aria-label="StarMakerLite home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <Mic className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-bold tracking-tight">StarMakerLite</span>
        </button>

        <nav
          className="hidden items-center gap-1 md:flex"
          aria-label="Main navigation"
        >
          <HeaderLink
            active={activeTool === "recorder"}
            onClick={() => onNavigate("recorder")}
          >
            Recorder
          </HeaderLink>
          <HeaderLink
            active={activeTool === "changer"}
            onClick={() => onNavigate("changer")}
          >
            Voice Changer
          </HeaderLink>
          <HeaderLink
            active={activeTool === "range-test"}
            onClick={() => onNavigate("range-test")}
          >
            Range Test
          </HeaderLink>
          <HeaderLink
            active={activeTool === "karaoke"}
            onClick={() => onNavigate("karaoke")}
          >
            Karaoke
          </HeaderLink>
          <HeaderLink
            active={activeTool === "challenge"}
            onClick={() => onNavigate("challenge")}
          >
            Challenge
          </HeaderLink>
          <HeaderLink onClick={onOpenAbout}>About</HeaderLink>
        </nav>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label="Toggle theme"
        >
          <Sun className="h-5 w-5 dark:hidden" aria-hidden="true" />
          <Moon className="hidden h-5 w-5 dark:block" aria-hidden="true" />
        </Button>
      </div>
    </header>
  );
}

function HeaderLink({
  active,
  onClick,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
        active && "bg-accent text-foreground"
      )}
    >
      {children}
    </button>
  );
}

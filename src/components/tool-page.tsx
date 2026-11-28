"use client";

import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ToolPageProps {
  icon: React.ReactNode;
  badge: string;
  title: string;
  intro: string;
  onBack: () => void;
  children: React.ReactNode;
}

/**
 * Shared template for tool views: header, back navigation and content slot.
 */
export function ToolPage({
  icon,
  badge,
  title,
  intro,
  onBack,
  children,
}: ToolPageProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <Button
        variant="ghost"
        size="sm"
        onClick={onBack}
        className="mb-6 -ml-2 text-muted-foreground"
      >
        <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
        All tools
      </Button>

      <header className="mb-8">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary"
            )}
            aria-hidden="true"
          >
            {icon}
          </span>
          <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {badge}
          </span>
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
          {intro}
        </p>
      </header>

      {children}
    </div>
  );
}

interface ToolSectionProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function ToolSection({ title, children, className }: ToolSectionProps) {
  return (
    <section className={cn("mb-8", className)}>
      {title && (
        <h2 className="mb-3 text-lg font-semibold tracking-tight">{title}</h2>
      )}
      {children}
    </section>
  );
}

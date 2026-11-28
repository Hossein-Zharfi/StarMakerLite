import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://starmakerlite.com"),
  title: "StarMakerLite - Your Online Singing Studio",
  description:
    "Record your voice, apply fun voice effects, test your vocal range, practice pitch and sing along with backing tracks - all free, right in your browser. No uploads, no sign-up.",
  keywords: [
    "online voice recorder",
    "voice changer",
    "vocal range test",
    "pitch detector",
    "online karaoke",
    "singing challenge",
    "sing online",
  ],
  authors: [{ name: "StarMakerLite" }],
  openGraph: {
    title: "StarMakerLite - Your Online Singing Studio",
    description:
      "Free browser-based singing tools: voice recorder, voice changer, vocal range test, pitch detector and karaoke studio.",
    siteName: "StarMakerLite",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "StarMakerLite - Your Online Singing Studio",
    description:
      "Free browser-based singing tools: record, transform and train your voice online.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}

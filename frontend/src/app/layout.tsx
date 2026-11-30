import type { Metadata } from "next";
// Noto Sans includes Devanagari. Fonts are installed packages, so neither the build nor the app fetches them from Google.
import "@fontsource/noto-sans/400.css";
import "@fontsource/noto-sans/600.css";
import "@fontsource/noto-sans/700.css";
import "@fontsource/noto-sans-gujarati/400.css";
import "@fontsource/noto-sans-gujarati/600.css";
import "@fontsource/noto-sans-gujarati/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Voice-First Form Assistant",
  description: "Fill in forms by speaking in your own language. A prototype with sample forms.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}

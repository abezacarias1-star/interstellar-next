import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import Starfield from "@/components/ui/Starfield";
import "./globals.css";

// Typography pairing: Inter carries all body/UI text (--font-sans), while
// Space Grotesk is reserved for display headlines (--font-display). Both are
// self-hosted via next/font (no render-blocking request, no FOUT).
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "InternStellar",
  description: "Your career, in orbit.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body>
        <Starfield />
        {children}
      </body>
    </html>
  );
}

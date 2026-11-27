import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Mafkura Arena — Bilim maydoni",
    template: "%s | Mafkura Arena",
  },
  description:
    "Bilimingni sinovdan o‘tkaz. Viktorinalarda qatnash, natijalaringni kuzat va o‘z ustingda ishlashda davom et.",
  applicationName: "Mafkura Arena",
  keywords: [
    "Mafkura Arena",
    "viktorina",
    "bilim",
    "ta'lim",
    "onlayn test",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

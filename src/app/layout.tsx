import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Seedance Studio",
  description: "Local interface for generating video with ByteDance Seedance models.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

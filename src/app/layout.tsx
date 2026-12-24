import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Creative Studio — AI Creative Agent",
  description:
    "Describe what you want to create or edit, and collaborate with an AI creative agent powered by fal.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full bg-[var(--bg)] text-[var(--ink)] font-sans antialiased">
        {children}
      </body>
    </html>
  );
}

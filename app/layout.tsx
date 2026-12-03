import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Profile Views Counter",
    template: "%s | Profile Views Counter",
  },
  description:
    "Generate an exact GitHub profile views badge, backed by a counter you control. Multiple accounts, live counts, SVG download, and copyable embeds.",
  applicationName: "Profile Views Counter",
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4f2ec",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

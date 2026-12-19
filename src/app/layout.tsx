import type { Metadata } from "next";
import "@fontsource-variable/lora";
import "@fontsource-variable/lora/wght-italic.css";
import "@fontsource-variable/source-sans-3";
import "./globals.css";
import "./santa-home.css";
import "./typography.css";
import { brand } from "@/lib/config";
export const metadata: Metadata = {
  metadataBase: new URL(brand.url),
  title: {
    default: "SleighMail — The Christmas post office",
    template: "%s · SleighMail",
  },
  description:
    "Share one thoughtful wish or send someone an Amazon.in e-gift card. A Christmas post office, with love from India.",
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "SleighMail — Whose Santa will you be?",
    images: ["/api/og/wishlist/aarav"],
  },
  twitter: { card: "summary_large_image", images: ["/api/og/wishlist/aarav"] },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

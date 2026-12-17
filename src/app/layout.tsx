import type { Metadata } from "next";
import "./globals.css";
import "./santa-home.css";
import { brand } from "@/lib/config";
export const metadata: Metadata = {
  metadataBase: new URL(brand.url),
  title: {
    default: "SleighMail — A little wish. A little magic.",
    template: "%s · SleighMail",
  },
  description:
    "Little wishes. Secret Santas. Real joy. Share your wishlist and let a little kindness find its way to you.",
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "SleighMail — Send a little magic.",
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

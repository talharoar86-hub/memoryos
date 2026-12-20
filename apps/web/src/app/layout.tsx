import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/navigation/navbar";
import { Footer } from "@/components/sections/footer";
import { SplashProvider, SplashScreen } from "@/components/ui/splash-screen";

export const metadata: Metadata = {
  metadataBase: new URL("https://memoryos.com"),
  title: {
    default: "MemoryOS — Your conversations have a story",
    template: "%s | MemoryOS",
  },
  description:
    "Turn your WhatsApp relationship into a beautiful story of the moments, messages, and memories you shared.",
  icons: {
    icon: [
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: { url: "/apple-touch-icon.png" },
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "MemoryOS — Your conversations have a story",
    description:
      "Turn your WhatsApp relationship into a beautiful story of the moments, messages, and memories you shared.",
    url: "https://memoryos.com",
    siteName: "MemoryOS",
    locale: "en_US",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "MemoryOS — Your conversations have a story",
    description:
      "Turn your WhatsApp relationship into a beautiful story of the moments, messages, and memories you shared.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-video-preview": -1,
      "max-snippet": -1,
    },
  },
  alternates: {
    canonical: "https://memoryos.com",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-warm-ivory antialiased">
        <SplashProvider>
          <SplashScreen />
          <div className="watermark-overlay" />
          <Navbar />
          <main>{children}</main>
          <Footer />
        </SplashProvider>
      </body>
    </html>
  );
}

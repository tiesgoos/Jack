import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SPLASH } from "@/lib/splash";
import "./globals.css";

const archivo = localFont({
  src: "./fonts/archivo-smal.woff2",
  variable: "--font-archivo",
  weight: "400 700",
});

export const metadata: Metadata = {
  title: "Bruine Kroegen Amsterdam",
  description:
    "Een kompas dat naar de dichtstbijzijnde bruine kroeg van Amsterdam wijst, met kaart, openingstijden en bierprijzen.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Bruine Kroegen",
    statusBarStyle: "default",
    startupImage: SPLASH.map(([w, h, ratio]) => ({
      url: `/splash/${w}x${h}@${ratio}.png`,
      media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
    })),
  },
  // Next zet zelf alleen de nieuwe naam; iOS toont het startscherm hierop.
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: {
    icon: "/icon.svg",
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="nl" className={archivo.variable}>
      <body>{children}</body>
    </html>
  );
}

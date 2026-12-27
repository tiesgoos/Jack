import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SPLASH } from "@/lib/splash";
import "./globals.css";

const oleo = localFont({
  src: "./fonts/oleo-script-swash-caps.woff2",
  variable: "--font-oleo",
  weight: "700",
});
const familjen = localFont({
  src: "./fonts/familjen-grotesk.woff2",
  variable: "--font-familjen",
  weight: "400 700",
});
const fell = localFont({
  src: "./fonts/im-fell-dw-pica.woff2",
  variable: "--font-fell",
  weight: "400",
});

export const metadata: Metadata = {
  title: "Bruine Kroegen Amsterdam",
  description:
    "Een kompas dat naar de dichtstbijzijnde bruine kroeg van Amsterdam wijst, met kaart, openingstijden en bierprijzen.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Bruine Kroegen",
    statusBarStyle: "black-translucent",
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
  themeColor: "#2b1810",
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
    <html lang="nl" className={`${oleo.variable} ${familjen.variable} ${fell.variable}`}>
      <body>{children}</body>
    </html>
  );
}

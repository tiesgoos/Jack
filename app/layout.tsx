import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bruine Kroegen Amsterdam",
  description:
    "Een kompas dat naar de dichtstbijzijnde bruine kroeg van Amsterdam wijst, met kaart, openingstijden en bierprijzen.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Bruine Kroegen",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0c0908",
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
    <html lang="nl">
      <body>{children}</body>
    </html>
  );
}

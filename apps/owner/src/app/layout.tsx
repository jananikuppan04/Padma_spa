import type { Metadata, Viewport } from "next";
import { OwnerAppShell } from "@/components/owner-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Padma Spa Owner | Studio Console",
    template: "%s | Padma Spa Owner",
  },
  description:
    "Private Studio Management Console for Padma Spa Bridal Studio — appointments, calendar, services, revenue and settings.",
  manifest: "/manifest.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Padma Owner",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2d0b1f",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <OwnerAppShell>{children}</OwnerAppShell>
      </body>
    </html>
  );
}

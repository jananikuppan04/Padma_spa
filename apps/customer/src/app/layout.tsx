import type { Metadata, Viewport } from "next";
import { CustomerAppShell } from "@/components/customer-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Padma Spa | Bridal Studio",
    template: "%s | Padma Spa",
  },
  description:
    "Padma Spa Bridal Studio in Kanchipuram — Bridal Makeup, Hair Styling, Aari Work and Complete Parlour Services.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Padma Spa",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#5b1234",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <CustomerAppShell>{children}</CustomerAppShell>
      </body>
    </html>
  );
}

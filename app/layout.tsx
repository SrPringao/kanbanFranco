import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Providers } from "@/components/Providers";
import { PwaServiceWorker } from "@/components/PwaServiceWorker";
import { PwaTouch } from "@/components/PwaTouch";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Semana",
  description: "Qué hago hoy y qué tengo pendiente por fecha.",
  robots: { index: false, follow: false },
  // Al agregarla a la pantalla de inicio del iPhone abre como app (sin barra de Safari).
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Semana",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Sin zoom: ni al pellizcar ni al enfocar campos con letra menor a 16px (iOS).
  maximumScale: 1,
  userScalable: false,
  // La app ocupa toda la pantalla; los márgenes seguros se respetan con env(safe-area-inset-*).
  viewportFit: "cover",
  // Android: el teclado reduce el área de la página, así las hojas inferiores quedan encima.
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F4F1" },
    { media: "(prefers-color-scheme: dark)", color: "#0E0E10" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-MX" className={`${inter.variable} h-full`} suppressHydrationWarning>
      {/* Extensiones (p. ej. ColorZilla) agregan atributos al body antes de hidratar. */}
      <body className="min-h-full" suppressHydrationWarning>
        <Providers>
          <PwaTouch />
          <PwaServiceWorker />
          {children}
        </Providers>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Literata, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

const literata = Literata({
  subsets: ["latin"],
  variable: "--font-literata",
  weight: ["500", "600", "700"],
});

const grotesk = Schibsted_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Semana",
  description: "Tablero de la semana",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${literata.variable} ${grotesk.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AA Karaoke System",
  description: "Modern Karaoke Management System",
  manifest: "/manifest.json",
};

export const viewport = {
  themeColor: "#7c3aed",
};

import { Providers } from "./providers";
import { PwaRegister } from "./components/PwaRegister";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="apple-touch-icon" href="/icon-512.png" />
      </head>
      <body className={inter.className}>
        <Providers>
            <PwaRegister />
            {children}
        </Providers>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import VisitorTracker from "@/components/VisitorTracker";
import { connection } from "next/server";

// Font disimpan lokal di repo agar build tidak memerlukan koneksi internet
// (next/font/google mengunduh berkas font saat build).
const geistSans = localFont({
  src: "./fonts/Geist-Variable.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
});

const geistMono = localFont({
  src: "./fonts/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Sistem Arsip Pekerjaan - DPUPKP Kota Yogyakarta",
  description:
    "Website Pengelolaan Arsip dan Dokumen Terintegrasi berbasis Role-Based Access Control (RBAC) - Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman Kota Yogyakarta",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // CSP nonces must be generated per request, including the framework scripts.
  await connection();
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <VisitorTracker />
        {children}
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";

export const metadata: Metadata = {
  title: "Sistem Digitalisasi Arsip Proyek Strategis | DPUPKP Kota Yogyakarta",
  description:
    "Portal terpadu pengarsipan, pencarian, dan pemantauan dokumen kontrak serta teknis proyek strategis Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman Kota Yogyakarta, berbasis Role-Based Access Control.",
  keywords: [
    "DPUPKP",
    "Kota Yogyakarta",
    "arsip proyek strategis",
    "digitalisasi dokumen",
    "RBAC",
    "manajemen arsip",
  ],
  openGraph: {
    title: "Sistem Digitalisasi Arsip Proyek Strategis | DPUPKP Kota Yogyakarta",
    description:
      "Portal terpadu pengarsipan dan pemantauan dokumen proyek strategis lintas bidang dan unit kerja.",
    type: "website",
    locale: "id_ID",
  },
};

/**
 * Layout untuk halaman landing page.
 *
 * Dipisahkan dari dashboard agar header, footer, dan gaya visual landing
 * page tidak memengaruhi antarmuka aplikasi yang memerlukan sesi.
 */
export default function LandingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col bg-[#f8fafc]">
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-[#0064e0] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white"
      >
        Lewati ke konten utama
      </a>

      <LandingHeader />

      <main id="konten-utama" className="flex-1">
        {children}
      </main>

      <LandingFooter />
    </div>
  );
}

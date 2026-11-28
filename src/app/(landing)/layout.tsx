import type { Metadata } from "next";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";

export const metadata: Metadata = {
  title: "Sistem Digitalisasi Arsip Pekerjaan | DPUPKP Kota Yogyakarta",
  description:
    "Portal terpadu pengarsipan, pencarian, dan pemantauan dokumen kontrak serta teknis pekerjaan Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman Kota Yogyakarta, berbasis Role-Based Access Control.",
  keywords: [
    "DPUPKP",
    "Kota Yogyakarta",
    "arsip pekerjaan",
    "digitalisasi dokumen",
    "RBAC",
    "manajemen arsip",
  ],
  openGraph: {
    title: "Sistem Digitalisasi Arsip Pekerjaan | DPUPKP Kota Yogyakarta",
    description:
      "Portal terpadu pengarsipan dan pemantauan dokumen pekerjaan lintas bidang dan unit kerja.",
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
    <div className="flex min-h-full flex-col bg-canvas selection:bg-cobalt selection:text-white">
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-cobalt focus:px-4 focus:py-3 focus:text-sm focus:font-bold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-cobalt"
      >
        Lewati ke konten utama
      </a>

      <LandingHeader />

      <main id="konten-utama" tabIndex={-1} className="flex-1 scroll-mt-22 [&>section[id]]:scroll-mt-22">
        {children}
      </main>

      <LandingFooter />
    </div>
  );
}

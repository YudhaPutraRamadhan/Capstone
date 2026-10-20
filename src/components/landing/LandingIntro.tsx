import Link from "next/link";
import { ArrowRight, LogIn } from "lucide-react";

/**
 * Paragraf pembuka + tombol aksi utama.
 *
 * Mengikuti tata letak situs lama (paragraf sempit + tombol lebar penuh),
 * namun dengan komponen pill khas aplikasi.
 */
export default function LandingIntro() {
  return (
    <section className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <p className="text-sm leading-relaxed text-[#444950] sm:text-base">
          Untuk mendapatkan informasi detail mengenai arsip digital paket
          strategis, seluruh dokumen kontrak dan teknis proyek dikumpulkan dalam
          satu basis data terpusat beserta enam lampiran wajib. Pencarian
          berbasis kata kunci, filter tahun anggaran, dan filter unit kerja
          memudahkan penelusuran dalam hitungan detik — mulai dari audit
          bulanan, audit tahunan, hingga pengecekan integritas daerah.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0064e0] px-6 py-3 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#0457cb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2 sm:w-auto"
          >
            <LogIn className="h-4 w-4" />
            Masuk ke Sistem Arsip
          </Link>
          <a
            href="#kapabilitas"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#ced0d4] px-6 py-3 text-sm font-bold text-[#0a1317] transition-colors hover:bg-[#f1f4f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2 sm:w-auto"
          >
            Pelajari Kemampuan Sistem
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  );
}

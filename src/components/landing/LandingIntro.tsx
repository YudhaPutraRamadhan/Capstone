import Link from "next/link";
import { LogIn, FileSpreadsheet, MessageSquareQuote } from "lucide-react";

/**
 * Paragraf pembuka + tombol aksi utama.
 *
 * Mengikuti tata letak situs lama DPUPKP (paragraf sempit + tombol utama),
 * namun dengan komponen pill khas aplikasi kearsipan modern.
 */
export default function LandingIntro() {
  return (
    <section className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <p className="text-sm leading-relaxed text-[#444950] sm:text-base">
          Untuk mendapatkan informasi detail mengenai arsip digital paket
          strategis, seluruh dokumen kontrak dan teknis proyek dikumpulkan dalam
          satu basis data terpusat. Pencarian berbasis kata kunci, filter tahun
          anggaran, dan filter unit kerja memudahkan penelusuran dalam
          hitungan detik — mulai dari audit bulanan, audit tahunan, hingga
          keterbukaan informasi publik.
        </p>

        <p className="mt-4 text-xs font-semibold text-[#5d6c7b]">
          Untuk mendapatkan informasi lebih detail mengenai Arsip Digital Paket Strategis dapat mengakses melalui tombol berikut:
        </p>

        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row flex-wrap">
          <Link
            href="/arsip"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0064e0] px-7 py-3.5 text-sm font-bold text-white shadow-md transition-all hover:bg-[#0457cb] hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2 sm:w-auto"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Informasi Arsip Paket Strategis DPUPKP</span>
          </Link>
          <a
            href="#aspirasi-warga"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#0064e0]/30 bg-[#eff6ff] px-6 py-3.5 text-sm font-bold text-[#0064e0] transition-colors hover:bg-[#dbeafe] hover:border-[#0064e0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2 sm:w-auto"
          >
            <MessageSquareQuote className="h-4 w-4" />
            <span>Evaluasi dan Saran</span>
          </a>
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#ced0d4] bg-white px-6 py-3.5 text-sm font-bold text-[#0a1317] transition-colors hover:bg-[#f1f4f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2 sm:w-auto"
          >
            <LogIn className="h-4 w-4 text-[#5d6c7b]" />
            <span>Masuk ke Portal</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

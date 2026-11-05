import Link from "next/link";
import { LogIn, FileSpreadsheet, MessageSquareQuote } from "lucide-react";

/**
 * Paragraf pembuka + tombol aksi utama dengan UX terstruktur tanpa pengulangan kalimat.
 */
export default function LandingIntro() {
  return (
    <section id="ringkasan" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="text-xl font-bold tracking-tight text-[#0a1317] sm:text-2xl">
          Transparansi & Pengelolaan Dokumen Terintegrasi
        </h2>
        <p className="mt-4 text-sm leading-relaxed text-[#444950] sm:text-base">
          Seluruh berkas administrasi dan dokumen teknis pembangunan infrastruktur dihimpun dalam satu basis data terpusat. Dilengkapi fitur pencarian kata kunci dan filter per tahun anggaran untuk memudahkan penelusuran dokumen bagi kebutuhan instansi maupun keterbukaan informasi publik.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row flex-wrap">
          <Link
            href="/arsip"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0064e0] px-7 py-3 text-xs sm:text-sm font-bold text-white shadow-md transition-all hover:bg-[#0457cb] hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2 sm:w-auto cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Katalog Arsip Publik</span>
          </Link>
          <a
            href="#aspirasi-warga"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#dee3e9] bg-[#f8fafc] px-6 py-3 text-xs sm:text-sm font-bold text-[#0a1317] transition-colors hover:border-[#0064e0] hover:text-[#0064e0] hover:bg-[#eff6ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2 sm:w-auto"
          >
            <MessageSquareQuote className="h-4 w-4 text-[#0064e0]" />
            <span>Kirim Aspirasi & Evaluasi</span>
          </a>
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#ced0d4] bg-white px-6 py-3 text-xs sm:text-sm font-bold text-[#0a1317] transition-colors hover:bg-[#f1f4f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2 sm:w-auto"
          >
            <LogIn className="h-4 w-4 text-[#5d6c7b]" />
            <span>Login Pegawai</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

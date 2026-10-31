import { ChevronDown, MessageSquareQuote } from "lucide-react";
import { ASSETS } from "@/lib/landing-content";
import SmartImage from "./ui/SmartImage";

/**
 * Hero landing page.
 *
 * Mengikuti komposisi situs lama DPUPKP (foto montage dengan overlay gelap
 * dan teks terpusat), namun memakai gradasi dan tipografi aplikasi.
 */
export default function LandingHero() {
  return (
    <section
      id="beranda"
      className="relative isolate flex min-h-[480px] items-center justify-center overflow-hidden lg:min-h-[560px]"
    >
      {/* Foto latar (disediakan tim) */}
      <div className="absolute inset-0 -z-10">
        <SmartImage
          src={ASSETS.hero}
          alt="Dokumentasi kegiatan konstruksi dan infrastruktur Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman Kota Yogyakarta"
          fallback={ASSETS.placeholder}
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
      </div>

      {/* Overlay gelap */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-b from-[#0a1317]/85 via-[#0a1317]/70 to-[#0a1317]/90"
      />

      <div className="mx-auto w-full max-w-4xl px-4 py-20 text-center sm:px-6 lg:px-8">
        {/* Judul utama */}
        <h1 className="text-balance text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-5xl">
          Sistem Digitalisasi Arsip Proyek Strategis
        </h1>

        {/* Sub judul instansi */}
        <p className="mt-4 text-base font-semibold leading-relaxed text-white/90 sm:text-lg">
          Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman
        </p>
        <p className="mt-1 text-lg font-bold tracking-tight text-white sm:text-xl">
          Kota Yogyakarta
        </p>

        {/* Caption */}
        <p className="mx-auto mt-6 max-w-2xl text-sm leading-relaxed text-white/70">
          Portal terintegrasi untuk pengarsipan, pencarian, serta pemantauan
          dokumen kontrak dan teknis proyek strategis lintas bidang dan unit
          kerja — berbasis Role-Based Access Control.
        </p>

        {/* Shortcut Button Evaluasi dan Saran */}
        <div className="mt-8 flex items-center justify-center">
          <a
            href="#aspirasi-warga"
            className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm backdrop-blur-xs transition-all hover:bg-white/20 hover:border-white/60 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0091ff]"
          >
            <MessageSquareQuote className="h-4 w-4 text-[#0091ff]" />
            <span>Evaluasi dan Saran</span>
          </a>
        </div>

        {/* Petunjuk gulir */}
        <a
          href="#ringkasan"
          aria-label="Gulir ke ringkasan"
          className="mt-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white/80 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0091ff]"
        >
          <ChevronDown className="h-5 w-5 animate-bounce" />
        </a>
      </div>
    </section>
  );
}

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ASSETS } from "@/lib/landing-content";
import SmartImage from "./ui/SmartImage";

export default function LandingHero() {
  return (
    <section
      id="beranda"
      tabIndex={-1}
      aria-labelledby="judul-beranda"
      className="relative isolate flex min-h-[31rem] items-end overflow-hidden bg-ink-deep text-white md:min-h-[36rem] md:items-center lg:min-h-[39rem]"
    >
      <div className="absolute inset-0 -z-10">
        <SmartImage
          src={ASSETS.hero}
          alt="Kolase dokumentasi pekerjaan infrastruktur DPUPKP Kota Yogyakarta"
          fallback={ASSETS.placeholder}
          fill
          preload
          sizes="100vw"
          className="object-cover object-[56%_center] md:object-[center_58%]"
        />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-t from-[#0c192b] via-[#0c192b]/90 via-53% to-[#0c192b]/25 md:bg-linear-to-r md:via-[#0c192b]/75 md:via-48% md:to-[#0c192b]/12"
      />

      <div className="mx-auto w-full max-w-7xl px-5 pt-27 pb-11 sm:px-8 md:py-20">
        <h1
          id="judul-beranda"
          className="max-w-[15ch] text-balance text-[clamp(2.375rem,1.45rem+3.9vw,4.5rem)] leading-[1.03] font-semibold tracking-[-0.038em]"
        >
          Sistem Digitalisasi Arsip Pekerjaan
        </h1>
        <p className="mt-5 max-w-[39ch] text-pretty text-base leading-relaxed text-white/85 md:text-lg">
          Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman Kota Yogyakarta
        </p>
        <Link
          href="/arsip"
          className="mt-7 inline-flex min-h-12 items-center gap-2.5 rounded-full bg-cobalt px-5 py-2.5 text-sm leading-tight font-bold text-white transition-colors hover:bg-cobalt-deep focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white md:mt-9"
        >
          Jelajahi Katalog Arsip Publik
          <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
      </div>
    </section>
  );
}

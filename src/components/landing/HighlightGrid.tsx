import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PAKET_STRATEGIS } from "@/lib/landing-content";
import SectionHeading from "./ui/SectionHeading";
import SmartImage from "./ui/SmartImage";

/**
 * Sorotan enam Paket Strategis.
 *
 * Susunan foto dan teks berselang-seling mengikuti pola situs lama DPUPKP,
 * dengan kartu berounded dan warna khas aplikasi.
 */
export default function HighlightGrid() {
  return (
    <section id="paket-strategis" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Sorotan"
          title="Paket Strategis"
          description="Enam paket strategis yang menjadi sorotan pada periode ini. Seluruh metadata dan lampiran dokumennya kini dapat diakses melalui sistem arsip terpadu."
        />

        <div className="mt-12 space-y-12 sm:space-y-16">
          {PAKET_STRATEGIS.map((paket, index) => {
            const isImageLeft = index % 2 === 0;

            return (
              <article
                key={paket.title}
                className="grid grid-cols-1 items-center gap-6 md:grid-cols-2 md:gap-10"
              >
                {/* Foto */}
                <div
                  className={`relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#dee3e9] bg-[#f1f4f7] ${
                    isImageLeft ? "" : "md:order-2"
                  }`}
                >
                  <SmartImage
                    src={paket.image}
                    alt={paket.imageAlt}
                    fallback="/landing/placeholder.svg"
                    fill
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="object-cover transition-transform duration-500 hover:scale-[1.03]"
                  />
                </div>

                {/* Teks */}
                <div className={isImageLeft ? "" : "md:order-1"}>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0064e0]">
                    Paket {String(index + 1).padStart(2, "0")}
                  </span>

                  <h3 className="mt-2 text-xl font-bold tracking-tight text-[#0a1317] sm:text-2xl">
                    {paket.title}
                  </h3>

                  <p className="mt-3 text-sm leading-relaxed text-[#444950]">
                    {paket.description}
                  </p>

                  <Link
                    href={`/arsip?search=${encodeURIComponent(paket.title)}`}
                    className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-[#ced0d4] px-4 py-2 text-xs font-bold text-[#0a1317] transition-colors hover:border-[#0064e0] hover:bg-[#0064e0] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2"
                  >
                    Cari arsip paket ini
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

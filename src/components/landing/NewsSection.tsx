import { ExternalLink } from "lucide-react";
import { ASSETS, BERITA } from "@/lib/landing-content";
import SectionHeading from "./ui/SectionHeading";
import SmartImage from "./ui/SmartImage";

/**
 * Section "BERITA PROYEK" — dua kolom: gambar utama dan daftar berita
 * yang ditautkan ke sumber resmi.
 */
export default function NewsSection() {
  return (
    <section id="berita-proyek" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Publikasi Terkini"
          title="Warta Proyek Pembangunan"
          description="Kabar dan publikasi resmi terkait pelaksanaan paket strategis DPUPKP Kota Yogyakarta."
        />

        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-10">
          {/* Kolom kiri: gambar utama */}
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#dee3e9] bg-[#f1f4f7]">
            <SmartImage
              src={ASSETS.berita}
              alt="Kegiatan primi di lapangan proyek strategis DPUPKP Kota Yogyakarta"
              fallback={ASSETS.placeholder}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          </div>

          {/* Kolom kanan: daftar berita */}
          <div>
            <ul className="space-y-4">
              {BERITA.map((berita) => (
                <li key={berita.href}>
                  <a
                    href={berita.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block rounded-2xl border border-[#dee3e9] bg-white p-5 transition-colors hover:border-[#0064e0] hover:bg-[#f8fafc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0064e0] focus-visible:ring-offset-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-bold leading-snug text-[#0a1317] group-hover:text-[#0064e0]">
                        {berita.judul}
                      </h3>
                      <ExternalLink
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#8595a4] transition-colors group-hover:text-[#0064e0]"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#5d6c7b]">
                      {berita.ringkasan}
                    </p>
                    <p className="mt-3 font-mono text-[10px] uppercase tracking-wider text-[#8595a4]">
                      {berita.sumber}
                    </p>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

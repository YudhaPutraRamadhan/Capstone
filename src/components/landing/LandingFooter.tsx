import { Mail, MapPin, Phone, Printer } from "lucide-react";
import { ASSETS, KONTAK } from "@/lib/landing-content";
import SmartImage from "./ui/SmartImage";

/**
 * Footer landing page.
 *
 * Mengikuti tata letak footer situs lama (identitas dinas di atas, kontak
 * resmi di bawah), dengan warna gelap khas aplikasi.
 */
export default function LandingFooter() {
  return (
    <footer className="relative isolate overflow-hidden bg-[#0c192b] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-15"
      >
        <SmartImage
          src={ASSETS.hero}
          alt=""
          fill
          sizes="100vw"
          className="object-cover object-center"
        />
      </div>
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
          {/* Identitas dinas */}
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center">
                <SmartImage
                  src={ASSETS.logo}
                  alt=""
                  className="h-full w-full object-contain"
                  width={44}
                  height={44}
                />
              </span>
              <div>
                <p className="max-w-[35ch] text-base leading-snug font-semibold">
                  Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman
                </p>
                <p className="mt-1 text-sm text-white/85">Kota Yogyakarta</p>
              </div>
            </div>
            <p className="mt-5 max-w-[45ch] text-sm leading-relaxed text-white/85">
              Sistem Digitalisasi Arsip Pekerjaan — portal terpadu
              pengarsipan, pencarian, dan pemantauan dokumen kontrak serta teknis
              lintas bidang dan unit kerja.
            </p>
          </div>

          {/* Kontak resmi */}
          <div>
            <h2 className="text-base font-semibold text-white">
              Kontak Resmi
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-white/85">
              <li className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/40"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">{KONTAK.alamat}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone
                  className="h-3.5 w-3.5 shrink-0 text-white/40"
                  aria-hidden="true"
                />
                <span>Telp. {KONTAK.telepon}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Printer
                  className="h-3.5 w-3.5 shrink-0 text-white/40"
                  aria-hidden="true"
                />
                <span>Fax. {KONTAK.fax}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail
                  className="h-3.5 w-3.5 shrink-0 text-white/40"
                  aria-hidden="true"
                />
                <a
                  href={`mailto:${KONTAK.email}`}
                  className="text-white underline decoration-white/50 underline-offset-4 hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  {KONTAK.email}
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Baris bawah */}
      <div className="border-t border-white/10">
        <div className="mx-auto max-w-7xl px-5 py-5 text-xs leading-relaxed text-white/85 sm:px-8">
          <p>
            © {new Date().getFullYear()} Pemerintah Kota Yogyakarta · Dinas
            Pekerjaan Umum Perumahan dan Kawasan Permukiman
          </p>
          <p className="mt-1">
            Prototipe Capstone — Universitas Muhammadiyah Yogyakarta. Website
            resmi dinas:{" "}
            <a
              href={`https://${KONTAK.website}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white underline decoration-white/50 underline-offset-4 hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              {KONTAK.website}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

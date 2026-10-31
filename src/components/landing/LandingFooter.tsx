import Link from "next/link";
import { Mail, MapPin, Phone, Printer } from "lucide-react";
import { ASSETS, KONTAK, NAV_ITEMS } from "@/lib/landing-content";
import SmartImage from "./ui/SmartImage";

/**
 * Footer landing page.
 *
 * Mengikuti tata letak footer situs lama (identitas dinas di atas, kontak
 * resmi di bawah), dengan warna gelap khas aplikasi.
 */
export default function LandingFooter() {
  return (
    <footer className="bg-[#0a1317] text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
          {/* Identitas dinas */}
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white">
                <SmartImage
                  src={ASSETS.logo}
                  alt="Lambang DPUPKP Kota Yogyakarta"
                  className="h-full w-full object-contain"
                  width={44}
                  height={44}
                />
              </span>
              <div>
                <p className="text-sm font-bold tracking-tight">
                  Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman
                </p>
                <p className="text-xs text-white/60">Kota Yogyakarta</p>
              </div>
            </div>
            <p className="mt-5 max-w-sm text-xs leading-relaxed text-white/60">
              Sistem Digitalisasi Arsip Proyek Strategis — portal terpadu
              pengarsipan, pencarian, dan pemantauan dokumen kontrak serta teknis
              lintas bidang dan unit kerja.
            </p>
          </div>

          {/* Tautan */}
          <nav aria-label="Tautan footer">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0091ff]">
              Tautan
            </h2>
            <ul className="mt-4 space-y-2.5">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="text-xs text-white/70 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0091ff]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="#aspirasi-warga"
                  className="text-xs text-white/70 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0091ff]"
                >
                  Evaluasi & Saran
                </a>
              </li>
              <li>
                <Link
                  href="/login"
                  className="text-xs text-white/70 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0091ff]"
                >
                  Login
                </Link>
              </li>
            </ul>
          </nav>

          {/* Kontak resmi */}
          <div>
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0091ff]">
              Kontak Resmi
            </h2>
            <ul className="mt-4 space-y-3 text-xs text-white/70">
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
                  className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0091ff]"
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
        <div className="mx-auto max-w-7xl px-4 py-5 text-[11px] leading-relaxed text-white/50 sm:px-6 lg:px-8">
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
              className="underline decoration-white/30 underline-offset-2 transition-colors hover:text-white/80"
            >
              {KONTAK.website}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

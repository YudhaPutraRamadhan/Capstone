import Link from "next/link";
import { ArrowRight, Files, LogIn, MessageSquareQuote } from "lucide-react";
import SectionHeading from "./ui/SectionHeading";

const services = [
  { href: "/arsip", label: "Katalog Arsip Publik", icon: Files },
  { href: "#aspirasi-warga", label: "Kirim Aspirasi & Evaluasi", icon: MessageSquareQuote },
  { href: "/login", label: "Login Pegawai", icon: LogIn },
];

export default function LandingIntro() {
  return (
    <section id="ringkasan" aria-labelledby="judul-ringkasan" className="border-b border-hairline-soft bg-canvas py-11 sm:py-14">
      <div className="mx-auto grid max-w-7xl items-center gap-6 px-5 sm:px-8 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:gap-12 lg:gap-24">
        <SectionHeading
          id="judul-ringkasan"
          title="Transparansi & Pengelolaan Dokumen Terintegrasi"
          description="Seluruh berkas administrasi dan dokumen teknis pembangunan infrastruktur dihimpun dalam satu basis data terpusat. Dilengkapi fitur pencarian kata kunci dan filter per tahun anggaran untuk memudahkan penelusuran dokumen bagi kebutuhan instansi maupun keterbukaan informasi publik."
        />

        <ul className="divide-y divide-hairline-soft border-y border-hairline-soft">
          {services.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex min-h-13 items-center gap-3 rounded-sm px-2 py-2 text-sm font-semibold text-ink-deep transition-colors hover:bg-surface-soft hover:text-cobalt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
              >
                <Icon aria-hidden="true" className="size-4.5 shrink-0 text-cobalt" />
                <span>{label}</span>
                <ArrowRight aria-hidden="true" className="ml-auto size-4 shrink-0 text-steel group-hover:text-cobalt" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PAKET_STRATEGIS } from "@/lib/landing-content";
import SectionHeading from "./ui/SectionHeading";
import SmartImage from "./ui/SmartImage";

export default function HighlightGrid() {
  return (
    <section id="paket-strategis" tabIndex={-1} aria-labelledby="judul-paket-strategis" className="bg-background py-13 sm:py-18">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          id="judul-paket-strategis"
          title="Paket Strategis"
          description="Enam paket strategis yang menjadi sorotan pada periode ini. Seluruh metadata dan lampiran dokumennya kini dapat diakses melalui sistem arsip terpadu."
        />

        <div className="mt-7 grid gap-x-6 gap-y-8 sm:mt-9 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-10">
          {PAKET_STRATEGIS.map((paket) => (
            <article key={paket.title} className="flex min-w-0 flex-col border-b border-hairline pb-3">
              <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-surface-soft">
                <SmartImage
                  src={paket.image}
                  alt={paket.imageAlt}
                  fill
                  sizes="(min-width: 1280px) 384px, (min-width: 1024px) calc((100vw - 128px) / 3), (min-width: 640px) calc((100vw - 88px) / 2), calc(100vw - 40px)"
                  className="object-cover"
                />
              </div>
              <h3 className="mt-4 text-pretty text-xl leading-tight font-semibold tracking-tight text-ink-deep">
                {paket.title}
              </h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-charcoal">
                {paket.description}
              </p>
              <div className="mt-auto pt-2">
                <Link
                  href={`/arsip?search=${encodeURIComponent(paket.title)}`}
                  aria-label={`Cari arsip paket ini, ${paket.title}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-cobalt underline-offset-4 hover:text-cobalt-deep hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cobalt"
                >
                  Cari arsip paket ini
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

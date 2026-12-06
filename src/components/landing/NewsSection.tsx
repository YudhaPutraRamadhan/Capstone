import { ArrowUpRight } from "lucide-react";
import { connection } from "next/server";
import { listPublishedProjectNews } from "@/lib/project-news";
import { logEvent } from "@/lib/structured-log.cjs";
import SectionHeading from "./ui/SectionHeading";

export default async function NewsSection() {
  await connection();
  const news = await listPublishedProjectNews().catch((error: { code?: string }) => {
    logEvent("error", "project_news_read_failed", { errorCode: error.code ?? "UNKNOWN" });
    return null;
  });

  return (
    <section id="berita-proyek" tabIndex={-1} aria-labelledby="judul-berita-proyek" className="border-y border-hairline-soft bg-canvas py-13 sm:py-18">
      <div className="mx-auto grid max-w-7xl items-start gap-7 px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
        <SectionHeading
          id="judul-berita-proyek"
          title="Warta Proyek Pembangunan"
          description="Kabar dan publikasi resmi terkait pelaksanaan paket strategis DPUPKP Kota Yogyakarta."
        />

        {news?.length ? (
          <ul className="divide-y divide-hairline-soft border-y border-hairline-soft">
            {news.map((item) => (
              <li key={item.id}>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 rounded-sm px-2 py-4 transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt sm:px-4 sm:py-5"
                >
                  <div>
                    <h3 className="wrap-anywhere text-pretty text-base leading-snug font-semibold text-ink-deep group-hover:text-cobalt">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 wrap-anywhere text-sm leading-relaxed text-charcoal">{item.summary}</p>
                    <p className="mt-2.5 text-sm font-medium break-words text-steel">{item.source}</p>
                  </div>
                  <ArrowUpRight aria-hidden="true" className="mt-0.5 size-5 text-cobalt" />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-y border-hairline-soft px-2 py-4 text-sm text-steel sm:px-4">
            {news ? "Belum ada warta yang diterbitkan." : "Warta belum dapat dimuat. Silakan coba lagi nanti."}
          </p>
        )}
      </div>
    </section>
  );
}

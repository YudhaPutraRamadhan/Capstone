import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { connection } from "next/server";
import { listPublishedProjectNews } from "@/lib/project-news";
import { logEvent } from "@/lib/structured-log.cjs";
import SectionHeading from "./ui/SectionHeading";

type Story = Awaited<ReturnType<typeof listPublishedProjectNews>>[number];

function StoryCover({ story, featured = false }: { story: Story; featured?: boolean }) {
  if (!story.coverUrl) return null;
  return (
    <div className={featured
      ? "relative aspect-video overflow-hidden rounded-xl bg-surface-soft"
      : "relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-lg bg-surface-soft sm:w-32"}>
      <Image
        src={story.coverUrl}
        alt={story.coverAlt}
        fill
        sizes={featured ? "(min-width: 1280px) 650px, (min-width: 1024px) 52vw, 100vw" : "(min-width: 640px) 128px, 96px"}
        loading="lazy"
        unoptimized={story.coverUrl.startsWith("/api/")}
        className="object-cover"
      />
    </div>
  );
}

export default async function NewsSection() {
  await connection();
  const news = await listPublishedProjectNews().catch((error: { code?: string }) => {
    logEvent("error", "project_news_read_failed", { errorCode: error.code ?? "UNKNOWN" });
    return null;
  });

  return (
    <section id="berita-proyek" tabIndex={-1} aria-labelledby="judul-berita-proyek" className="border-y border-hairline-soft bg-canvas py-13 sm:py-18">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          id="judul-berita-proyek"
          title="Warta Proyek Pembangunan"
          description="Kabar dan publikasi resmi terkait pelaksanaan paket strategis DPUPKP Kota Yogyakarta."
        />

        {news?.length ? (
          <div className="mt-8 grid items-start gap-6 sm:mt-10 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:gap-10">
            <a href={news[0].url} target="_blank" rel="noopener noreferrer"
              className="group block rounded-xl border border-hairline-soft bg-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cobalt">
              <StoryCover story={news[0]} featured />
              <div className="flex items-start gap-3 p-4 sm:p-6">
                <div className="min-w-0 flex-1">
                  <h3 className="wrap-anywhere text-pretty text-xl leading-snug font-semibold text-ink-deep group-hover:text-cobalt sm:text-2xl">
                    {news[0].title}
                  </h3>
                  <p className="mt-2 wrap-anywhere text-sm leading-relaxed text-charcoal sm:text-base">{news[0].summary}</p>
                  <p className="mt-3 wrap-anywhere text-sm font-medium text-steel">{news[0].source}</p>
                </div>
                <ArrowUpRight aria-hidden="true" className="mt-1 size-5 shrink-0 text-cobalt" />
              </div>
            </a>
            {news.length > 1 && (
              <ul className="divide-y divide-hairline-soft border-y border-hairline-soft">
                {news.slice(1).map((story) => (
                  <li key={story.id}>
                    <a href={story.url} target="_blank" rel="noopener noreferrer"
                      className="group flex items-start gap-3 rounded-md px-1 py-4 transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt sm:gap-4 sm:px-2">
                      <StoryCover story={story} />
                      <div className="min-w-0 flex-1">
                        <h3 className="wrap-anywhere text-pretty text-base leading-snug font-semibold text-ink-deep group-hover:text-cobalt">
                          {story.title}
                        </h3>
                        <p className="mt-1.5 wrap-anywhere text-sm leading-relaxed text-charcoal">{story.summary}</p>
                        <p className="mt-2 wrap-anywhere text-sm font-medium text-steel">{story.source}</p>
                      </div>
                      <ArrowUpRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-cobalt" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p className="mt-8 border-y border-hairline-soft px-2 py-4 text-sm text-steel sm:px-4">
            {news ? "Belum ada warta yang diterbitkan." : "Warta belum dapat dimuat. Silakan coba lagi nanti."}
          </p>
        )}
      </div>
    </section>
  );
}

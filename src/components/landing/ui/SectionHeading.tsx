interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  id?: string;
  align?: "center" | "left";
}

/**
 * Judul section dengan garis horizontal di kedua sisi — motif yang
 * dipertahankan dari desain situs lama DPUPKP, namun dengan tipografi
 * dan warna khas aplikasi.
 */
export default function SectionHeading({
  eyebrow,
  title,
  description,
  id,
  align = "center",
}: SectionHeadingProps) {
  const isCenter = align === "center";

  const rule = (
    <span
      aria-hidden="true"
      className="hidden h-px w-12 shrink-0 bg-[#ced0d4] sm:block"
    />
  );

  return (
    <div className={isCenter ? "text-center" : "text-left"}>
      {eyebrow && (
        <p className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0064e0]">
          {eyebrow}
        </p>
      )}

      <div
        className={`flex items-center gap-4 ${
          isCenter ? "justify-center" : "justify-start"
        }`}
      >
        {isCenter && rule}
        <h2
          id={id}
          className="text-2xl font-bold tracking-tight text-[#0a1317] sm:text-3xl"
        >
          {title}
        </h2>
        {isCenter && rule}
      </div>

      {description && (
        <p
          className={`mt-4 text-sm leading-relaxed text-[#5d6c7b] ${
            isCenter ? "mx-auto max-w-2xl" : "max-w-2xl"
          }`}
        >
          {description}
        </p>
      )}
    </div>
  );
}

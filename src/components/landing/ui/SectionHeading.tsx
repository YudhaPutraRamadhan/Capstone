interface SectionHeadingProps {
  id: string;
  title: string;
  description: string;
  align?: "left" | "center";
}

export default function SectionHeading({ id, title, description, align = "left" }: SectionHeadingProps) {
  return (
    <div className={align === "center" ? "text-center [&>*]:mx-auto" : undefined}>
      <h2 id={id} className="max-w-[24ch] text-balance text-[clamp(1.75rem,1.45rem+1.3vw,2.625rem)] leading-[1.12] font-semibold tracking-[-0.035em] text-ink-deep">
        {title}
      </h2>
      <p className="mt-3 max-w-[68ch] text-pretty text-[0.9375rem] leading-relaxed text-steel sm:text-base">
        {description}
      </p>
    </div>
  );
}

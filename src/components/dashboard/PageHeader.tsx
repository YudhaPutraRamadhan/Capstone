import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

interface PageHeaderProps {
  title: string;
  icon: ComponentType<{ className?: string }>;
  breadcrumb?: string;
  description?: string;
  actions?: ReactNode;
}

/**
 * Header standar untuk seluruh halaman dashboard.
 *
 * Judul, konteks, dan aksi utama halaman.
 */
export default function PageHeader({
  title,
  icon: Icon,
  breadcrumb,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-1">
      <div className="min-w-0">
        {breadcrumb && (
          <div className="mb-2 text-sm font-medium text-steel">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-sm hover:text-cobalt-deep"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Dashboard
            </Link>
          </div>
        )}

        <h1 className="flex items-start gap-2.5 text-2xl leading-tight font-semibold tracking-tight text-ink-deep sm:text-3xl">
          <span aria-hidden="true" className="mt-1 shrink-0 text-cobalt-deep"><Icon className="size-5 sm:size-6" /></span>
          <span className="wrap-anywhere">{title}</span>
        </h1>

        {description && (
          <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-steel">{description}</p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </header>
  );
}

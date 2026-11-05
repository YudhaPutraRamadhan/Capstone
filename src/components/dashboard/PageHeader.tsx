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
 * Menyatukan breadcrumb, judul, ikon, deskripsi opsional, dan area aksi
 * agar tampilan heading konsisten di semua halaman.
 */
export default function PageHeader({
  title,
  icon: Icon,
  breadcrumb,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-[#dee3e9] pb-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        {breadcrumb && (
          <div className="mb-1.5 flex items-center gap-2 text-xs font-medium text-[#5d6c7b]">
            <Link
              href="/dashboard"
              className="flex items-center gap-1 transition-colors hover:text-[#0064e0]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>
            <span className="text-[#ced0d4]">/</span>
            <span className="font-bold text-[#0a1317]">{breadcrumb}</span>
          </div>
        )}

        <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-[#0a1317] sm:text-2xl">
          <Icon className="h-6 w-6 text-[#0064e0]" />
          {title}
        </h1>

        {description && (
          <p className="mt-1 text-xs text-[#5d6c7b]">{description}</p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

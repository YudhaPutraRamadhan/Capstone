import Link from "next/link";
import { FolderX, ArrowLeft, LayoutDashboard } from "lucide-react";

export default function ProjectNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#fef2f2] text-[#e41e3f] ring-8 ring-[#fee2e2]">
        <FolderX className="h-8 w-8 stroke-[1.75]" />
      </div>

      <div className="inline-block rounded-full bg-[#fee2e2] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#b91c1c] mb-2.5">
        Berkas Tidak Ditemukan
      </div>

      <h2 className="text-xl font-bold text-[#1c2d42]">Arsip Proyek Tidak Ditemukan</h2>
      <p className="mt-2 max-w-md text-xs leading-relaxed text-[#5d6c7b]">
        Nomor arsip atau ID proyek yang Anda cari tidak terdaftar dalam basis data DPUPKP, telah dihapus, atau Anda tidak memiliki hak akses untuk membukanya.
      </p>

      <div className="mt-6 flex items-center justify-center gap-3">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 rounded-lg bg-[#0064e0] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#0052b8] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Daftar Proyek</span>
        </Link>
      </div>
    </div>
  );
}

import Link from "next/link";
import { FileQuestion, ArrowLeft, Home, LayoutDashboard, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-between text-[#1c2d42]">
      {/* Top Banner Header */}
      <header className="border-b border-[#dee3e9] bg-white px-6 py-4 shadow-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0064e0] text-white font-bold shadow-xs">
              PU
            </div>
            <div>
              <h1 className="text-sm font-bold text-[#1c2d42] leading-tight">
                Sistem Kearsipan Digital DPUPKP
              </h1>
              <p className="text-[11px] text-[#5d6c7b]">Pemerintah Kota Yogyakarta</p>
            </div>
          </div>
          <Link
            href="/"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#0064e0] hover:text-[#0051b3] transition-colors"
          >
            <Home className="h-4 w-4" />
            <span>Beranda Utama</span>
          </Link>
        </div>
      </header>

      {/* Main 404 Container */}
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg rounded-2xl border border-[#dee3e9] bg-white p-8 text-center shadow-md">
          {/* Badge Icon */}
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#eff6ff] text-[#0064e0] ring-8 ring-[#f0f7ff]">
            <FileQuestion className="h-10 w-10 stroke-[1.75]" />
          </div>

          {/* Error Code & Title */}
          <div className="inline-block rounded-full bg-[#fee2e2] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#dc2626] mb-3">
            Error 404 • Not Found
          </div>
          <h2 className="text-2xl font-bold text-[#1c2d42] tracking-tight">
            Halaman atau Berkas Tidak Ditemukan
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#5d6c7b]">
            Dokumen, arsip proyek, atau alamat halaman yang Anda tuju tidak tersedia di sistem.
            Mungkin tautan telah kedaluwarsa, berkas telah dipindahkan, atau Anda belum memiliki hak akses.
          </p>

          {/* Action Buttons */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/dashboard"
              className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#0064e0] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#0052b8] transition-colors"
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>Buka Dashboard</span>
            </Link>
            <Link
              href="/"
              className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-[#dee3e9] bg-white px-5 py-2.5 text-xs font-semibold text-[#1c2d42] hover:bg-[#f8fafc] transition-colors"
            >
              <Home className="h-4 w-4 text-[#5d6c7b]" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>

          {/* Quick Help Footer */}
          <div className="mt-8 border-t border-[#f1f4f7] pt-6 text-left">
            <p className="text-xs font-semibold text-[#1c2d42] mb-1.5 flex items-center gap-1.5">
              <Search className="h-3.5 w-3.5 text-[#0064e0]" />
              Tips Pencarian:
            </p>
            <ul className="text-[11px] text-[#5d6c7b] space-y-1 list-disc list-inside">
              <li>Pastikan nomor berkas / kode arsip yang Anda masukkan sudah sesuai format.</li>
              <li>Jika mencari proyek strategis, gunakan fitur filter pada halaman beranda atau dashboard.</li>
              <li>Jika berkas terkunci (🔒), hubungi Super Admin atau Bidang yang berwenang.</li>
            </ul>
          </div>
        </div>
      </main>

      {/* Simple Footer */}
      <footer className="border-t border-[#dee3e9] bg-white py-3.5 text-center text-xs text-[#5d6c7b]">
        © 2026 Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman (DPUPKP) Kota Yogyakarta
      </footer>
    </div>
  );
}

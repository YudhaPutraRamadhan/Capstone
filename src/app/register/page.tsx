"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  FolderArchive,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();

  useEffect(() => {
    // Otomatis arahkan ke halaman katalog arsip digital dalam 3 detik
    const timer = setTimeout(() => {
      router.push("/arsip");
    }, 3000);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-[#f8fafc] text-[#1c1e21]">
      <div className="h-1.5 w-full bg-[#0064e0]" />

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-lg bg-white rounded-[28px] border border-[#dee3e9] shadow-[0_4px_24px_rgba(20,22,26,0.06)] p-8 sm:p-10 text-center animate-fade-in">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#eff6ff] text-[#0064e0] border border-[#bfdbfe] mb-4">
            <FolderArchive className="h-8 w-8" />
          </div>

          <span className="text-[11px] font-bold tracking-wider uppercase text-[#5d6c7b] bg-[#f1f4f7] px-3.5 py-1 rounded-full border border-[#dee3e9] mb-3 inline-block">
            Pemberitahuan Layanan Publik
          </span>

          <h1 className="text-xl sm:text-2xl font-black text-[#0a1317] tracking-tight">
            Akses Arsip Lebih Mudah
          </h1>

          <div className="mt-4 rounded-2xl bg-[#f0fdf4] border border-[#bbf7d0] p-4 text-xs text-[#166534] text-left leading-relaxed">
            <div className="flex items-center gap-2 font-bold text-[#15803d] mb-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Tidak Perlu Membuat Akun & Password</span>
            </div>
            Sesuai kebijakan Dinas PUPKP Kota Yogyakarta, masyarakat umum kini tidak memerlukan pendaftaran akun email & password. Anda cukup mengisi **Buku Tamu Digital** (Nama, Alamat, No. Telepon) saat membuka katalog arsip.
          </div>

          <p className="mt-4 text-xs text-[#5d6c7b]">
            Mengalihkan Anda ke katalog arsip dalam 3 detik...
          </p>

          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/"
              className="w-full sm:w-auto rounded-full border border-[#dee3e9] px-5 py-2.5 text-xs font-bold text-[#444950] hover:bg-[#f1f4f7] transition-colors"
            >
              Kembali ke Beranda
            </Link>
            <Link
              href="/arsip"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#0064e0] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#0052b8] transition-all shadow-md"
            >
              <span>Buka Katalog Arsip Sekarang</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 flex items-center justify-center gap-1.5 text-[11px] text-[#8595a4]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#16a34a]" />
            <span>Kepatuhan PPID Kota Yogyakarta & UU No. 14 Tahun 2008</span>
          </div>
        </div>
      </div>

      <footer className="py-6 px-4 text-center text-xs text-[#5d6c7b] border-t border-[#dee3e9] bg-white">
        <p>© 2026 DPUPKP Kota Yogyakarta. Hak Cipta Dilindungi.</p>
      </footer>
    </div>
  );
}

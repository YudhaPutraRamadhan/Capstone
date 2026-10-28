"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home, ShieldAlert, ArrowLeft } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log error detail untuk audit dev / monitoring
    console.error("[System Error Caught]:", error);
  }, [error]);

  const isNetworkOrTimeout =
    error.message?.toLowerCase().includes("timeout") ||
    error.message?.toLowerCase().includes("fetch") ||
    error.message?.toLowerCase().includes("network") ||
    error.message?.toLowerCase().includes("connection");

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-between text-[#1c2d42]">
      {/* Top Banner Header */}
      <header className="border-b border-[#dee3e9] bg-white px-6 py-4 shadow-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#e41e3f] text-white font-bold shadow-xs">
              !
            </div>
            <div>
              <h1 className="text-sm font-bold text-[#1c2d42] leading-tight">
                Pemberitahuan Sistem DPUPKP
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

      {/* Main Error Container */}
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg rounded-2xl border border-[#dee3e9] bg-white p-8 text-center shadow-md">
          {/* Badge Icon */}
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#fef2f2] text-[#e41e3f] ring-8 ring-[#fee2e2]">
            <AlertTriangle className="h-10 w-10 stroke-[1.75]" />
          </div>

          {/* Status Label */}
          <div className="inline-block rounded-full bg-[#fee2e2] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#b91c1c] mb-3">
            {isNetworkOrTimeout ? "Kendala Koneksi / Timeout" : "Internal Server Error • 500"}
          </div>

          <h2 className="text-2xl font-bold text-[#1c2d42] tracking-tight">
            {isNetworkOrTimeout
              ? "Waktu Tunggu Server Habis (Timeout)"
              : "Terjadi Kendala pada Pemrosesan Data"}
          </h2>

          <p className="mt-2.5 text-sm leading-relaxed text-[#5d6c7b]">
            {isNetworkOrTimeout
              ? "Sistem tidak dapat terhubung ke basis data Supabase atau server merespons terlalu lama. Silakan periksa koneksi internet Anda atau coba muat ulang."
              : "Maaf, sistem kearsipan mengalami kesalahan internal saat memproses permintaan Anda. Data Anda tetap tersimpan aman di basis data."}
          </p>

          {/* Error Digest/Code Detail (Discreet for debugging) */}
          {error.digest && (
            <div className="mt-4 rounded-lg bg-[#f1f4f7] px-3 py-1.5 text-[11px] font-mono text-[#5d6c7b] inline-block">
              Kode Insiden: <span className="font-semibold text-[#1c2d42]">{error.digest}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#0064e0] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#0052b8] transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Coba Muat Ulang</span>
            </button>
            <Link
              href="/"
              className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-[#dee3e9] bg-white px-5 py-2.5 text-xs font-semibold text-[#1c2d42] hover:bg-[#f8fafc] transition-colors"
            >
              <Home className="h-4 w-4 text-[#5d6c7b]" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>

          {/* Helpdesk Notice */}
          <div className="mt-8 rounded-xl border border-[#fef3c7] bg-[#fffbeb] p-3.5 text-left text-xs text-[#92400e]">
            <div className="flex items-center gap-2 font-semibold text-[#b45309] mb-1">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Layanan Dukungan Teknis</span>
            </div>
            <p className="text-[11px] leading-relaxed text-[#b45309]">
              Jika kendala ini terus berulang, silakan kirimkan laporan melalui menu Kritik & Saran di halaman muka atau hubungi Administrator Sistem DPUPKP.
            </p>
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

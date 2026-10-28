"use client";

import { useEffect } from "react";
import { AlertOctagon, RefreshCw } from "lucide-react";

export default function GlobalRootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Fatal Root Error Caught]:", error);
  }, [error]);

  return (
    <html lang="id">
      <body className="min-h-screen bg-[#f8fafc] text-[#1c2d42] flex items-center justify-center p-4 font-sans">
        <div className="w-full max-w-md rounded-2xl border border-[#dee3e9] bg-white p-8 text-center shadow-lg">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#fef2f2] text-[#e41e3f] ring-8 ring-[#fee2e2]">
            <AlertOctagon className="h-8 w-8 stroke-[1.75]" />
          </div>
          <h2 className="text-xl font-bold text-[#1c2d42]">Terjadi Gangguan Sistem</h2>
          <p className="mt-2 text-xs leading-relaxed text-[#5d6c7b]">
            Aplikasi kearsipan digital DPUPKP mengalami kendala saat memuat tata letak utama. Silakan muat ulang halaman.
          </p>
          {error.digest && (
            <p className="mt-3 text-[10px] font-mono text-[#5d6c7b]">
              Ref: {error.digest}
            </p>
          )}
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="flex items-center gap-2 rounded-lg bg-[#0064e0] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#0052b8] transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Muat Ulang Halaman</span>
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}

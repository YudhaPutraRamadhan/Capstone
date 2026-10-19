"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Loader2 } from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me", {
          method: "GET",
          headers: { "Cache-Control": "no-cache" },
        });

        if (!isMounted) return;

        if (res.ok) {
          const data = await res.json();
          if (data && (data.user || data.id)) {
            router.replace("/dashboard");
            return;
          }
        }
        router.replace("/login");
      } catch {
        if (isMounted) {
          router.replace("/login");
        }
      } finally {
        if (isMounted) {
          setChecking(false);
        }
      }
    }

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, [router]);

  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-50 px-4">
      <div className="flex flex-col items-center gap-4 text-center max-w-sm p-8 bg-white rounded-2xl shadow-lg border border-slate-200">
        <div className="w-16 h-16 rounded-2xl bg-blue-900 flex items-center justify-center text-white shadow-md shadow-blue-900/20">
          <Building2 className="w-9 h-9" />
        </div>
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-800">
            Sistem Arsip Proyek Strategis
          </h1>
          <p className="text-sm font-medium text-slate-500">
            DPUPKP Kota Yogyakarta
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-blue-800 bg-blue-50 px-3 py-1.5 rounded-full mt-2">
          <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
          <span>Memeriksa status otentikasi...</span>
        </div>
      </div>
    </main>
  );
}

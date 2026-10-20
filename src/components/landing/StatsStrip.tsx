"use client";

import { useEffect, useState } from "react";
import { Building2, FileStack, FolderArchive, Wallet } from "lucide-react";
import { formatRupiah } from "@/lib/utils";

interface PublicStats {
  total_arsip: number;
  total_nilai_proyek: number;
  total_divisi: number;
  total_bidang: number;
  total_upt: number;
  total_sekretariat: number;
  dokumen_lengkap: number;
  dokumen_belum_lengkap: number;
}

/**
 * Strip statistik arsip yang diambil langsung dari basis data.
 *
 * Endpoint `/api/public/stats` hanya mengembalikan angka agregat sehingga
 * aman dipublikasikan tanpa sesi.
 */
export default function StatsStrip() {
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/public/stats");
        if (!res.ok) return;
        const data = (await res.json()) as PublicStats;
        if (!cancelled) setStats(data);
      } catch {
        // Gagal memuat statistik tidak boleh menggagalkan tampilan halaman.
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const items = [
    {
      icon: FolderArchive,
      label: "Arsip Proyek Terdaftar",
      value: stats ? stats.total_arsip.toLocaleString("id-ID") : "—",
      hint: stats
        ? `${stats.dokumen_lengkap} proyek lengkap, ${stats.dokumen_belum_lengkap} belum lengkap`
        : "Memuat data…",
    },
    {
      icon: Building2,
      label: "Unit Kerja Terlayani",
      value: stats ? stats.total_divisi.toString() : "—",
      hint: stats
        ? `${stats.total_bidang} Bidang · ${stats.total_upt} UPT · ${stats.total_sekretariat} Sekretariat`
        : "Memuat data…",
    },
    {
      icon: Wallet,
      label: "Total Nilai Kontrak",
      value: stats ? formatRupiah(stats.total_nilai_proyek) : "—",
      hint: stats ? "Seluruh paket strategis terdaftar" : "Memuat data…",
    },
    {
      icon: FileStack,
      label: "Jenis Dokumen Wajib",
      value: "6",
      hint: "SPK · SPMK · BA · Spektek · RAB · As-Built",
    },
  ];

  return (
    <section id="ringkasan" className="border-y border-[#dee3e9] bg-[#f8fafc] py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-2xl border border-[#dee3e9] bg-white p-5 shadow-[0_1px_3px_rgba(20,22,26,0.04)]"
              >
                <div className="flex items-center gap-2 text-[#5d6c7b]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <dt className="text-[11px] font-semibold uppercase tracking-wider">
                    {item.label}
                  </dt>
                </div>
                <dd className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#0a1317]">
                  {item.value}
                </dd>
                <p className="mt-1 text-[11px] leading-relaxed text-[#8595a4]">
                  {item.hint}
                </p>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}

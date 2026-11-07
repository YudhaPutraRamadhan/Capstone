"use client";

import { useState, useEffect, useCallback } from "react";
import PageHeader from "@/components/dashboard/PageHeader";
import {
  BookOpen,
  Search,
  Download,
  Calendar,
  Phone,
  MapPin,
  Clock,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  RotateCcw,
  Users,
  X,
  FileSpreadsheet,
} from "lucide-react";
import type { GuestBookEntry } from "@/types";

export default function BukuTamuDashboardPage() {
  const [entries, setEntries] = useState<GuestBookEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Pagination
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 25;
  const [totalCount, setTotalCount] = useState(0);

  // Export
  const [isExporting, setIsExporting] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  // Stats
  const [stats, setStats] = useState<{
    total_semua: number;
    bulan_ini: number;
    hari_ini: number;
    bulanan: { month: string; total: number }[];
  }>({
    total_semua: 0,
    bulan_ini: 0,
    hari_ini: 0,
    bulanan: [],
  });

  // Filter bulanan pada card statistik (12 bulan terakhir)
  const [selectedMonth, setSelectedMonth] = useState("");
  const [monthOptions, setMonthOptions] = useState<
    { month: string; label: string; isCurrent: boolean }[]
  >([]);

  useEffect(() => {
    queueMicrotask(() => {
      const now = new Date();
      const options = Array.from({ length: 12 }, (_, index) => {
        const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
        const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        return {
          month,
          label: new Intl.DateTimeFormat("id-ID", {
            month: "long",
            year: "numeric",
          }).format(date),
          isCurrent: index === 0,
        };
      });
      setMonthOptions(options);
      setSelectedMonth((previous) => previous || options[0].month);
    });
  }, []);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchEntries = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      params.set("page", currentPage.toString());
      params.set("limit", pageSize.toString());

      const res = await fetch(`/api/guest-books?${params.toString()}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Gagal memuat data buku tamu.");
      }

      const json = await res.json();
      setEntries(json.entries || []);
      setTotalCount(json.pagination?.total || 0);
      if (json.stats) {
        setStats({
          total_semua: Number(json.stats.total_semua || 0),
          bulan_ini: Number(json.stats.bulan_ini || 0),
          hari_ini: Number(json.stats.hari_ini || 0),
          bulanan: Array.isArray(json.stats.bulanan) ? json.stats.bulanan : [],
        });
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan koneksi.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, currentPage, pageSize]);

  useEffect(() => {
    queueMicrotask(() => {
      fetchEntries();
    });
  }, [fetchEntries]);

  // Format timestamp to WIB
  const formatWIB = (iso: string) => {
    try {
      const d = new Date(iso);
      return new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(d) + " WIB";
    } catch {
      return iso;
    }
  };

  // Ekspor laporan (CSV atau Excel) — server-side agar seluruh data terambil
  const handleExport = (format: "csv" | "xlsx") => {
    setIsExporting(true);
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    params.set("format", format);

    const exportUrl = `/api/guest-books?${params.toString()}`;
    const link = document.createElement("a");
    link.href = exportUrl;
    link.setAttribute(
      "download",
      `buku_tamu_dpupkp_${new Date().toISOString().slice(0, 10)}.${format === "xlsx" ? "xlsx" : "csv"}`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => setIsExporting(false), 1500);
  };

  const handleExportCSV = () => handleExport("csv");
  const handleExportXLSX = () => handleExport("xlsx");

  // Tutup dropdown ekspor bila klik di luar
  useEffect(() => {
    if (!exportMenuOpen) return;
    const handler = () => setExportMenuOpen(false);
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [exportMenuOpen]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  // Total pengunjung untuk bulan yang sedang dipilih pada card statistik
  const monthlyTotals = new Map(
    stats.bulanan.map((item) => [item.month, item.total])
  );
  const selectedMonthOption = monthOptions.find(
    (option) => option.month === selectedMonth
  );
  const selectedMonthTotal = selectedMonth
    ? monthlyTotals.get(selectedMonth) ??
      (selectedMonthOption?.isCurrent ? stats.bulan_ini : 0)
    : stats.bulan_ini;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Buku Tamu Pengunjung Publik"
        icon={BookOpen}
        breadcrumb="Buku Tamu"
        description="Rekap data masyarakat dan pihak eksternal yang mengakses katalog arsip proyek digital"
        actions={
          <>
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExportMenuOpen((prev) => !prev);
                }}
                disabled={entries.length === 0 || isExporting}
                className="inline-flex items-center gap-2 rounded-full border border-[#dee3e9] bg-white px-4 py-2 text-xs font-bold text-[#444950] transition-colors hover:bg-[#f1f4f7] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 text-[#0064e0]" />
                )}
                <span className="text-[#0064e0]">Ekspor Data</span>
                <ChevronDown className="h-3 w-3" />
              </button>

              {exportMenuOpen && !isExporting && (
                <div className="absolute right-0 z-30 mt-2 w-44 overflow-hidden rounded-xl border border-[#dee3e9] bg-white shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      handleExportCSV();
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-[#0a1317] transition-colors hover:bg-[#f1f4f7]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#5d6c7b]" />
                    Ekspor CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      handleExportXLSX();
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-[#0a1317] transition-colors hover:bg-[#f1f4f7]"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-[#31a24c]" />
                    Ekspor Excel (.xlsx)
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => fetchEntries()}
              title="Perbarui Data"
              className="flex items-center gap-1.5 rounded-full border border-[#dee3e9] bg-white px-4 py-2 text-xs font-bold text-[#444950] transition-colors hover:bg-[#f1f4f7] hover:text-[#0a1317]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </>
        }
      />

      {/* Stats & Search */}
      <div className="rounded-3xl border border-[#dee3e9] bg-white p-6 shadow-xs sm:p-8">
        {/* 3 Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-[#f8fafc] border border-[#dee3e9] p-4.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#5d6c7b]">Total Pengunjung Terdaftar</span>
              <Users className="h-4 w-4 text-[#0064e0]" />
            </div>
            <p className="text-2xl font-black text-[#0a1317] mt-2 font-mono">
              {stats.total_semua.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-[#8595a4] mt-0.5">Seluruh kunjungan arsip publik</p>
          </div>

          <div className="rounded-2xl bg-[#f8fafc] border border-[#dee3e9] p-4.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="guest-book-month"
                className="text-xs font-bold text-[#5d6c7b]"
              >
                Pengunjung Bulanan
              </label>
              <Calendar className="h-4 w-4 shrink-0 text-[#16a34a]" />
            </div>
            <select
              id="guest-book-month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="mt-2 w-full cursor-pointer rounded-full border border-[#dee3e9] bg-white px-3 py-1.5 text-xs font-bold text-[#0a1317] focus:border-[#16a34a] focus:outline-none"
            >
              {monthOptions.map((option) => (
                <option key={option.month} value={option.month}>
                  {option.label}
                  {option.isCurrent ? " (Bulan Ini)" : ""}
                </option>
              ))}
            </select>
            <p className="text-2xl font-black text-[#16a34a] mt-2 font-mono">
              {selectedMonthTotal.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-[#8595a4] mt-0.5">
              {selectedMonthOption?.isCurrent
                ? "Tamu aktif bulan berjalan"
                : `Tamu terdaftar pada ${selectedMonthOption?.label ?? "bulan terpilih"}`}
            </p>
          </div>

          <div className="rounded-2xl bg-[#f8fafc] border border-[#dee3e9] p-4.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#5d6c7b]">Hari Ini</span>
              <Clock className="h-4 w-4 text-[#f59e0b]" />
            </div>
            <p className="text-2xl font-black text-[#0a1317] mt-2 font-mono">
              {stats.hari_ini.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-[#8595a4] mt-0.5">Kunjungan dalam 24 jam terakhir</p>
          </div>
        </div>

        {/* Search Bar */}
        <div className="mt-6">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8595a4]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari berdasarkan nama tamu, nomor telepon, alamat domisili, atau keperluan..."
              className="w-full rounded-2xl border border-[#dee3e9] bg-[#f8fafc] pl-10 pr-4 py-2.5 text-xs text-[#0a1317] placeholder-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8595a4] hover:text-[#0a1317]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="overflow-hidden rounded-3xl bg-white border border-[#dee3e9] shadow-xs">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-[#0064e0]" />
              <p className="text-xs font-bold text-[#5d6c7b]">Memuat log buku tamu publik...</p>
            </div>
          ) : error ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-xs font-bold text-[#e41e3f]">{error}</p>
              <button
                type="button"
                onClick={() => fetchEntries()}
                className="rounded-full bg-[#0a1317] px-4 py-2 text-xs font-bold text-white"
              >
                Coba Lagi
              </button>
            </div>
          ) : entries.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="rounded-full bg-[#f1f4f7] p-4 text-[#8595a4]">
                <BookOpen className="h-8 w-8" />
              </div>
              <h3 className="text-sm font-bold text-[#0a1317]">Belum ada data buku tamu</h3>
              <p className="text-xs text-[#5d6c7b] max-w-sm">
                Setiap warga masyarakat yang mengisi buku tamu saat mengakses katalog arsip publik akan otomatis tercatat di sini.
              </p>
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#dee3e9] bg-[#f8fafc] text-[11px] font-extrabold uppercase tracking-wider text-[#5d6c7b]">
                  <th className="px-4 py-3.5 whitespace-nowrap">Waktu Akses</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Nama Pengunjung</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Kontak (Telepon / WA)</th>
                  <th className="px-4 py-3.5 min-w-[200px]">Alamat / Domisili / Instansi</th>
                  <th className="px-4 py-3.5 min-w-[200px]">Keperluan Akses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dee3e9]">
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#f8fafc] transition-colors">
                    {/* Waktu */}
                    <td className="px-4 py-3.5 font-mono text-[11px] text-[#5d6c7b] whitespace-nowrap">
                      {formatWIB(entry.created_at)}
                    </td>

                    {/* Nama */}
                    <td className="px-4 py-3.5 font-bold text-[#0a1317] whitespace-nowrap">
                      <span className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#eff6ff] text-[#0064e0] text-[10px] font-black shrink-0">
                          {entry.nama.charAt(0).toUpperCase()}
                        </span>
                        {entry.nama}
                      </span>
                    </td>

                    {/* Kontak */}
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono">
                      <a
                        href={`https://wa.me/${entry.no_telp.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-bold text-[#0064e0] hover:underline"
                        title="Hubungi via WhatsApp"
                      >
                        <Phone className="h-3 w-3" />
                        <span>{entry.no_telp}</span>
                      </a>
                    </td>

                    {/* Alamat */}
                    <td className="px-4 py-3.5 text-xs text-[#444950]">
                      <span className="flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#e41e3f] shrink-0 mt-0.5" />
                        <span>{entry.alamat}</span>
                      </span>
                    </td>

                    {/* Keperluan */}
                    <td className="px-4 py-3.5 text-xs text-[#5d6c7b]">
                      {entry.keperluan || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#dee3e9] px-6 py-3.5 bg-[#f8fafc]">
          <div className="flex items-center gap-1.5 text-xs text-[#5d6c7b]">
            <span>Menampilkan</span>
            <span className="font-bold text-[#0a1317]">
              {totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1}
            </span>
            <span>–</span>
            <span className="font-bold text-[#0a1317]">
              {Math.min(currentPage * pageSize, totalCount)}
            </span>
            <span>dari</span>
            <span className="font-bold text-[#0a1317]">{totalCount}</span>
            <span>tamu</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage <= 1 || loading}
              className="rounded-full border border-[#dee3e9] bg-white p-1.5 text-[#444950] hover:bg-[#f1f4f7] disabled:opacity-30"
              aria-label="Sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold text-[#0a1317] px-2">
              Hal {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage >= totalPages || loading}
              className="rounded-full border border-[#dee3e9] bg-white p-1.5 text-[#444950] hover:bg-[#f1f4f7] disabled:opacity-30"
              aria-label="Selanjutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

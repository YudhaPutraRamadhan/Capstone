"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Building2,
  Search,
  Filter,
  FileText,
  FileCheck,
  FolderArchive,
  ArrowLeft,
  LogIn,
  Home,
  RotateCcw,
  Eye,
  Download,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Info,
  Calendar,
  Layers,
  MapPin,
  Coins,
  CheckCircle2,
  X,
  FileSpreadsheet,
} from "lucide-react";
import type { ProjectDataWithDivision } from "@/types";

const DPUPKP_DIVISIONS = [
  { id: 1, name: "Bidang Bina Marga (Jalan & Jembatan)", code: "BM" },
  { id: 2, name: "Bidang Sumber Daya Air & Drainase", code: "SDA" },
  { id: 3, name: "Bidang Perumahan & Kawasan Permukiman", code: "PKP" },
  { id: 4, name: "Bidang Penataan Bangunan & Gedung Daerah", code: "PB" },
  { id: 5, name: "Bidang Pengawasan & Regulasi Jasa Konstruksi", code: "WAS" },
  { id: 6, name: "UPT Pengelolaan Air Limbah (PAL)", code: "UPT-PAL" },
  { id: 7, name: "UPT Penerangan Jalan Umum (PJU)", code: "UPT-PJU" },
  { id: 8, name: "UPT Rumah Susun Sederhana Sewa (Rusunawa)", code: "UPT-RUSUN" },
  { id: 9, name: "Sekretariat DPUPKP Kota Yogyakarta", code: "SEKRETARIAT" },
];

export default function PublicArchivePage() {
  const [projects, setProjects] = useState<ProjectDataWithDivision[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedTahun, setSelectedTahun] = useState("");
  const [selectedDivision, setSelectedDivision] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [totalCount, setTotalCount] = useState(0);

  // Modal
  const [selectedProject, setSelectedProject] = useState<ProjectDataWithDivision | null>(null);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Fetch Public Projects
  const fetchProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (selectedTahun && selectedTahun !== "all") params.set("tahun", selectedTahun);
      if (selectedDivision && selectedDivision !== "all") params.set("division_id", selectedDivision);
      params.set("page", currentPage.toString());
      params.set("limit", pageSize.toString());

      const res = await fetch(`/api/public/projects?${params.toString()}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Gagal memuat arsip publik.");
      }

      const json = await res.json();
      setProjects(json.projects || []);
      setTotalCount(json.pagination?.total || 0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat data.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, selectedTahun, selectedDivision, currentPage, pageSize]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const formatCurrency = (val: number | string) => {
    const num = Number(val) || 0;
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(num);
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  // Dokumen pill
  const renderDocPill = (file: string | null | undefined, docType: string) => {
    if (!file) {
      return (
        <span className="inline-block rounded-md bg-[#f1f4f7] px-2 py-0.5 text-[10px] text-[#8595a4] border border-[#dee3e9] italic">
          Belum ada
        </span>
      );
    }

    return (
      <a
        href={`/docs/${encodeURIComponent(file)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded-md bg-[#eff6ff] px-2 py-0.5 text-[10px] font-bold text-[#0064e0] border border-[#bfdbfe] hover:bg-[#dbeafe] transition-colors"
        title={`Unduh / Pratinjau ${docType}`}
      >
        <FileText className="h-3 w-3" />
        <span>Buka Berkas</span>
      </a>
    );
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1c1e21] flex flex-col justify-between">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#dee3e9] bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3.5 shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0064e0] text-white font-bold shadow-xs transition-transform group-hover:scale-105">
              PU
            </div>
            <div>
              <h1 className="text-sm font-bold text-[#0a1317] leading-tight">
                Pemerintah Kota Yogyakarta
              </h1>
              <p className="text-[11px] text-[#5d6c7b]">
                Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="flex items-center gap-1.5 rounded-full border border-[#dee3e9] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#444950] hover:bg-[#f1f4f7] transition-colors"
            >
              <Home className="h-3.5 w-3.5 text-[#5d6c7b]" />
              <span className="hidden sm:inline">Beranda</span>
            </Link>
            <Link
              href="/login"
              className="flex items-center gap-1.5 rounded-full bg-[#0064e0] px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#0051b3] transition-colors"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Portal Masuk</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {/* Hero Banner Header */}
        <div className="rounded-3xl border border-[#dee3e9] bg-gradient-to-r from-white via-white to-[#f0f7ff] p-6 sm:p-8 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#eff6ff] border border-[#bfdbfe] px-3 py-1 text-xs font-bold text-[#0064e0] mb-3">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Keterbukaan Informasi Publik (UU No. 14 Tahun 2008)</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0a1317]">
                Arsip Digital Paket Strategis
              </h2>
              <p className="mt-1.5 max-w-2xl text-xs sm:text-sm text-[#5d6c7b] leading-relaxed">
                Tabel kearsipan digital 16 kolom paket pekerjaan strategis DPUPKP Kota Yogyakarta.
                Menyajikan informasi metadata kontrak, pagu anggaran, lokasi, hingga dokumen teknis pekerjaan secara transparan.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-2xl border border-[#dee3e9] bg-white px-4 py-3 shadow-xs text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5d6c7b]">
                  Total Arsip Publik
                </p>
                <p className="text-2xl font-extrabold text-[#0064e0]">{totalCount}</p>
                <p className="text-[10px] text-[#8595a4]">Paket Proyek</p>
              </div>
            </div>
          </div>

          {/* Search & Filter Controls */}
          <div className="mt-6 pt-5 border-t border-[#dee3e9] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            {/* Search Input */}
            <div className="relative lg:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8595a4]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama proyek, kode arsip, lokasi, atau kegiatan..."
                className="w-full rounded-full border border-[#dee3e9] bg-[#f1f4f7] pl-10 pr-4 py-2.5 text-xs text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8595a4] hover:text-[#0a1317]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Filter Tahun */}
            <div className="lg:col-span-3">
              <select
                value={selectedTahun}
                onChange={(e) => {
                  setSelectedTahun(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-full border border-[#dee3e9] bg-[#f1f4f7] px-4 py-2.5 text-xs font-medium text-[#1c1e21] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
              >
                <option value="">Semua Tahun Anggaran</option>
                <option value="2026">Tahun 2026</option>
                <option value="2025">Tahun 2025</option>
                <option value="2024">Tahun 2024</option>
                <option value="2023">Tahun 2023</option>
                <option value="2022">Tahun 2022</option>
              </select>
            </div>

            {/* Filter Bidang / UPT */}
            <div className="lg:col-span-4">
              <select
                value={selectedDivision}
                onChange={(e) => {
                  setSelectedDivision(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-full border border-[#dee3e9] bg-[#f1f4f7] px-4 py-2.5 text-xs font-medium text-[#1c1e21] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
              >
                <option value="">Semua Bidang / UPT</option>
                {DPUPKP_DIVISIONS.map((div) => (
                  <option key={div.id} value={div.id.toString()}>
                    [{div.code}] {div.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 16-Column Public Archive Table */}
        <div className="rounded-3xl border border-[#dee3e9] bg-white shadow-xs overflow-hidden">
          <div className="table-container min-h-[400px] overflow-x-auto">
            {loading ? (
              <div className="flex h-72 flex-col items-center justify-center gap-3">
                <Loader2 className="h-7 w-7 animate-spin text-[#0064e0]" />
                <p className="text-xs font-semibold text-[#5d6c7b]">Memuat arsip digital 16 kolom...</p>
              </div>
            ) : error ? (
              <div className="flex h-72 flex-col items-center justify-center gap-2 p-6 text-center">
                <p className="text-sm font-bold text-[#e41e3f]">Gagal Mengambil Data</p>
                <p className="text-xs text-[#5d6c7b] max-w-md">{error}</p>
                <button
                  type="button"
                  onClick={fetchProjects}
                  className="mt-2 rounded-full bg-[#0064e0] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#0051b3]"
                >
                  Coba Lagi
                </button>
              </div>
            ) : projects.length === 0 ? (
              <div className="flex h-72 flex-col items-center justify-center gap-3 p-6 text-center">
                <FolderArchive className="h-10 w-10 text-[#ced0d4]" />
                <div>
                  <p className="text-sm font-bold text-[#0a1317]">Tidak ada arsip proyek ditemukan</p>
                  <p className="text-xs text-[#8595a4] mt-0.5">
                    Coba sesuaikan kata kunci pencarian atau atur ulang filter tahun dan bidang.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setSelectedTahun("");
                    setSelectedDivision("");
                    setCurrentPage(1);
                  }}
                  className="rounded-full border border-[#dee3e9] bg-white px-4 py-1.5 text-xs font-bold text-[#444950] hover:bg-[#f1f4f7]"
                >
                  Atur Ulang Filter
                </button>
              </div>
            ) : (
              <table className="w-full min-w-[1700px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#dee3e9] bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#5d6c7b]">
                    <th scope="col" className="w-12 px-3 py-3.5 text-center whitespace-nowrap">
                      No
                    </th>
                    <th scope="col" className="px-3 py-3.5 whitespace-nowrap font-mono">
                      Kode Arsip
                    </th>
                    <th scope="col" className="w-16 px-3 py-3.5 text-center whitespace-nowrap">
                      Tahun
                    </th>
                    <th scope="col" className="min-w-[170px] px-3.5 py-3.5">
                      Bidang / UPT
                    </th>
                    <th scope="col" className="min-w-[200px] px-3.5 py-3.5">
                      Program
                    </th>
                    <th scope="col" className="min-w-[200px] px-3.5 py-3.5">
                      Kegiatan
                    </th>
                    <th scope="col" className="min-w-[200px] px-3.5 py-3.5">
                      Sub Kegiatan
                    </th>
                    <th scope="col" className="min-w-[150px] px-3.5 py-3.5">
                      Lokasi
                    </th>
                    <th scope="col" className="min-w-[140px] px-3.5 py-3.5 text-right whitespace-nowrap">
                      Nilai Proyek
                    </th>
                    <th scope="col" className="min-w-[240px] px-3.5 py-3.5">
                      Nama Proyek
                    </th>
                    <th scope="col" className="min-w-[220px] px-3.5 py-3.5">
                      Deskripsi Singkat
                    </th>
                    <th scope="col" className="w-24 px-3 py-3.5 text-center whitespace-nowrap">
                      SPK
                    </th>
                    <th scope="col" className="w-24 px-3 py-3.5 text-center whitespace-nowrap">
                      SPMK
                    </th>
                    <th scope="col" className="w-24 px-3 py-3.5 text-center whitespace-nowrap">
                      BA / BAST
                    </th>
                    <th scope="col" className="w-24 px-3 py-3.5 text-center whitespace-nowrap">
                      Spektek
                    </th>
                    <th scope="col" className="w-24 px-3 py-3.5 text-center whitespace-nowrap">
                      RAB
                    </th>
                    <th scope="col" className="w-28 px-3 py-3.5 text-center whitespace-nowrap">
                      Asb Drawing
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dee3e9]">
                  {projects.map((p, idx) => {
                    const rowNo = (currentPage - 1) * pageSize + idx + 1;
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedProject(p)}
                        className="hover:bg-[#f0f7ff] transition-colors cursor-pointer group"
                      >
                        {/* No */}
                        <td className="px-3 py-3 text-center text-[#5d6c7b] font-mono whitespace-nowrap">
                          {rowNo}
                        </td>

                        {/* Kode Arsip */}
                        <td className="px-3 py-3 font-mono font-bold text-[#0064e0] whitespace-nowrap">
                          {p.kode_arsip}
                        </td>

                        {/* Tahun */}
                        <td className="px-3 py-3 text-center font-semibold text-[#0a1317] whitespace-nowrap">
                          {p.tahun}
                        </td>

                        {/* Bidang / UPT */}
                        <td className="px-3.5 py-3">
                          <span className="rounded-full bg-[#f1f4f7] border border-[#dee3e9] px-2 py-0.5 text-[10px] font-bold text-[#444950] whitespace-nowrap">
                            {p.division_name}
                          </span>
                        </td>

                        {/* Program */}
                        <td className="px-3.5 py-3 text-xs text-[#444950] leading-snug">
                          {p.program}
                        </td>

                        {/* Kegiatan */}
                        <td className="px-3.5 py-3 text-xs text-[#444950] leading-snug">
                          {p.kegiatan}
                        </td>

                        {/* Sub Kegiatan */}
                        <td className="px-3.5 py-3 text-xs text-[#444950] leading-snug">
                          {p.sub_kegiatan}
                        </td>

                        {/* Lokasi */}
                        <td className="px-3.5 py-3 text-xs font-medium text-[#0a1317]">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-[#e41e3f] shrink-0" />
                            {p.lokasi}
                          </span>
                        </td>

                        {/* Nilai Proyek */}
                        <td className="px-3.5 py-3 text-right font-mono font-bold text-[#0a1317] whitespace-nowrap">
                          {formatCurrency(p.nilai_proyek)}
                        </td>

                        {/* Nama Proyek */}
                        <td className="px-3.5 py-3 text-xs font-bold text-[#0a1317] leading-snug group-hover:text-[#0064e0] transition-colors">
                          {p.nama_proyek}
                        </td>

                        {/* Deskripsi Singkat */}
                        <td className="px-3.5 py-3 text-xs text-[#5d6c7b] line-clamp-2 max-w-[220px]">
                          {p.deskripsi_singkat || "-"}
                        </td>

                        {/* 6 Dokumen Fisik */}
                        <td className="px-3 py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {renderDocPill(p.file_spk, "SPK")}
                        </td>
                        <td className="px-3 py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {renderDocPill(p.file_spmk, "SPMK")}
                        </td>
                        <td className="px-3 py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {renderDocPill(p.file_ba, "BAST")}
                        </td>
                        <td className="px-3 py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {renderDocPill(p.file_spektek, "Spektek")}
                        </td>
                        <td className="px-3 py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {renderDocPill(p.file_rab, "RAB")}
                        </td>
                        <td className="px-3 py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {renderDocPill(p.file_asb_drawing, "As-Built Drawing")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination Bar */}
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#dee3e9] px-6 py-3.5 sm:flex-row bg-[#f8fafc]">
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
              <span>arsip</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs text-[#5d6c7b]">
                <span className="hidden sm:inline">Per halaman:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="rounded-full border border-[#dee3e9] bg-white px-3 py-1 text-xs font-semibold text-[#1c1e21] focus:outline-none"
                >
                  <option value={10}>10</option>
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage <= 1 || loading}
                  className="rounded-full border border-[#dee3e9] bg-white p-1.5 text-[#444950] hover:bg-[#f1f4f7] disabled:cursor-not-allowed disabled:opacity-30"
                  aria-label="Halaman Sebelumnya"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="flex items-center px-2 text-xs font-bold text-[#0a1317]">
                  Hal {currentPage} / {totalPages}
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                  disabled={currentPage >= totalPages || loading}
                  className="rounded-full border border-[#dee3e9] bg-white p-1.5 text-[#444950] hover:bg-[#f1f4f7] disabled:cursor-not-allowed disabled:opacity-30"
                  aria-label="Halaman Selanjutnya"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* DETAIL MODAL (Pratinjau Lengkap Arsip) */}
      {selectedProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a1317]/60 p-4 backdrop-blur-xs animate-fade-in"
          onClick={() => setSelectedProject(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 sm:p-8 shadow-2xl border border-[#dee3e9]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-[#dee3e9] pb-4">
              <div>
                <span className="rounded-full bg-[#eff6ff] border border-[#bfdbfe] px-2.5 py-0.5 text-[11px] font-bold text-[#0064e0] font-mono">
                  {selectedProject.kode_arsip}
                </span>
                <h3 className="text-lg font-bold text-[#0a1317] mt-1.5">
                  {selectedProject.nama_proyek}
                </h3>
                <p className="text-xs text-[#5d6c7b]">
                  {selectedProject.division_name} • Tahun Anggaran {selectedProject.tahun}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProject(null)}
                className="rounded-full p-1.5 text-[#8595a4] hover:bg-[#f1f4f7] hover:text-[#0a1317]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="mt-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-[#f8fafc] p-4 rounded-2xl border border-[#dee3e9]">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#8595a4]">Program:</span>
                  <p className="font-semibold text-[#0a1317] mt-0.5">{selectedProject.program}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#8595a4]">Kegiatan:</span>
                  <p className="font-semibold text-[#0a1317] mt-0.5">{selectedProject.kegiatan}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#8595a4]">Sub Kegiatan:</span>
                  <p className="font-semibold text-[#0a1317] mt-0.5">{selectedProject.sub_kegiatan}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#8595a4]">Lokasi Pekerjaan:</span>
                  <p className="font-semibold text-[#0a1317] mt-0.5">{selectedProject.lokasi}</p>
                </div>
                <div className="sm:col-span-2 pt-2 border-t border-[#dee3e9]">
                  <span className="text-[10px] uppercase font-bold text-[#8595a4]">Nilai Kontrak / Pagu:</span>
                  <p className="text-base font-extrabold text-[#0064e0] font-mono mt-0.5">
                    {formatCurrency(selectedProject.nilai_proyek)}
                  </p>
                </div>
              </div>

              {selectedProject.deskripsi_singkat && (
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#8595a4]">Deskripsi Proyek:</span>
                  <p className="mt-1 leading-relaxed text-[#444950] bg-white p-3 rounded-xl border border-[#dee3e9]">
                    {selectedProject.deskripsi_singkat}
                  </p>
                </div>
              )}

              {/* 6 Berkas Dokumen */}
              <div>
                <span className="text-[10px] uppercase font-bold text-[#8595a4] block mb-2">
                  Dokumen Kearsipan Fisik (6 Berkas Wajib):
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl border border-[#dee3e9] bg-[#f8fafc] text-center">
                    <p className="text-[11px] font-bold text-[#0a1317]">1. SPK</p>
                    <div className="mt-1.5">{renderDocPill(selectedProject.file_spk, "SPK")}</div>
                  </div>
                  <div className="p-3 rounded-xl border border-[#dee3e9] bg-[#f8fafc] text-center">
                    <p className="text-[11px] font-bold text-[#0a1317]">2. SPMK</p>
                    <div className="mt-1.5">{renderDocPill(selectedProject.file_spmk, "SPMK")}</div>
                  </div>
                  <div className="p-3 rounded-xl border border-[#dee3e9] bg-[#f8fafc] text-center">
                    <p className="text-[11px] font-bold text-[#0a1317]">3. BA / BAST</p>
                    <div className="mt-1.5">{renderDocPill(selectedProject.file_ba, "BA")}</div>
                  </div>
                  <div className="p-3 rounded-xl border border-[#dee3e9] bg-[#f8fafc] text-center">
                    <p className="text-[11px] font-bold text-[#0a1317]">4. Spektek</p>
                    <div className="mt-1.5">{renderDocPill(selectedProject.file_spektek, "Spektek")}</div>
                  </div>
                  <div className="p-3 rounded-xl border border-[#dee3e9] bg-[#f8fafc] text-center">
                    <p className="text-[11px] font-bold text-[#0a1317]">5. RAB</p>
                    <div className="mt-1.5">{renderDocPill(selectedProject.file_rab, "RAB")}</div>
                  </div>
                  <div className="p-3 rounded-xl border border-[#dee3e9] bg-[#f8fafc] text-center">
                    <p className="text-[11px] font-bold text-[#0a1317]">6. As-Built Drawing</p>
                    <div className="mt-1.5">{renderDocPill(selectedProject.file_asb_drawing, "As-Built Drawing")}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="mt-6 pt-4 border-t border-[#dee3e9] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedProject(null)}
                className="rounded-full bg-[#0a1317] px-5 py-2 text-xs font-bold text-white hover:bg-[#2c3036] transition-colors"
              >
                Tutup Pratinjau
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-[#dee3e9] bg-white py-6 text-center text-xs text-[#5d6c7b]">
        <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© 2026 Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman (DPUPKP) Kota Yogyakarta</p>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <Link href="/" className="hover:text-[#0064e0]">Beranda</Link>
            <Link href="/arsip" className="hover:text-[#0064e0]">Arsip Publik</Link>
            <Link href="/login" className="hover:text-[#0064e0]">Login Pegawai</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  FileText,
  FolderArchive,
  LogIn,
  Home,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  MapPin,
  X,
  FileSpreadsheet,
  Lock,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
  UserCheck,
  Building2,
  FileCheck2,
  Download,
} from "lucide-react";
import type { PublicProjectItem } from "@/app/api/public/projects/route";
import ModalDialog from "@/components/ModalDialog";
import { TAHUN_ANGGARAN_OPTIONS } from "@/lib/utils";

import { GUEST_REGIONS, GUEST_PURPOSES } from "@/lib/guest-options";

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

function updateCatalogUrl(changes: Record<string, string>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href !== window.location.href) window.history.pushState(null, "", url);
}

export default function PublicArchivePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams?.toString() ?? "";
  const appliedSearch = searchParams?.get("search") ?? "";
  const [searchDraft, setSearchDraft] = useState({ query, value: appliedSearch });
  // Reset an uncommitted draft when the user navigates to a different URL.
  if (searchDraft.query !== query) setSearchDraft({ query, value: appliedSearch });
  const search = searchDraft.query === query ? searchDraft.value : appliedSearch;
  const yearParam = searchParams?.get("tahun") ?? "";
  const divisionParam = searchParams?.get("division_id") ?? "";
  const selectedTahun = TAHUN_ANGGARAN_OPTIONS.includes(yearParam) ? yearParam : "";
  const selectedDivision = DPUPKP_DIVISIONS.some(({ id }) => String(id) === divisionParam) ? divisionParam : "";
  const requestedPage = Number(searchParams?.get("page"));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const requestedLimit = Number(searchParams?.get("limit"));
  const pageSize = [10, 15, 25, 50].includes(requestedLimit) ? requestedLimit : 15;
  const searchInput = useRef<HTMLInputElement>(null);
  const [projects, setProjects] = useState<PublicProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  // Guest Book State
  const [guestSession, setGuestSession] = useState<{ nama: string } | null>(null);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [guestSubmitting, setGuestSubmitting] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [guestForm, setGuestForm] = useState({
    nama: "",
    domisili: "Tidak dicatat",
    keperluan: "Melihat katalog",
  });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // PPID Modal
  const [ppidProject, setPpidProject] = useState<PublicProjectItem | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const filters = new URLSearchParams();
  if (appliedSearch.trim()) filters.set("search", appliedSearch.trim());
  if (selectedTahun) filters.set("tahun", selectedTahun);
  if (selectedDivision) filters.set("division_id", selectedDivision);
  const listParams = new URLSearchParams(filters);
  listParams.set("page", String(page));
  listParams.set("limit", String(pageSize));
  const listUrl = `/api/public/projects?${listParams}`;

  const handleExport = (format: "csv" | "xlsx") => {
    setIsExporting(true);
    const params = new URLSearchParams(filters);
    params.set("format", format);

    const exportUrl = `/api/public/projects?${params.toString()}`;
    const link = document.createElement("a");
    link.href = exportUrl;
    link.setAttribute(
      "download",
      `katalog_arsip_publik_dpupkp_${new Date().toISOString().slice(0, 10)}.${format === "xlsx" ? "xlsx" : "csv"}`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => setIsExporting(false), 1500);
  };

  const handleExportCSV = () => handleExport("csv");
  const handleExportXLSX = () => handleExport("xlsx");
  const [copiedInfo, setCopiedInfo] = useState(false);

  // Tutup dropdown ekspor bila klik di luar
  useEffect(() => {
    if (!exportMenuOpen) return;
    const handler = () => setExportMenuOpen(false);
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [exportMenuOpen]);

  // Remove legacy PII copies; only the server validates the opaque HttpOnly flag.
  useEffect(() => {
    const controller = new AbortController();
    try { localStorage.removeItem("dpupkp_guest_info"); } catch { /* Storage may be disabled. */ }
    fetch("/api/public/guest-session", { cache: "no-store", signal: controller.signal })
      .then((res) => res.json()).then((data) => {
        setGuestSession(data.active ? { nama: "Pengunjung" } : null);
        setShowGuestModal(!data.active);
      }).catch(() => { if (!controller.signal.aborted) setShowGuestModal(true); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (search === appliedSearch) return;
    const timer = setTimeout(() => {
      if (new URLSearchParams(window.location.search).toString() === query) {
        updateCatalogUrl({ search, page: "" });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [search, appliedSearch, query]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function fetchProjects() {
      if (signal.aborted) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(listUrl, { signal });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Gagal memuat arsip publik.");
        }
        const json = await res.json();
        if (signal.aborted) return;
        setProjects(json.projects || []);
        setTotalCount(json.pagination?.total || 0);
        setCurrentPage(json.pagination?.page ?? page);
      } catch (err: unknown) {
        if (!signal.aborted) {
          setError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat data.");
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    queueMicrotask(fetchProjects);
    return () => controller.abort();
  }, [listUrl, page, reloadCount]);

  // Submit Guest Book
  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuestError(null);

    try {
      setGuestSubmitting(true);
      const res = await fetch("/api/public/guest-book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(guestForm),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan data buku tamu.");
      }

      setGuestSession({ nama: "Pengunjung" });
      setGuestForm({ nama: "", domisili: "Tidak dicatat", keperluan: "Melihat katalog" });
      setShowGuestModal(false);
      requestAnimationFrame(() => searchInput.current?.focus({ preventScroll: true }));
    } catch (err: unknown) {
      setGuestError(err instanceof Error ? err.message : "Terjadi kesalahan server.");
    } finally {
      setGuestSubmitting(false);
    }
  };

  const resetGuestSession = async () => {
    const response = await fetch("/api/public/guest-session", { method: "DELETE" });
    if (response.ok) { setGuestSession(null); setShowGuestModal(true); }
  };

  const copyProjectInfo = (proj: PublicProjectItem) => {
    const text = `Permohonan Informasi PPID:
Kode Arsip: ${proj.kode_arsip}
Nama Proyek: ${proj.nama_proyek}
Bidang/UPT: ${proj.division_name}
Tahun Anggaran: ${proj.tahun}
Lokasi: ${proj.lokasi}
Nilai Proyek: ${formatCurrency(proj.nilai_proyek)}`;

    navigator.clipboard.writeText(text);
    setCopiedInfo(true);
    setTimeout(() => setCopiedInfo(false), 3000);
  };

  const formatCurrency = (val: number | string) => {
    const num = Number(val) || 0;
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(num);
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  // Render Pill PPID untuk Berkas Fisik
  const renderDocPill = (hasDoc: boolean, label: string, project: PublicProjectItem) => {
    if (!hasDoc) {
      return (
        <span className="inline-flex items-center text-[10px] text-[#8595a4] bg-[#f1f4f7] px-2 py-0.5 rounded-md font-mono">
          -
        </span>
      );
    }

    return (
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setPpidProject(project)}
        className="group inline-flex items-center gap-1 text-[11px] font-bold text-[#0064e0] bg-[#eff6ff] hover:bg-[#0064e0] hover:text-white border border-[#bfdbfe] px-2 py-0.5 rounded-md transition-all shadow-2xs"
        title={`Akses berkas ${label} via Permohonan PPID`}
      >
        <Lock className="h-2.5 w-2.5 text-[#0064e0] group-hover:text-white" />
        <span>{label}</span>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1c1e21] flex flex-col font-sans selection:bg-[#0064e0] selection:text-white">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#dee3e9] bg-white/95 backdrop-blur-md shadow-2xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-full p-1.5 text-[#5d6c7b] hover:bg-[#f1f4f7] hover:text-[#0a1317] transition-colors"
              title="Kembali ke Beranda"
            >
              <Home className="h-5 w-5" />
            </Link>
            <div className="h-5 w-[1px] bg-[#dee3e9]" />
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0064e0] to-[#004bb5] text-white shadow-xs">
                <FolderArchive className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-sm font-bold tracking-tight text-[#0a1317] sm:text-base leading-none">
                  Katalog Arsip Publik Digital
                </h1>
                <p className="text-[11px] text-[#5d6c7b] mt-0.5">
                  DPUPKP Kota Yogyakarta
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {guestSession ? (
              <div className="hidden md:flex items-center gap-2 bg-[#f1f4f7] px-3 py-1.5 rounded-full border border-[#dee3e9] text-xs">
                <UserCheck className="h-3.5 w-3.5 text-[#0064e0]" />
                <span className="text-[#5d6c7b]">Pengunjung:</span>
                <span className="font-bold text-[#0a1317]">{guestSession.nama}</span>
                <button
                  type="button"
                  onClick={resetGuestSession}
                  className="text-[11px] font-semibold text-[#0064e0] hover:underline ml-1"
                >
                  (Ganti)
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowGuestModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#f1f4f7] px-3 py-1.5 text-xs font-bold text-[#0a1317] hover:bg-[#e4e9f0]"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#0064e0]" />
                <span>Buku Tamu</span>
              </button>
            )}

            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0a1317] px-4 py-2 text-xs font-bold text-white transition-all hover:bg-[#20252b] shadow-xs"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Login Pegawai</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Guest Status Banner */}
      {guestSession && (
        <div className="bg-gradient-to-r from-[#eff6ff] to-[#f0fdf4] border-b border-[#bfdbfe] py-2 px-4 text-xs">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#1e40af]">
              <ShieldCheck className="h-4 w-4 text-[#16a34a] shrink-0" />
              <span>
                Selamat datang, <strong className="text-[#0a1317]">{guestSession.nama}</strong>. Anda sedang mengakses katalog proyek terbuka. Salinan dokumen fisik teknis dapat diajukan resmi melalui layanan PPID.
              </span>
            </div>
            <button
              type="button"
              onClick={resetGuestSession}
              className="text-[11px] font-bold text-[#0064e0] hover:underline shrink-0 ml-3"
            >
              Ubah Identitas Tamu
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl flex-1 px-4 py-6 sm:px-6 w-full">
        {/* Intro Card */}
        <div className="mb-6 rounded-3xl bg-white p-6 shadow-xs border border-[#dee3e9]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#eff6ff] px-3 py-1 text-[11px] font-bold text-[#0064e0] border border-[#bfdbfe] mb-2">
                <FileCheck2 className="h-3 w-3" />
                <span>Katalog Resmi DPUPKP</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#0a1317]">
                Daftar Proyek Infrastruktur Kota Yogyakarta
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#5d6c7b] max-w-2xl leading-relaxed">
                Pencarian dan penelusuran data arsip proyek pembangunan secara transparan. Permohonan salinan dokumen teknis/kontrak dilayani resmi via portal PPID.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExportMenuOpen((prev) => !prev);
                  }}
                  disabled={isExporting}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#0064e0] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0457cb] transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
                  title="Unduh data arsip publik ke format pilihan"
                >
                  {isExporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span>Unduh Data (Publik)</span>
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
                      Unduh CSV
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
                      Unduh Excel (.xlsx)
                    </button>
                  </div>
                )}
              </div>
              <a
                href="https://ppid.jogjakota.go.id/fo/information_service?page=Permohonan-Informasi"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-2xl bg-[#eff6ff] border border-[#bfdbfe] px-4 py-2.5 text-xs font-bold text-[#0064e0] hover:bg-[#dbeafe] transition-all shadow-2xs"
              >
                <Building2 className="h-4 w-4 text-[#0064e0]" />
                <span>Permohonan Salinan via PPID</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-12">
            {/* Search */}
            <div className="relative sm:col-span-6 md:col-span-5">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8595a4]" />
              <input
                ref={searchInput}
                type="text"
                aria-label="Cari arsip publik"
                value={search}
                onChange={(e) => setSearchDraft({ query, value: e.target.value })}
                placeholder="Cari kode arsip, nama proyek, lokasi, kegiatan..."
                className="w-full rounded-2xl border border-[#dee3e9] bg-[#f8fafc] pl-10 pr-9 py-2.5 text-xs text-[#1c1e21] placeholder:text-steel transition-all focus:border-[#0064e0] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#0064e0]/10"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Hapus kata kunci"
                  onClick={() => {
                    setSearchDraft({ query, value: "" });
                    updateCatalogUrl({ search: "", page: "" });
                    searchInput.current?.focus();
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8595a4] hover:text-[#0a1317]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Filter Tahun */}
            <div className="sm:col-span-3 md:col-span-3">
              <select
                aria-label="Filter tahun anggaran"
                value={selectedTahun}
                onChange={(e) => updateCatalogUrl({ tahun: e.target.value, search, page: "" })}
                className="w-full rounded-2xl border border-[#dee3e9] bg-[#f8fafc] px-3.5 py-2.5 text-xs font-semibold text-[#1c1e21] transition-all focus:border-[#0064e0] focus:bg-white focus:outline-none"
              >
                <option value="">Semua Tahun Anggaran</option>
                {TAHUN_ANGGARAN_OPTIONS.map((yr) => (
                  <option key={yr} value={yr}>
                    Tahun {yr}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter Bidang / UPT */}
            <div className="sm:col-span-3 md:col-span-4">
              <select
                aria-label="Filter bidang atau UPT"
                value={selectedDivision}
                onChange={(e) => updateCatalogUrl({ division_id: e.target.value, search, page: "" })}
                className="w-full rounded-2xl border border-[#dee3e9] bg-[#f8fafc] px-3.5 py-2.5 text-xs font-semibold text-[#1c1e21] transition-all focus:border-[#0064e0] focus:bg-white focus:outline-none truncate"
              >
                <option value="">Semua Bidang / UPT / Unit</option>
                {DPUPKP_DIVISIONS.map((d) => (
                  <option key={d.id} value={d.id}>
                    [{d.code}] {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {!loading && !error && projects.length > 0 && (
          <p id="catalog-scroll-hint" className="mb-2 text-xs text-steel">
            Geser tabel ke samping untuk melihat kolom lainnya.
          </p>
        )}
        <div className="overflow-hidden rounded-3xl bg-white shadow-xs border border-[#dee3e9]">
          <div
            className="table-container overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cobalt"
            role="region"
            aria-label="Hasil katalog arsip"
            aria-describedby={!loading && !error && projects.length > 0 ? "catalog-scroll-hint" : undefined}
            aria-busy={loading}
            tabIndex={!loading && !error && projects.length > 0 ? 0 : undefined}
          >
            {loading ? (
              <div className="flex h-64 flex-col items-center justify-center gap-3 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-[#0064e0]" />
                <p className="text-xs font-semibold text-[#5d6c7b]">
                  Memuat katalog arsip digital...
                </p>
              </div>
            ) : error ? (
              <div className="flex h-64 flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="rounded-full bg-[#fef2f2] p-3 text-[#e41e3f]">
                  <X className="h-6 w-6" />
                </div>
                <p className="text-xs font-semibold text-[#e41e3f]">{error}</p>
                <button
                  type="button"
                  onClick={() => setReloadCount((count) => count + 1)}
                  className="rounded-full bg-[#0a1317] px-4 py-2 text-xs font-bold text-white hover:bg-[#2c3036]"
                >
                  Coba Muat Ulang
                </button>
              </div>
            ) : projects.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="rounded-full bg-[#f1f4f7] p-3.5 text-[#8595a4]">
                  <FileText className="h-8 w-8" />
                </div>
                <h3 className="text-sm font-bold text-[#0a1317]">
                  Tidak ada arsip ditemukan
                </h3>
                <p className="text-xs text-[#5d6c7b] max-w-sm">
                  Coba ubah kata kunci pencarian, pilihan tahun, atau filter bidang.
                </p>
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <caption className="sr-only">Daftar proyek dalam katalog arsip publik</caption>
                <thead>
                  <tr className="border-b border-[#dee3e9] bg-[#f8fafc] text-[11px] font-extrabold uppercase tracking-wider text-[#5d6c7b]">
                    <th className="px-3.5 py-3.5 min-w-[170px] sm:min-w-[200px]">Nama Proyek</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap">Kode Arsip</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap">Tahun</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap">Bidang / UPT</th>
                    <th className="px-3.5 py-3.5 min-w-[150px]">Program</th>
                    <th className="px-3.5 py-3.5 min-w-[150px]">Kegiatan</th>
                    <th className="px-3.5 py-3.5 min-w-[150px]">Sub Kegiatan</th>
                    <th className="px-3.5 py-3.5 min-w-[130px]">Lokasi</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap text-right">Nilai Proyek</th>
                    <th className="px-3.5 py-3.5 min-w-[180px]">Deskripsi</th>
                    {/* 6 Kolom Dokumen Fisik */}
                    <th className="px-3 py-3.5 text-center whitespace-nowrap bg-[#f1f4f7]">SPK</th>
                    <th className="px-3 py-3.5 text-center whitespace-nowrap bg-[#f1f4f7]">SPMK</th>
                    <th className="px-3 py-3.5 text-center whitespace-nowrap bg-[#f1f4f7]">BA</th>
                    <th className="px-3 py-3.5 text-center whitespace-nowrap bg-[#f1f4f7]">Spektek</th>
                    <th className="px-3 py-3.5 text-center whitespace-nowrap bg-[#f1f4f7]">RAB</th>
                    <th className="px-3 py-3.5 text-center whitespace-nowrap bg-[#f1f4f7]">Asb Drawing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dee3e9]">
                  {projects.map((p) => (
                    <tr
                      key={p.id}
                      className="hover:bg-[#eff6ff]/40 transition-colors"
                    >
                      <th scope="row" className="px-3.5 py-3 text-xs font-bold text-[#0a1317] leading-snug">
                        <button
                          type="button"
                          aria-haspopup="dialog"
                          onClick={() => setPpidProject(p)}
                          className="text-left underline decoration-[#8595a4] underline-offset-2 hover:text-cobalt"
                        >
                          {p.nama_proyek}
                        </button>
                      </th>
                      {/* Kode Arsip */}
                      <td className="px-3.5 py-3 font-mono font-bold text-[#0064e0] whitespace-nowrap">
                        {p.kode_arsip}
                      </td>

                      {/* Tahun */}
                      <td className="px-3.5 py-3 font-semibold text-[#0a1317] whitespace-nowrap">
                        {p.tahun}
                      </td>

                      {/* Bidang */}
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <span className="inline-flex rounded-full bg-[#f1f4f7] px-2.5 py-0.5 text-[10px] font-bold text-[#444950]">
                          {p.division_code || p.division_name}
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

                      {/* Deskripsi Singkat */}
                      <td className="px-3.5 py-3 text-xs text-[#5d6c7b] line-clamp-2 max-w-[220px]">
                        {p.deskripsi_singkat || "-"}
                      </td>

                      {/* 6 Dokumen Fisik */}
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {renderDocPill(p.has_spk, "SPK", p)}
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {renderDocPill(p.has_spmk, "SPMK", p)}
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {renderDocPill(p.has_ba, "BA", p)}
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {renderDocPill(p.has_spektek, "Spektek", p)}
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {renderDocPill(p.has_rab, "RAB", p)}
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {renderDocPill(p.has_asb_drawing, "As-Built", p)}
                      </td>
                    </tr>
                  ))}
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
                  aria-label="Jumlah arsip per halaman"
                  value={pageSize}
                  onChange={(e) => updateCatalogUrl({ limit: e.target.value, search, page: "" })}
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
                  onClick={() => updateCatalogUrl({ page: currentPage > 2 ? String(currentPage - 1) : "" })}
                  disabled={currentPage <= 1 || loading || search !== appliedSearch}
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
                  onClick={() => updateCatalogUrl({ page: String(currentPage + 1) })}
                  disabled={currentPage >= totalPages || loading || search !== appliedSearch}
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

      {/* MODAL 1: BUKU TAMU DIGITAL (Wajib diisi sebelum akses bebas katalog) */}
      {showGuestModal && (
        <ModalDialog
          labelledBy="guest-book-title"
          describedBy="guest-book-description"
          busy={guestSubmitting}
          onDismiss={() => router.replace("/")}
          className="max-w-lg rounded-3xl border border-[#dee3e9] bg-white p-6 sm:p-8 animate-fade-in"
        >
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0064e0] to-[#004bb5] text-white shadow-md mb-3.5">
              <FileSpreadsheet className="h-7 w-7" />
            </div>
            <h2 id="guest-book-title" tabIndex={-1} data-dialog-autofocus className="text-lg sm:text-xl font-black text-[#0a1317]">
              Buku Tamu Pengunjung Arsip
            </h2>
            <p id="guest-book-description" className="text-xs text-[#5d6c7b] mt-1 max-w-sm mx-auto">
              Buku tamu mencatat kunjungan katalog. Nama/alias bersifat opsional; buku tamu tidak menyimpan nomor telepon, alamat lengkap, atau IP. Hindari memasukkan data pribadi lain.
            </p>
          </div>

          {guestError && (
            <div role="alert" className="mt-4 rounded-xl bg-[#fef2f2] border border-[#fecaca] p-3 text-xs text-[#b91c1c]">
              {guestError}
            </div>
          )}

          <form onSubmit={handleGuestSubmit} className="mt-5 space-y-3.5 text-xs">
            <div>
              <label htmlFor="guest-name" className="block font-bold text-[#0a1317] mb-1">
                Nama / alias <span className="text-steel font-normal">(opsional)</span>
              </label>
              <input id="guest-name" name="nama" type="text" maxLength={80} placeholder="Boleh dikosongkan"
                value={guestForm.nama} onChange={(e) => setGuestForm({ ...guestForm, nama: e.target.value })}
                className="w-full rounded-xl border border-[#dee3e9] bg-[#f8fafc] px-3.5 py-2.5" />
            </div>
            <div>
              <label htmlFor="guest-region" className="block font-bold mb-1">Wilayah domisili (opsional)</label>
              <select id="guest-region" name="domisili" value={guestForm.domisili} onChange={(e) => setGuestForm({ ...guestForm, domisili: e.target.value })}
                className="w-full rounded-xl border border-[#dee3e9] bg-[#f8fafc] px-3.5 py-2.5">
                {GUEST_REGIONS.map((region) => <option key={region}>{region}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="guest-purpose" className="block font-bold mb-1">Keperluan</label>
              <select id="guest-purpose" name="keperluan" value={guestForm.keperluan} onChange={(e) => setGuestForm({ ...guestForm, keperluan: e.target.value })}
                className="w-full rounded-xl border border-[#dee3e9] bg-[#f8fafc] px-3.5 py-2.5">
                {GUEST_PURPOSES.map((purpose) => <option key={purpose}>{purpose}</option>)}
              </select>
            </div>
            <p className="text-[11px] text-[#5d6c7b]">Data terbatas untuk pengelolaan kunjungan oleh administrator. Retensi mengikuti kebijakan dinas; permintaan informasi resmi tetap melalui PPID.</p>

            <div className="pt-2 flex items-center gap-2.5">
              <Link
                href="/"
                className="flex-1 rounded-xl border border-[#dee3e9] py-2.5 text-center font-bold text-[#444950] hover:bg-[#f1f4f7] transition-colors"
              >
                Kembali ke Beranda
              </Link>
              <button
                type="submit"
                disabled={guestSubmitting}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0064e0] py-2.5 font-bold text-white hover:bg-[#0052b8] transition-colors disabled:opacity-50"
              >
                {guestSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Buka Katalog Arsip</span>
                )}
              </button>
            </div>
          </form>
        </ModalDialog>
      )}

      {/* MODAL 2: PERMOHONAN INFORMASI PPID KOTA YOGYAKARTA */}
      {ppidProject && (
        <ModalDialog
          labelledBy="ppid-title"
          onDismiss={() => setPpidProject(null)}
          dismissOnBackdrop
          className="max-w-xl overflow-y-auto rounded-3xl border border-[#dee3e9] bg-white p-6 sm:p-7 animate-fade-in"
        >
          {/* Header PPID */}
          <div className="flex items-start justify-between border-b border-[#dee3e9] pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eff6ff] text-[#0064e0] border border-[#bfdbfe]">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <span className="rounded-full bg-[#fef2f2] border border-[#fecaca] px-2 py-0.5 text-[10px] font-bold text-[#b91c1c] uppercase tracking-wider">
                  Permohonan Dokumen Fisik
                </span>
                <h3 id="ppid-title" className="text-base font-bold text-[#0a1317] mt-1">
                  Layanan PPID Pemerintah Kota Yogyakarta
                </h3>
              </div>
            </div>
            <button
              type="button"
              aria-label="Tutup dialog PPID"
              data-dialog-autofocus
              onClick={() => setPpidProject(null)}
              className="rounded-full p-1.5 text-[#8595a4] hover:bg-[#f1f4f7] hover:text-[#0a1317]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Regulation Alert */}
          <div className="mt-4 rounded-2xl bg-[#f0fdf4] border border-[#bbf7d0] p-4 text-xs text-[#166534] leading-relaxed">
            <p className="font-bold flex items-center gap-1.5 text-[#15803d] mb-1">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              Regulasi UU Keterbukaan Informasi Publik (UU KIP No. 14/2008)
            </p>
            Dokumen kontrak dan teknis fisik proyek (seperti SPK, SPMK, Berita Acara, Spektek, RAB, dan Gambar As-Built) merupakan arsip yang memerlukan permohonan izin informasi resmi melalui portal PPID Kota Yogyakarta.
          </div>

          {/* Project Details Box */}
          <div className="mt-4 rounded-2xl bg-[#f8fafc] border border-[#dee3e9] p-4 text-xs space-y-2.5">
            <div className="flex items-center justify-between border-b border-[#dee3e9] pb-2">
              <span className="text-[11px] font-bold text-[#5d6c7b]">Kode Arsip:</span>
              <span className="font-mono font-bold text-[#0064e0] text-sm">
                {ppidProject.kode_arsip}
              </span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-[#5d6c7b] block mb-0.5">Nama Proyek:</span>
              <p className="font-bold text-[#0a1317] text-sm">{ppidProject.nama_proyek}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#8595a4]">Bidang / UPT:</span>
                <p className="font-semibold text-[#0a1317]">{ppidProject.division_name}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-[#8595a4]">Tahun Anggaran:</span>
                <p className="font-semibold text-[#0a1317]">{ppidProject.tahun}</p>
              </div>
              <div className="col-span-2">
                <span className="text-[10px] uppercase font-bold text-[#8595a4]">Lokasi:</span>
                <p className="font-semibold text-[#0a1317]">{ppidProject.lokasi}</p>
              </div>
            </div>

            {/* Status Kelengkapan Berkas */}
            <div className="pt-2 border-t border-[#dee3e9]">
              <span className="text-[10px] uppercase font-bold text-[#8595a4] block mb-1.5">
                Ketersediaan Dokumen di DPUPKP:
              </span>
              <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                <div className={`p-1.5 rounded-lg border font-bold ${ppidProject.has_spk ? "bg-[#f0fdf4] text-[#166534] border-[#bbf7d0]" : "bg-[#f1f4f7] text-[#8595a4] border-[#dee3e9]"}`}>
                  SPK: {ppidProject.has_spk ? "Tersedia" : "Belum Ada"}
                </div>
                <div className={`p-1.5 rounded-lg border font-bold ${ppidProject.has_spmk ? "bg-[#f0fdf4] text-[#166534] border-[#bbf7d0]" : "bg-[#f1f4f7] text-[#8595a4] border-[#dee3e9]"}`}>
                  SPMK: {ppidProject.has_spmk ? "Tersedia" : "Belum Ada"}
                </div>
                <div className={`p-1.5 rounded-lg border font-bold ${ppidProject.has_ba ? "bg-[#f0fdf4] text-[#166534] border-[#bbf7d0]" : "bg-[#f1f4f7] text-[#8595a4] border-[#dee3e9]"}`}>
                  BA: {ppidProject.has_ba ? "Tersedia" : "Belum Ada"}
                </div>
                <div className={`p-1.5 rounded-lg border font-bold ${ppidProject.has_spektek ? "bg-[#f0fdf4] text-[#166534] border-[#bbf7d0]" : "bg-[#f1f4f7] text-[#8595a4] border-[#dee3e9]"}`}>
                  Spektek: {ppidProject.has_spektek ? "Tersedia" : "Belum Ada"}
                </div>
                <div className={`p-1.5 rounded-lg border font-bold ${ppidProject.has_rab ? "bg-[#f0fdf4] text-[#166534] border-[#bbf7d0]" : "bg-[#f1f4f7] text-[#8595a4] border-[#dee3e9]"}`}>
                  RAB: {ppidProject.has_rab ? "Tersedia" : "Belum Ada"}
                </div>
                <div className={`p-1.5 rounded-lg border font-bold ${ppidProject.has_asb_drawing ? "bg-[#f0fdf4] text-[#166534] border-[#bbf7d0]" : "bg-[#f1f4f7] text-[#8595a4] border-[#dee3e9]"}`}>
                  As-Built: {ppidProject.has_asb_drawing ? "Tersedia" : "Belum Ada"}
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={() => copyProjectInfo(ppidProject)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#dee3e9] bg-[#f8fafc] px-4 py-2.5 text-xs font-bold text-[#0a1317] hover:bg-[#e4e9f0] transition-colors"
            >
              {copiedInfo ? (
                <>
                  <Check className="h-4 w-4 text-[#16a34a]" />
                  <span className="text-[#16a34a]">Rincian Berhasil Disalin ke Clipboard!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#5d6c7b]" />
                  <span>Salin Rincian Proyek (Untuk Form PPID)</span>
                </>
              )}
            </button>

            <a
              href="https://ppid.jogjakota.go.id/fo/information_service?page=Permohonan-Informasi"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0064e0] px-4 py-3 text-xs font-bold text-white hover:bg-[#0052b8] transition-all shadow-md"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Buka Formulir Permohonan Informasi PPID Kota Jogja ↗</span>
            </a>
          </div>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setPpidProject(null)}
              className="text-xs font-semibold text-[#8595a4] hover:text-[#0a1317]"
            >
              Tutup Jendela Ini
            </button>
          </div>
        </ModalDialog>
      )}

      {/* Footer */}
      <footer className="border-t border-[#dee3e9] bg-white py-6 text-center text-xs text-[#5d6c7b]">
        <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© 2026 Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman (DPUPKP) Kota Yogyakarta</p>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <Link href="/" className="hover:text-[#0064e0]">Beranda</Link>
            <a
              href="https://ppid.jogjakota.go.id/fo/information_service?page=Permohonan-Informasi"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#0064e0]"
            >
              Layanan PPID
            </a>
            <Link href="/login" className="hover:text-[#0064e0]">Login Pegawai</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

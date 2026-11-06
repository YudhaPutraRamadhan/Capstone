"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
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
import { TAHUN_ANGGARAN_OPTIONS, validatePersonName, validatePhoneNumber, validateProjectText } from "@/lib/utils";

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
  const [projects, setProjects] = useState<PublicProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Guest Book State
  const [guestSession, setGuestSession] = useState<{ id?: number; nama: string; alamat?: string; no_telp?: string } | null>(null);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [guestSubmitting, setGuestSubmitting] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [guestForm, setGuestForm] = useState({
    nama: "",
    alamat: "",
    no_telp: "",
    keperluan: "",
  });

  // Filters
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedTahun, setSelectedTahun] = useState("");
  const [selectedDivision, setSelectedDivision] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [totalCount, setTotalCount] = useState(0);

  // PPID Modal
  const [ppidProject, setPpidProject] = useState<PublicProjectItem | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const handleExport = (format: "csv" | "xlsx") => {
    setIsExporting(true);
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    if (selectedTahun && selectedTahun !== "all") params.set("tahun", selectedTahun);
    if (selectedDivision && selectedDivision !== "all") params.set("division_id", selectedDivision);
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

  // Check existing guest session
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const stored = localStorage.getItem("dpupkp_guest_info");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.nama) {
            setGuestSession(parsed);
            setShowGuestModal(false);
            return;
          }
        }
      } catch {
        // Ignore parse error
      }

      // Check cookie
      const cookies = document.cookie.split(";");
      const guestCookie = cookies.find((c) => c.trim().startsWith("dpupkp_guest_session="));
      if (guestCookie) {
        try {
          const val = guestCookie.split("=")[1];
          const json = JSON.parse(atob(val));
          if (json?.nama) {
            setGuestSession(json);
            setShowGuestModal(false);
            return;
          }
        } catch {
          // Ignore base64 error
        }
      }

      // If not verified, trigger guest book modal
      setShowGuestModal(true);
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
    queueMicrotask(() => {
      fetchProjects();
    });
  }, [fetchProjects]);

  // Submit Guest Book
  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuestError(null);

    const namaCheck = validatePersonName("Nama lengkap", guestForm.nama, 3, true);
    if (!namaCheck.valid) {
      setGuestError(namaCheck.message);
      return;
    }

    const alamatCheck = validateProjectText("Alamat / domisili", guestForm.alamat, 5, true, 1);
    if (!alamatCheck.valid) {
      setGuestError(alamatCheck.message);
      return;
    }

    const phoneCheck = validatePhoneNumber(guestForm.no_telp, true);
    if (!phoneCheck.valid) {
      setGuestError(phoneCheck.message);
      return;
    }

    if (guestForm.keperluan.trim()) {
      const kepCheck = validateProjectText("Keperluan akses", guestForm.keperluan, 3, false, 1);
      if (!kepCheck.valid) {
        setGuestError(kepCheck.message);
        return;
      }
    }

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

      const sessionData = {
        id: data.guest?.id,
        nama: data.guest?.nama || guestForm.nama,
        alamat: data.guest?.alamat || guestForm.alamat,
        no_telp: data.guest?.no_telp || guestForm.no_telp,
      };

      setGuestSession(sessionData);
      localStorage.setItem("dpupkp_guest_info", JSON.stringify(sessionData));
      setShowGuestModal(false);
      fetchProjects();
    } catch (err: unknown) {
      setGuestError(err instanceof Error ? err.message : "Terjadi kesalahan server.");
    } finally {
      setGuestSubmitting(false);
    }
  };

  const resetGuestSession = () => {
    localStorage.removeItem("dpupkp_guest_info");
    document.cookie = "dpupkp_guest_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    setGuestSession(null);
    setShowGuestModal(true);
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
        onClick={(e) => {
          e.stopPropagation();
          setPpidProject(project);
        }}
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
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode arsip, nama proyek, lokasi, kegiatan..."
                className="w-full rounded-2xl border border-[#dee3e9] bg-[#f8fafc] pl-10 pr-4 py-2.5 text-xs text-[#1c1e21] placeholder-[#8595a4] transition-all focus:border-[#0064e0] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#0064e0]/10"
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

            {/* Filter Tahun */}
            <div className="sm:col-span-3 md:col-span-3">
              <select
                value={selectedTahun}
                onChange={(e) => {
                  setSelectedTahun(e.target.value);
                  setCurrentPage(1);
                }}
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
                value={selectedDivision}
                onChange={(e) => {
                  setSelectedDivision(e.target.value);
                  setCurrentPage(1);
                }}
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

        {/* Tabel 16 Kolom */}
        <div className="overflow-hidden rounded-3xl bg-white shadow-xs border border-[#dee3e9]">
          <div className="overflow-x-auto">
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
                  onClick={() => fetchProjects()}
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
                <thead>
                  <tr className="border-b border-[#dee3e9] bg-[#f8fafc] text-[11px] font-extrabold uppercase tracking-wider text-[#5d6c7b]">
                    <th className="px-3.5 py-3.5 whitespace-nowrap">Kode Arsip</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap">Tahun</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap">Bidang / UPT</th>
                    <th className="px-3.5 py-3.5 min-w-[150px]">Program</th>
                    <th className="px-3.5 py-3.5 min-w-[150px]">Kegiatan</th>
                    <th className="px-3.5 py-3.5 min-w-[150px]">Sub Kegiatan</th>
                    <th className="px-3.5 py-3.5 min-w-[130px]">Lokasi</th>
                    <th className="px-3.5 py-3.5 whitespace-nowrap text-right">Nilai Proyek</th>
                    <th className="px-3.5 py-3.5 min-w-[200px]">Nama Proyek (Judul)</th>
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
                      onClick={() => setPpidProject(p)}
                      className="group hover:bg-[#eff6ff]/40 transition-colors cursor-pointer"
                    >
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

                      {/* Nama Proyek */}
                      <td className="px-3.5 py-3 text-xs font-bold text-[#0a1317] leading-snug group-hover:text-[#0064e0] transition-colors">
                        {p.nama_proyek}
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

      {/* MODAL 1: BUKU TAMU DIGITAL (Wajib diisi sebelum akses bebas katalog) */}
      {showGuestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a1317]/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 sm:p-8 shadow-2xl border border-[#dee3e9] animate-fade-in">
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0064e0] to-[#004bb5] text-white shadow-md mb-3.5">
                <FileSpreadsheet className="h-7 w-7" />
              </div>
              <h3 className="text-lg sm:text-xl font-black text-[#0a1317]">
                Buku Tamu Pengunjung Arsip
              </h3>
              <p className="text-xs text-[#5d6c7b] mt-1 max-w-sm mx-auto">
                Sesuai ketentuan DPUPKP Kota Yogyakarta, silakan isi data diri sebelum mengakses katalog digital arsip proyek.
              </p>
            </div>

            {guestError && (
              <div className="mt-4 rounded-xl bg-[#fef2f2] border border-[#fecaca] p-3 text-xs text-[#b91c1c]">
                {guestError}
              </div>
            )}

            <form onSubmit={handleGuestSubmit} className="mt-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-[#0a1317] mb-1">
                  Nama Lengkap <span className="text-[#e41e3f]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Budi Santoso"
                  value={guestForm.nama}
                  onChange={(e) => setGuestForm({ ...guestForm, nama: e.target.value })}
                  className="w-full rounded-xl border border-[#dee3e9] bg-[#f8fafc] px-3.5 py-2.5 text-xs text-[#0a1317] focus:border-[#0064e0] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0a1317] mb-1">
                  Alamat / Asal Instansi / Domisili <span className="text-[#e41e3f]">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="Contoh: Jl. Malioboro No. 12, Danurejan, Kota Yogyakarta"
                  value={guestForm.alamat}
                  onChange={(e) => setGuestForm({ ...guestForm, alamat: e.target.value })}
                  className="w-full rounded-xl border border-[#dee3e9] bg-[#f8fafc] px-3.5 py-2 text-xs text-[#0a1317] focus:border-[#0064e0] focus:bg-white focus:outline-none resize-none"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0a1317] mb-1">
                  Nomor Telepon / WhatsApp <span className="text-[#e41e3f]">*</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="Contoh: 081234567890"
                  value={guestForm.no_telp}
                  onChange={(e) => setGuestForm({ ...guestForm, no_telp: e.target.value })}
                  className="w-full rounded-xl border border-[#dee3e9] bg-[#f8fafc] px-3.5 py-2.5 text-xs text-[#0a1317] focus:border-[#0064e0] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0a1317] mb-1">
                  Keperluan Akses Arsip <span className="text-[#8595a4] font-normal">(Opsional)</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Riset Akademis / Keperluan Skripsi / Umum"
                  value={guestForm.keperluan}
                  onChange={(e) => setGuestForm({ ...guestForm, keperluan: e.target.value })}
                  className="w-full rounded-xl border border-[#dee3e9] bg-[#f8fafc] px-3.5 py-2.5 text-xs text-[#0a1317] focus:border-[#0064e0] focus:bg-white focus:outline-none"
                />
              </div>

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
          </div>
        </div>
      )}

      {/* MODAL 2: PERMOHONAN INFORMASI PPID KOTA YOGYAKARTA */}
      {ppidProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a1317]/65 p-4 backdrop-blur-xs animate-fade-in"
          onClick={() => setPpidProject(null)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 sm:p-7 shadow-2xl border border-[#dee3e9]"
            onClick={(e) => e.stopPropagation()}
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
                  <h3 className="text-base font-bold text-[#0a1317] mt-1">
                    Layanan PPID Pemerintah Kota Yogyakarta
                  </h3>
                </div>
              </div>
              <button
                type="button"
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

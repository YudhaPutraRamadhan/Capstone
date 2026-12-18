"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import {
  FolderArchive,
  AlertTriangle,
  PlusCircle,
  Search,
  RotateCcw,
  Eye,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  FileText,
  Download,
  ChevronDown,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  Lock,
  LayoutDashboard,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  } from "lucide-react";
import type {
  ProjectDataWithDivision,
  DashboardStats,
} from "@/types";
import { useUser } from "@/lib/UserContext";
import { ARCHIVE_FILE_FIELDS, canArchive, hasArchiveFile, isArchiveAdministrator } from "@/lib/archive-authorization";
import { ARCHIVE_VERSION_CONFLICT } from "@/lib/archive-version";
import PageHeader from "@/components/dashboard/PageHeader";
import ModalDialog from "@/components/ModalDialog";
import { formatRupiah, formatTanggal, isDocumentComplete, countDocuments, TAHUN_ANGGARAN_OPTIONS } from "@/lib/utils";

// List of official 9 DPUPKP Divisions
const DPUPKP_DIVISIONS = [
  { id: 1, name: "Bidang Bina Marga (Jalan & Jembatan)", code: "BM" },
  { id: 2, name: "Bidang Sumber Daya Air & Drainase", code: "SDA" },
  { id: 3, name: "Bidang Perumahan & Kawasan Permukiman", code: "PKP" },
  { id: 4, name: "Bidang Penataan Bangunan & Gedung Daerah", code: "PB" },
  { id: 5, name: "Bidang Pengawasan & Regulasi Jasa Konstruksi", code: "WAS" },
  { id: 6, name: "UPT Pengelolaan Air Limbah (PAL)", code: "UPTPAL" },
  { id: 7, name: "UPT Penerangan Jalan Umum (PJU)", code: "UPTPJU" },
  { id: 8, name: "UPT Rumah Susun Sederhana Sewa (Rusunawa)", code: "UPTRUSUN" },
  { id: 9, name: "Sekretariat DPUPKP Kota Yogyakarta", code: "SEK" },
];

function DashboardPageContent() {
  const { user } = useUser();

  // State Management
  const [projects, setProjects] = useState<ProjectDataWithDivision[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const refreshProjects = () => setReloadCount((count) => count + 1);

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  // Nilai pencarian yang tertunda (debounce) — dipakai saat fetching agar
  // setiap ketikan tidak memicu permintaan baru dan tabel tidak berkedip.
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedTahun, setSelectedTahun] = useState("");
  const [selectedDivision, setSelectedDivision] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "tahun" | "nilai" | "status">("recent");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);

  // Modal State
  const [detailProject, setDetailProject] = useState<ProjectDataWithDivision | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<ProjectDataWithDivision | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewMode, setViewMode] = useState<"active" | "trash">("active");
  const [projectToRestore, setProjectToRestore] = useState<ProjectDataWithDivision | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [projectToHardDelete, setProjectToHardDelete] = useState<ProjectDataWithDivision | null>(null);
  const [isHardDeleting, setIsHardDeleting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const isSuperAdmin = isArchiveAdministrator(user);

  // Auto-dismiss notification
  useEffect(() => {
    if (notification?.type === "success") {
      const timer = setTimeout(() => setNotification(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Tutup dropdown ekspor bila klik di luar
  useEffect(() => {
    if (!exportMenuOpen) return;
    const handler = () => setExportMenuOpen(false);
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [exportMenuOpen]);

  // Fetch Dashboard Stats (Super Admin only)
  const fetchStats = useCallback(async () => {
    if (!isSuperAdmin) return;
    try {
      setStatsLoading(true);
      const res = await fetch("/api/stats");
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (err) {
      console.error("Gagal memuat statistik:", err);
    } finally {
      setStatsLoading(false);
    }
  }, [isSuperAdmin]);

  // Debounce pencarian: tunggu 300ms setelah ketikan terakhir sebelum
  // melakukan permintaan ke server.
  useEffect(() => {
    if (searchQuery === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, debouncedSearch]);

  const toggleSort = (key: "recent" | "tahun" | "nilai" | "status") => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(key);
      setSortDir("desc");
    }
    setCurrentPage(1);
  };

  const ariaSort = (key: typeof sortBy) =>
    sortBy === key ? (sortDir === "asc" ? "ascending" : "descending") : undefined;

  const sortButton = (label: string, key: typeof sortBy) => {
    const Icon = sortBy === key ? (sortDir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
    return (
      <button type="button" onClick={() => toggleSort(key)} className="min-h-9 w-full cursor-pointer rounded-sm px-1 py-1 text-inherit hover:text-cobalt-deep">
        {label} <Icon aria-hidden="true" className={`inline h-3 w-3 ${sortBy === key ? "text-cobalt" : "text-steel"}`} />
      </button>
    );
  };

  // Fetch Projects List with applied filters
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function fetchProjects() {
      if (signal.aborted) return;
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
        if (selectedTahun) params.set("tahun", selectedTahun);
        if (selectedDivision) params.set("division_id", selectedDivision);
        if (selectedStatus) params.set("status", selectedStatus);
        params.set("page", currentPage.toString());
        params.set("limit", pageSize.toString());
        if (viewMode === "trash") params.set("trash", "true");
        params.set("sort", sortBy);
        params.set("order", sortDir);

        const res = await fetch(`/api/projects?${params.toString()}`, {
          cache: "no-store",
          signal,
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Gagal mengambil data proyek");
        }

        const json = await res.json();
        if (signal.aborted) return;
        const projectList: ProjectDataWithDivision[] =
          json.projects || json.data || (Array.isArray(json) ? json : []);

        setProjects(projectList);
        setTotalCount(
          json.total ?? json.pagination?.total ?? (Array.isArray(json) ? json.length : projectList.length)
        );
      } catch (err: unknown) {
        if (!signal.aborted) {
          setError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat data");
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    queueMicrotask(fetchProjects);
    return () => controller.abort();
  }, [debouncedSearch, selectedTahun, selectedDivision, selectedStatus, sortBy, sortDir, currentPage, pageSize, viewMode, reloadCount]);

  useEffect(() => {
    if (isSuperAdmin) {
      queueMicrotask(() => {
        fetchStats();
      });
    }
  }, [isSuperAdmin, fetchStats]);

  // Handle Restoration (Soft Delete Recovery)
  const handleRestoreConfirm = async () => {
    if (!projectToRestore || !isSuperAdmin) return;
    try {
      setIsRestoring(true);
      const res = await fetch(`/api/projects/${projectToRestore.id}/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: projectToRestore.version }),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        if (errorData.code === ARCHIVE_VERSION_CONFLICT) {
          setProjectToRestore(null);
          refreshProjects();
        }
        throw new Error(errorData.error || "Gagal memulihkan arsip proyek");
      }
      setNotification({
        type: "success",
        message: `Arsip "${projectToRestore.nama_proyek}" berhasil dipulihkan ke daftar aktif.`,
      });
      setProjectToRestore(null);
      refreshProjects();
      if (isSuperAdmin) fetchStats();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal memulihkan data arsip";
      setNotification({ type: "error", message: msg });
    } finally {
      setIsRestoring(false);
    }
  };

  // Ekspor laporan (CSV atau Excel) Sisi Pegawai / Reporting Pimpinan
  const handleExport = (format: "csv" | "xlsx") => {
    setIsExporting(true);
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    if (selectedTahun && selectedTahun !== "all") params.set("tahun", selectedTahun);
    if (selectedDivision && selectedDivision !== "all") params.set("division_id", selectedDivision);
    if (selectedStatus && selectedStatus !== "all") params.set("status", selectedStatus);
    if (viewMode === "trash") params.set("trash", "true");
    params.set("sort", sortBy);
    params.set("order", sortDir);
    params.set("format", format);

    const exportUrl = `/api/projects?${params.toString()}`;
    const link = document.createElement("a");
    link.href = exportUrl;
    link.setAttribute(
      "download",
      `laporan_arsip_dpupkp_${viewMode}_${new Date().toISOString().slice(0, 10)}.${format === "xlsx" ? "xlsx" : "csv"}`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => setIsExporting(false), 1500);
  };

  const handleExportCSV = () => handleExport("csv");
  const handleExportXLSX = () => handleExport("xlsx");

  // Handle Soft Delete (Pindah ke Kotak Sampah dengan Catatan Alasan)
  const handleDeleteConfirm = async () => {
    if (!projectToDelete || !isSuperAdmin) return;
    try {
      setIsDeleting(true);
      const res = await fetch(`/api/projects/${projectToDelete.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: projectToDelete.version, reason: deleteReason.trim() }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        if (errorData.code === ARCHIVE_VERSION_CONFLICT) {
          setProjectToDelete(null);
          refreshProjects();
        }
        throw new Error(errorData.error || errorData.message || "Gagal memindahkan arsip ke kotak sampah");
      }

      setNotification({
        type: "success",
        message: `Arsip "${projectToDelete.nama_proyek}" berhasil dipindahkan ke Kotak Sampah.`,
      });
      setProjectToDelete(null);
      setDeleteReason("");

      if (projects.length <= 1 && currentPage > 1) {
        setCurrentPage((prev) => prev - 1);
      } else {
        refreshProjects();
      }
      if (isSuperAdmin) fetchStats();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal memindahkan data arsip";
      setNotification({
        type: "error",
        message: msg,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const canManageTrashItem = (project: ProjectDataWithDivision) =>
    isSuperAdmin && viewMode === "trash" && project.is_deleted;

  const openHardDelete = (project: ProjectDataWithDivision) => {
    if (!canManageTrashItem(project)) return;
    setNotification(null);
    setDetailProject(null);
    setProjectToHardDelete(project);
  };

  const handleHardDeleteConfirm = async () => {
    if (!projectToHardDelete || !canManageTrashItem(projectToHardDelete) || isHardDeleting) return;
    try {
      setIsHardDeleting(true);
      const res = await fetch(`/api/projects/${projectToHardDelete.id}?permanent=true`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: projectToHardDelete.version }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        if (errorData.code === ARCHIVE_VERSION_CONFLICT) {
          setProjectToHardDelete(null);
          refreshProjects();
        }
        throw new Error(errorData.error || errorData.message || "Gagal menghapus arsip secara permanen");
      }

      setNotification({
        type: "success",
        message: `Arsip "${projectToHardDelete.nama_proyek}" berhasil dihapus permanen dari sistem.`,
      });
      setProjectToHardDelete(null);

      if (projects.length <= 1 && currentPage > 1) {
        setCurrentPage((prev) => prev - 1);
      } else {
        refreshProjects();
      }
      if (isSuperAdmin) fetchStats();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal menghapus arsip secara permanen";
      setNotification({
        type: "error",
        message: msg,
      });
    } finally {
      setIsHardDeleting(false);
    }
  };

  // Reset Filters
  const handleResetFilters = () => {
    setSearchQuery("");
    setDebouncedSearch("");
    setSelectedTahun("");
    setSelectedDivision("");
    setSelectedStatus("");
    setCurrentPage(1);
  };

  // Can user edit this project
  const canUserEdit = (project: ProjectDataWithDivision) => canArchive(user, "edit", project);

  // Total pages
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const monthlyVisits = stats?.tren_kunjungan_tahunan?.slice(-12) ?? [];
  const actionError = notification?.type === "error" && (projectToDelete || projectToHardDelete || projectToRestore)
    ? <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-800">{notification.message}</p>
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        icon={LayoutDashboard}
        description={user?.division_name ? `Arsip pekerjaan · ${user.division_name}` : "Cari dan kelola arsip pekerjaan DPUPKP."}
        actions={viewMode === "active" && canArchive(user, "create") && (
          <Link href="/dashboard/tambah" className="dash-primary"><PlusCircle aria-hidden="true" className="size-4" /> Tambah Arsip</Link>
        )}
      />

      {/* Toast Notification */}
      {notification && !actionError && (
        <div
          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
            notification.type === "success"
              ? "border-[#bbf2c4] bg-[#eefbf0] text-[#1c7832]"
              : "border-[#fca5a5] bg-[#fff0f2] text-[#e41e3f]"
          }`}
          role="alert"
        >
          <div className="flex items-center gap-2.5">
            {notification.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#31a24c]" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#e41e3f]" />
            )}
            <p className="text-sm font-medium wrap-anywhere">{notification.message}</p>
          </div>
          <button
            type="button"
            aria-label="Tutup pemberitahuan"
            onClick={() => setNotification(null)}
            className="dash-icon-button min-h-8 w-8"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {isSuperAdmin && (
        <section aria-labelledby="archive-summary-title" className="dash-panel p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="archive-summary-title" className="text-lg font-semibold tracking-tight">Ringkasan Arsip Proyek</h2>
            <button type="button" onClick={() => { void fetchStats(); refreshProjects(); }} disabled={statsLoading} className="dash-button">
              <RotateCcw aria-hidden="true" className={`size-4 ${statsLoading ? "animate-spin" : ""}`} />
              Muat ulang
            </button>
          </div>
          {stats ? (
            <>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-hairline-soft py-4 xl:grid-cols-4">
                {[
                  { label: "Total arsip", value: stats.total_arsip },
                  { label: "Nilai proyek", value: formatRupiah(Number(stats.total_nilai_proyek)) },
                  { label: "Unggahan 30 hari", value: stats.file_terbaru },
                  { label: "Arsip belum lengkap", value: stats.dokumen_belum_lengkap },
                ].map(({ label, value }) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-sm text-steel">{label}</dt>
                    <dd className="mt-0.5 text-xl font-semibold wrap-anywhere tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <details className="mt-3">
                <summary className="min-h-10 cursor-pointer rounded-md py-2 text-sm font-medium text-cobalt-deep">
                  Kunjungan portal · {(stats.total_kunjungan_tahunan ?? 0).toLocaleString("id-ID")} dalam 12 bulan
                </summary>
                {monthlyVisits.length > 0 ? (
                  <ul className="grid grid-cols-2 gap-x-6 gap-y-2 border-t border-hairline-soft pt-3 text-sm sm:grid-cols-3 xl:grid-cols-4">
                    {monthlyVisits.map((month) => (
                      <li key={month.month_label} className="flex justify-between gap-2 text-steel">
                        <span>{month.month_label}</span>
                        <span className="font-semibold text-ink-deep tabular-nums">{month.total_akses.toLocaleString("id-ID")}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-steel">Belum ada data kunjungan bulanan.</p>}
              </details>
            </>
          ) : <p role="status" className="mt-3 text-sm text-steel">{statsLoading ? "Memuat ringkasan…" : "Ringkasan belum tersedia."}</p>}
        </section>
      )}

      <section aria-labelledby="archive-list-title" className="dash-panel">
        <div className="space-y-3 border-b border-hairline-soft p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="archive-list-title" className="text-lg font-semibold tracking-tight">
                {viewMode === "trash" ? "Kotak Sampah" : "Daftar Arsip"}
              </h2>
              <p role="status" className="mt-0.5 text-sm text-steel">
                {loading ? "Memuat daftar arsip…" : error ? "Daftar arsip gagal dimuat" : `${totalCount.toLocaleString("id-ID")} arsip`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isSuperAdmin && (
                <div role="group" aria-label="Tampilan arsip" className="flex rounded-lg bg-surface-soft p-0.5 text-sm">
                  <button type="button" onClick={() => { setViewMode("active"); setCurrentPage(1); }} aria-pressed={viewMode === "active"} className="dash-view-option">Aktif</button>
                  <button type="button" onClick={() => { setViewMode("trash"); setCurrentPage(1); }} aria-pressed={viewMode === "trash"} className="dash-view-option">Sampah</button>
                </div>
              )}
              <div
                className="relative"
                onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setExportMenuOpen(false); }}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && exportMenuOpen) {
                    setExportMenuOpen(false);
                    event.currentTarget.querySelector("button")?.focus();
                  }
                }}
              >
                <button
                  type="button"
                  onClick={(event) => { event.stopPropagation(); setExportMenuOpen((open) => !open); }}
                  aria-expanded={exportMenuOpen}
                  aria-controls="dashboard-export-options"
                  disabled={isExporting}
                  className="dash-button"
                >
                  {isExporting ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Download aria-hidden="true" className="size-4" />}
                  Ekspor
                  <ChevronDown aria-hidden="true" className="size-3.5" />
                </button>
                <div id="dashboard-export-options" hidden={!exportMenuOpen || isExporting} className="absolute right-0 z-20 mt-2 w-42 rounded-lg border border-hairline-soft bg-canvas p-1 shadow-lg">
                  <button type="button" onClick={() => { setExportMenuOpen(false); handleExportCSV(); }} className="min-h-10 w-full rounded-md px-3 text-left text-sm hover:bg-surface-soft">Ekspor CSV</button>
                  <button type="button" onClick={() => { setExportMenuOpen(false); handleExportXLSX(); }} className="min-h-10 w-full rounded-md px-3 text-left text-sm hover:bg-surface-soft">Ekspor Excel</button>
                </div>
              </div>
            </div>
          </div>

          {viewMode === "trash" && <p className="text-sm text-steel">Super Admin dapat memulihkan arsip atau menghapusnya secara permanen.</p>}

          <div role="search" aria-label="Filter arsip" className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-[1.5fr_0.75fr_1fr_0.85fr]">
            <div className="relative col-span-2 min-w-0 md:col-span-3 xl:col-span-1">
              <Search aria-hidden="true" className="pointer-events-none absolute inset-s-3 top-1/2 size-4 -translate-y-1/2 text-steel" />
              <input
                type="text"
                aria-label="Cari arsip dashboard"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Cari nama, kode, atau lokasi"
                className="dash-field ps-9 pe-11"
              />
              {searchQuery && (
                <button type="button" aria-label="Hapus kata kunci" onClick={() => setSearchQuery("")} className="absolute inset-y-0 inset-e-0 grid w-10 place-items-center rounded-md text-steel hover:text-ink-deep">
                  <X aria-hidden="true" className="size-4" />
                </button>
              )}
            </div>
            <select aria-label="Filter tahun anggaran" value={selectedTahun} onChange={(event) => { setSelectedTahun(event.target.value); setCurrentPage(1); }} className="dash-field">
              <option value="">Semua tahun</option>
              {TAHUN_ANGGARAN_OPTIONS.map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
            <select aria-label="Filter bidang atau UPT" value={selectedDivision} onChange={(event) => { setSelectedDivision(event.target.value); setCurrentPage(1); }} className="dash-field">
              <option value="">Semua bidang</option>
              {DPUPKP_DIVISIONS.map((division) => <option key={division.id} value={division.id}>[{division.code}] {division.name}</option>)}
            </select>
            <select aria-label="Filter status berkas" value={selectedStatus} onChange={(event) => { setSelectedStatus(event.target.value); setCurrentPage(1); }} className="dash-field col-span-2 md:col-span-1">
              <option value="">Semua status</option>
              <option value="lengkap">Lengkap (6 berkas)</option>
              <option value="belum">Belum lengkap</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-hairline-soft pt-3 text-sm text-steel">
            <label htmlFor="archive-sort" className="sr-only">Urutkan arsip</label>
            <select
              id="archive-sort"
              value={sortBy}
              onChange={(event) => { setSortBy(event.target.value as typeof sortBy); setCurrentPage(1); }}
              className="dash-field w-auto"
            >
              <option value="recent">Waktu tambah</option>
              <option value="tahun">Tahun anggaran</option>
              <option value="nilai">Nilai proyek</option>
              <option value="status">Status berkas</option>
            </select>
            <button
              type="button"
              onClick={() => { setSortDir((previous) => previous === "asc" ? "desc" : "asc"); setCurrentPage(1); }}
              className="dash-icon-button"
              title={sortDir === "asc" ? "Urutan naik" : "Urutan turun"}
              aria-label={sortDir === "asc" ? "Urutan naik, balik urutan" : "Urutan turun, balik urutan"}
            >
              {sortDir === "asc" ? <ArrowUp aria-hidden="true" className="size-4" /> : <ArrowDown aria-hidden="true" className="size-4" />}
            </button>
            {(searchQuery || selectedTahun || selectedDivision || selectedStatus) && (
              <button type="button" onClick={handleResetFilters} className="min-h-10 rounded-md px-2 font-medium text-cobalt-deep hover:bg-surface-soft">Reset filter</button>
            )}
          </div>
        </div>

        <div className="dash-table-scroll" tabIndex={0} role="region" aria-labelledby="archive-list-title">
          <table className="dash-table table-fixed">
            <caption className="sr-only">Daftar arsip proyek</caption>
            <thead>
              <tr>
                <th scope="col" className="px-3 sm:px-4">Pekerjaan</th>
                <th scope="col" className="hidden w-[18%] px-2 md:table-cell">Bidang / UPT</th>
                <th scope="col" aria-sort={ariaSort("tahun")} className="hidden w-18 text-center md:table-cell">
                  {sortButton("Tahun", "tahun")}
                </th>
                <th scope="col" aria-sort={ariaSort("nilai")} className="hidden w-[17%] text-right xl:table-cell">
                  {sortButton("Nilai Proyek", "nilai")}
                </th>
                <th scope="col" aria-sort={ariaSort("status")} className="hidden w-30 text-center sm:table-cell">
                  {sortButton("Status Berkas", "status")}
                </th>
                <th scope="col" className="w-24 px-2 text-center sm:w-36">Aksi</th>
              </tr>
            </thead>
            <tbody aria-busy={loading}>
              {!loading && !error && projects.map((project) => {
                const complete = isDocumentComplete(project);
                const docsCount = countDocuments(project);
                const canEdit = canUserEdit(project);
                const fileLabel = complete ? "Lengkap" : `${docsCount.filled}/6 berkas`;
                const fileTone = complete ? "text-emerald-800" : "text-amber-800";

                return (
                  <tr key={project.id}>
                    <th scope="row" className="px-3 py-3 text-left font-normal sm:px-4">
                      <button type="button" onClick={() => setDetailProject(project)} aria-haspopup="dialog" className="block rounded-sm text-left font-semibold wrap-anywhere text-cobalt-deep hover:underline hover:underline-offset-4">
                        {project.nama_proyek}
                      </button>
                      <p className="mt-1 text-xs leading-relaxed wrap-anywhere text-steel">
                        {project.kode_klasifikasi_arsip
                          ? <span className="font-mono">{project.kode_klasifikasi_arsip}</span>
                          : "Belum diklasifikasikan"}
                        <span className="md:hidden"> · {project.tahun}{project.division_code ? ` · ${project.division_code}` : ""}</span>
                      </p>
                      {project.lokasi && <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-steel">{project.lokasi}</p>}
                      <p className={`mt-1 text-xs font-medium sm:hidden ${fileTone}`}>{fileLabel}</p>
                    </th>
                    <td className="hidden px-2 py-3 wrap-anywhere text-charcoal md:table-cell">
                      {project.division_name || "Bidang DPUPKP"}
                    </td>
                    <td className="hidden px-2 py-3 text-center text-charcoal tabular-nums md:table-cell">{project.tahun}</td>
                    <td className="hidden px-3 py-3 text-right font-medium wrap-anywhere tabular-nums xl:table-cell">{formatRupiah(Number(project.nilai_proyek))}</td>
                    <td className="hidden px-2 py-3 text-center sm:table-cell">
                      <span className={`rounded-md px-2 py-1 text-xs font-medium ${complete ? "bg-emerald-50" : "bg-amber-50"} ${fileTone}`}>
                        {fileLabel}
                      </span>
                      {!canArchive(user, "download", project) && <p className="mt-1 text-xs text-steel">Akses terbatas</p>}
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex flex-wrap justify-center gap-1">
                        {viewMode === "trash" ? (
                          canManageTrashItem(project) && (
                            <>
                              <button
                                type="button"
                                onClick={() => { setNotification(null); setProjectToRestore(project); }}
                                className="dash-button w-full px-1 text-xs text-emerald-800"
                              >
                                Pulihkan
                              </button>
                              <button
                                type="button"
                                onClick={() => openHardDelete(project)}
                                className="dash-button w-full px-1 text-xs text-red-800 hover:bg-red-50"
                              >
                                Hapus Permanen
                              </button>
                            </>
                          )
                        ) : (
                          <>
                            <Link href={`/dashboard/${project.id}`} className="dash-icon-button min-h-9 w-9" title="Lihat Detail Proyek" aria-label="Lihat Detail Proyek">
                              <Eye aria-hidden="true" className="size-4" />
                            </Link>
                            {canEdit && (
                              <Link href={`/dashboard/${project.id}/edit`} className="dash-icon-button min-h-9 w-9" title="Ubah Data Proyek" aria-label="Ubah Data Proyek">
                                <Pencil aria-hidden="true" className="size-4" />
                              </Link>
                            )}
                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => { setNotification(null); setProjectToDelete(project); }}
                                className="dash-icon-button min-h-9 w-9 text-red-800 hover:bg-red-50"
                                title="Hapus Data (Khusus Super Admin)"
                                aria-label="Hapus Data (Khusus Super Admin)"
                              >
                                <Trash2 aria-hidden="true" className="size-4" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {loading ? (
            <div role="status" className="sticky left-0 flex h-64 flex-col items-center justify-center gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-cobalt" />
              <p className="text-xs font-medium text-steel">Memuat data arsip proyek...</p>
            </div>
          ) : error ? (
            <div className="sticky left-0 flex h-64 flex-col items-center justify-center gap-2 p-6 text-center">
              <p role="alert" className="max-w-md text-xs text-steel">{error}</p>
              <button type="button" onClick={refreshProjects} className="dash-button">Coba lagi</button>
            </div>
          ) : projects.length === 0 && (
            <div className="sticky left-0 flex h-64 flex-col items-center justify-center gap-3 p-6 text-center">
              <FolderArchive className="h-10 w-10 text-hairline" />
              <p role="status" className="text-sm font-bold text-ink-deep">Tidak ada data arsip ditemukan</p>
              <button type="button" onClick={handleResetFilters} className="dash-button">Reset filter</button>
            </div>
          )}
        </div>

        {/* Pagination Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline-soft bg-background px-3 py-3 sm:px-4">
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
            {/* Per-page selector */}
            <div className="flex items-center gap-1.5 text-xs text-[#5d6c7b]">
              <span className="hidden sm:inline">Per halaman:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="dash-field w-auto"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage <= 1 || loading}
                className="dash-icon-button"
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
                className="dash-icon-button"
                aria-label="Halaman Selanjutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* MODAL 1: Detail Proyek & Kelengkapan Berkas (Meta Design Language: Rounded 28px, Clean Minimalist) */}
      {detailProject && (
        <ModalDialog
          labelledBy="archive-detail-title"
          onDismiss={() => setDetailProject(null)}
          dismissOnBackdrop
          className="max-w-3xl overflow-hidden rounded-[28px] border border-[#dee3e9] bg-white animate-fade-in"
        >
          <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#dee3e9] bg-white px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0a1317] text-white">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                        isDocumentComplete(detailProject)
                          ? "bg-[#eefbf0] text-[#1c7832] border-[#bbf2c4]"
                          : "bg-[#fffbeb] text-[#a16207] border-[#fef08a]"
                      }`}
                    >
                      {isDocumentComplete(detailProject)
                        ? "Dokumen Lengkap"
                        : "Dokumen Belum Lengkap"}
                    </span>
                  </div>
                  <h3 id="archive-detail-title" className="mt-1 text-base font-bold text-[#0a1317] line-clamp-1">
                    {detailProject.nama_proyek}
                  </h3>
                  <p className="mt-1 text-xs text-steel">
                    {detailProject.kode_klasifikasi_arsip
                      ? <>Klasifikasi arsip <span className="font-mono">{detailProject.kode_klasifikasi_arsip}</span></>
                      : "Belum diklasifikasikan"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDetailProject(null)}
                className="rounded-full p-2 text-[#5d6c7b] hover:bg-[#f1f4f7] hover:text-[#0a1317]"
                aria-label="Tutup"
                data-dialog-autofocus
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-[#1c1e21] text-xs">
              {/* Project Meta Grid */}
              <div className="grid grid-cols-1 gap-4 rounded-[20px] border border-[#dee3e9] bg-[#f8fafc] p-5 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <span className="text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider">
                    Tahun Anggaran
                  </span>
                  <p className="mt-0.5 text-sm font-bold text-[#0a1317]">
                    {detailProject.tahun}
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider">
                    Bidang / Unit Kerja
                  </span>
                  <p className="mt-0.5 text-sm font-bold text-[#0a1317]">
                    {detailProject.division_name || `Divisi ID ${detailProject.division_id}`}
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider">
                    Nilai Proyek
                  </span>
                  <p className="mt-0.5 font-mono text-sm font-extrabold text-[#0064e0]">
                    {formatRupiah(detailProject.nilai_proyek)}
                  </p>
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <span className="text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider">
                    Lokasi Pekerjaan
                  </span>
                  <p className="mt-0.5 text-xs text-[#0a1317] flex items-center gap-1.5 font-medium">
                    <MapPin className="h-3.5 w-3.5 text-[#e41e3f] shrink-0" />
                    <span>{detailProject.lokasi}</span>
                  </p>
                </div>
              </div>

              {/* Hierarchy Info */}
              <div className="space-y-2 border-t border-[#dee3e9] pt-5">
                <h4 className="font-bold text-[11px] uppercase tracking-wider text-[#5d6c7b]">
                  Struktur Program Kerja
                </h4>
                <div className="grid grid-cols-1 gap-2 rounded-[16px] bg-[#f8fafc] border border-[#dee3e9] p-4 text-[#444950]">
                  <div>
                    <span className="font-bold text-[#5d6c7b]">Program: </span>
                    <span className="font-medium text-[#0a1317]">{detailProject.program || "—"}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#5d6c7b]">Kegiatan: </span>
                    <span className="font-medium text-[#0a1317]">{detailProject.kegiatan || "—"}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#5d6c7b]">Sub Kegiatan: </span>
                    <span className="font-medium text-[#0a1317]">
                      {detailProject.sub_kegiatan || "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Deskripsi */}
              {detailProject.deskripsi_singkat && (
                <div className="space-y-1.5 border-t border-[#dee3e9] pt-5">
                  <h4 className="font-bold text-[11px] uppercase tracking-wider text-[#5d6c7b]">
                    Deskripsi Pekerjaan
                  </h4>
                  <p className="rounded-[16px] bg-[#f8fafc] border border-[#dee3e9] p-4 leading-relaxed text-[#444950]">
                    {detailProject.deskripsi_singkat}
                  </p>
                </div>
              )}

              {/* Checklist 6 Dokumen Strategis */}
              <div className="space-y-3 border-t border-[#dee3e9] pt-5">
                {!canArchive(user, "download", detailProject) && (
                  <div className="flex items-start gap-2.5 rounded-[16px] bg-[#fffbeb] border border-[#fef08a] p-3 text-xs text-[#92400e]">
                    <Lock className="h-4 w-4 text-[#d97706] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Kerahasiaan Berkas Antar-Bidang: </span>
                      <span>
                        Informasi umum proyek dapat diakses untuk koordinasi, namun seluruh berkas fisik (SPK, SPMK, BA, Spektek, RAB, As-Built Drawing) <strong>terkunci</strong> dan hanya dapat diunduh oleh personil <strong>{detailProject.division_name || "bidang terkait"}</strong> atau Super Admin.
                      </span>
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-sm text-[#0a1317]">
                      Kelengkapan 6 Berkas Arsip Wajib
                    </h4>
                    <p className="text-[11px] text-[#5d6c7b]">
                      Seluruh berkas tersimpan aman dalam repositori terintegrasi DPUPKP
                    </p>
                  </div>
                  <span className="rounded-full bg-[#f1f4f7] px-3 py-1 text-xs font-bold text-[#0a1317] border border-[#dee3e9]">
                    {countDocuments(detailProject).filled} dari 6 Terunggah
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {[
                    {
                      label: "1. Surat Perintah Kerja (SPK)",
                      file: detailProject.file_spk,
                    },
                    {
                      label: "2. Surat Perintah Mulai Kerja (SPMK)",
                      file: detailProject.file_spmk,
                    },
                    {
                      label: "3. Berita Acara (BAST / BA)",
                      file: detailProject.file_ba,
                    },
                    {
                      label: "4. Spesifikasi Teknis (SPEKTEK)",
                      file: detailProject.file_spektek,
                    },
                    {
                      label: "5. Rencana Anggaran Biaya (RAB)",
                      file: detailProject.file_rab,
                    },
                    {
                      label: "6. As-Built Drawing (Gambar Kerja)",
                      file: detailProject.file_asb_drawing,
                    },
                  ].map((doc, idx) => {
                    const hasFile = hasArchiveFile(detailProject, ARCHIVE_FILE_FIELDS[idx]);
                    return (
                      <div
                        key={idx}
                        className={`flex items-center justify-between rounded-[16px] border p-3.5 ${
                          hasFile
                            ? "border-[#bbf2c4] bg-[#eefbf0]/40"
                            : "border-[#fef08a] bg-[#fffbeb]/40"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 overflow-hidden">
                          {hasFile ? (
                            <CheckCircle2 className="h-4 w-4 text-[#31a24c] shrink-0" />
                          ) : (
                            <XCircle className="h-4 w-4 text-[#f7b928] shrink-0" />
                          )}
                          <div className="overflow-hidden">
                            <p className="font-bold text-[#0a1317] truncate text-[11px]">
                              {doc.label}
                            </p>
                            <p className="text-[10px] text-[#5d6c7b] truncate">
                              {hasFile ? doc.file || "Akses berkas dibatasi" : "Belum diunggah"}
                            </p>
                          </div>
                        </div>

                        {hasFile && (
                          canArchive(user, "download", detailProject) && doc.file ? (
                            <a
                              href={doc.file}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-[#0a1317] px-3 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-[#444950] shrink-0 transition-colors"
                              title="Unduh / Buka Dokumen"
                            >
                              <Download className="h-3 w-3" />
                              <span>Unduh</span>
                            </a>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 rounded-full bg-[#f1f4f7] border border-[#dee3e9] px-2.5 py-1 text-[11px] font-bold text-[#8595a4] shrink-0 cursor-not-allowed"
                              title={`Berkas fisik dokumen bersifat rahasia untuk bidang ${detailProject.division_name || "ini"}`}
                            >
                              <Lock className="h-3 w-3 text-[#8595a4]" />
                              <span>Terkunci</span>
                            </span>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Upload Metadata */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dee3e9] pt-4 text-[11px] text-[#5d6c7b]">
                <span>
                  Diunggah oleh:{" "}
                  <strong className="text-[#0a1317]">
                    {detailProject.uploader_name || `User ID ${detailProject.uploaded_by}`}
                  </strong>
                </span>
                <span>
                  Tanggal:{" "}
                  <strong className="text-[#0a1317]">
                    {formatTanggal(detailProject.uploaded_at)}
                  </strong>
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dee3e9] bg-[#f8fafc] px-6 py-4">
              <button
                type="button"
                onClick={() => setDetailProject(null)}
                className="rounded-full border border-[#dee3e9] bg-white px-5 py-2 text-xs font-bold text-[#444950] hover:bg-[#f1f4f7]"
              >
                Tutup
              </button>

              {canManageTrashItem(detailProject) && (
                <button
                  type="button"
                  onClick={() => openHardDelete(detailProject)}
                  className="dash-button border-red-200 text-red-800 hover:bg-red-50"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  Hapus Permanen
                </button>
              )}
              {canUserEdit(detailProject) && (
                <Link
                  href={`/dashboard/${detailProject.id}/edit`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0064e0] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#0457cb]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Ubah Data Arsip Ini</span>
                </Link>
              )}
            </div>
          </div>
        </ModalDialog>
      )}

      {/* MODAL 2: Soft Delete Modal (Pindah ke Kotak Sampah) */}
      {projectToDelete && isSuperAdmin && (
        <ModalDialog
          labelledBy="archive-delete-title"
          onDismiss={() => {
            setProjectToDelete(null);
            setDeleteReason("");
            if (actionError) setNotification(null);
          }}
          busy={isDeleting}
          dismissOnBackdrop
          className="max-w-lg rounded-[28px] border border-[#dee3e9] bg-white p-6 animate-fade-in"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#fff7ed] text-[#ea580c] border border-[#fdba74]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <h3 id="archive-delete-title" className="text-base font-bold text-[#0a1317]">
                Pindahkan Arsip ke Kotak Sampah
              </h3>
              <p className="mt-1 text-xs text-[#5d6c7b] leading-relaxed">
                Arsip <strong className="text-[#0a1317]">{projectToDelete.nama_proyek}</strong> akan dinonaktifkan dan disembunyikan dari tabel aktif serta katalog publik.
              </p>
              <div className="mt-2.5 rounded-[14px] bg-[#eff6ff] border border-[#bfdbfe] p-3 text-[11px] text-[#1e40af]">
                Super Admin dapat memulihkan arsip ini melalui tab <strong>Sampah</strong>.
              </div>

              <div className="mt-4">
                <label htmlFor="archive-delete-reason" className="block text-[11px] font-bold uppercase tracking-wider text-[#5d6c7b] mb-1.5">
                  Alasan Pemindahan / Catatan Audit <span className="text-[#e41e3f]">*</span>
                </label>
                <textarea
                  id="archive-delete-reason"
                  required
                  aria-describedby="archive-delete-reason-help"
                  rows={2}
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="Contoh: Kesalahan input kode divisi, duplikasi arsip, atau revisi kontrak..."
                  className="w-full rounded-2xl border border-[#dee3e9] bg-[#f8fafc] p-3 text-xs text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
                />
                <span id="archive-delete-reason-help" className="text-[10px] text-steel mt-1 block">
                  Alasan ini akan tercatat dalam log aktivitas audit trail instansi.
                </span>
              </div>
            </div>
          </div>

          {actionError}
          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              data-dialog-autofocus
              onClick={() => {
                setProjectToDelete(null);
                setDeleteReason("");
                if (actionError) setNotification(null);
              }}
              disabled={isDeleting}
              className="rounded-full border border-[#dee3e9] bg-white px-5 py-2 text-xs font-bold text-[#444950] hover:bg-[#f1f4f7] disabled:opacity-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#ea580c] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#c2410c] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isDeleting ? "Memindahkan..." : "Pindahkan ke Kotak Sampah"}</span>
            </button>
          </div>
        </ModalDialog>
      )}

      {/* MODAL 2B: Permanent Hard Delete Confirmation Modal */}
      {projectToHardDelete && isSuperAdmin && (
        <ModalDialog
          labelledBy="archive-permanent-delete-title"
          describedBy="archive-permanent-delete-description"
          onDismiss={() => {
            setProjectToHardDelete(null);
            if (actionError) setNotification(null);
          }}
          busy={isHardDeleting}
          dismissOnBackdrop
          className="max-w-md rounded-[28px] border border-[#fca5a5] bg-white p-6 animate-fade-in"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#fff0f2] text-[#e41e3f] border border-[#fca5a5]">
              <Trash2 className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1 wrap-anywhere">
              <h3 id="archive-permanent-delete-title" className="text-base font-bold text-[#0a1317]">
                Hapus Arsip Secara Permanen?
              </h3>
              <div id="archive-permanent-delete-description" className="mt-2 text-sm leading-relaxed text-slate-700">
                <p>Arsip <strong>{projectToHardDelete.nama_proyek}</strong> dan lampiran yang hanya digunakan oleh arsip ini akan dihapus.</p>
                <p className="mt-2 font-semibold text-red-800">Tindakan ini tidak dapat dibatalkan. Arsip tidak dapat dipulihkan dari Kotak Sampah.</p>
              </div>
            </div>
          </div>

          {actionError}
          <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              data-dialog-autofocus
              onClick={() => {
                setProjectToHardDelete(null);
                if (actionError) setNotification(null);
              }}
              disabled={isHardDeleting}
              className="rounded-full border border-[#dee3e9] bg-white px-5 py-2 text-xs font-bold text-[#444950] hover:bg-[#f1f4f7] disabled:opacity-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleHardDeleteConfirm}
              disabled={isHardDeleting}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#dc2626] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#b91c1c] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isHardDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isHardDeleting ? "Menghapus..." : "Ya, Hapus Permanen"}</span>
            </button>
          </div>
        </ModalDialog>
      )}

      {/* MODAL 3: Restore Confirmation Modal (Super Admin Only) */}
      {projectToRestore && isSuperAdmin && (
        <ModalDialog
          labelledBy="archive-restore-title"
          onDismiss={() => {
            setProjectToRestore(null);
            if (actionError) setNotification(null);
          }}
          busy={isRestoring}
          dismissOnBackdrop
          className="max-w-md rounded-[28px] border border-[#dee3e9] bg-white p-6 animate-fade-in"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#eefbf0] text-[#1c7832] border border-[#bbf2c4]">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <h3 id="archive-restore-title" className="text-base font-bold text-[#0a1317]">
                Pulihkan Data Arsip Proyek
              </h3>
              <p className="mt-1 text-xs text-[#5d6c7b] leading-relaxed">
                Apakah Anda ingin mengembalikan berkas arsip{" "}
                <strong className="text-[#0a1317]">{projectToRestore.nama_proyek}</strong> ke dalam daftar arsip aktif?
              </p>
            </div>
          </div>

          {actionError}
          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              data-dialog-autofocus
              onClick={() => {
                setProjectToRestore(null);
                if (actionError) setNotification(null);
              }}
              disabled={isRestoring}
              className="rounded-full border border-[#dee3e9] bg-white px-5 py-2 text-xs font-bold text-[#444950] hover:bg-[#f1f4f7] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleRestoreConfirm}
              disabled={isRestoring}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1c7832] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#166534] disabled:opacity-50 transition-colors"
            >
              {isRestoring && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isRestoring ? "Memulihkan..." : "Ya, Pulihkan Arsip"}</span>
            </button>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[300px] w-full items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#0a1317]" />
        </div>
      }
    >
      <DashboardPageContent />
    </Suspense>
  );
}

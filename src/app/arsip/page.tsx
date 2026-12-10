"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, Download, Search, X } from "lucide-react";
import type { PublicProjectItem } from "@/app/api/public/projects/route";
import { TAHUN_ANGGARAN_OPTIONS } from "@/lib/utils";
import GuestBookDialog from "./guest-book-dialog";
import ProjectDetailDialog from "./project-detail-dialog";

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

const PAGE_SIZES = [10, 15, 25, 50];
const numberFormat = new Intl.NumberFormat("id-ID");
const focusClass = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt";
const controlClass = `min-h-11 rounded-md border border-hairline bg-canvas px-3 text-base text-ink-deep sm:text-sm ${focusClass}`;

function updateCatalogUrl(changes: Record<string, string>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href !== window.location.href) window.history.pushState(null, "", url);
}

function CatalogExport({ filters }: { filters: URLSearchParams }) {
  const [open, setOpen] = useState(false);
  const dropdown = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !dropdown.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return (
    <div
      ref={dropdown}
      className="relative shrink-0"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls="catalog-export-options"
        onClick={() => setOpen(!open)}
        className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-hairline bg-canvas px-2.5 text-sm font-semibold hover:bg-surface-soft sm:gap-2 sm:px-3 ${focusClass}`}
      >
        <Download aria-hidden="true" className="hidden size-4 sm:block" />
        Ekspor daftar
        <ChevronDown aria-hidden="true" className="size-4" />
      </button>
      <ul id="catalog-export-options" hidden={!open} className="absolute right-0 z-10 mt-2 w-44 rounded-lg border border-hairline bg-canvas p-1 text-sm">
        {(["csv", "xlsx"] as const).map((format) => {
          const params = new URLSearchParams(filters);
          params.set("format", format);
          return (
            <li key={format}>
              <a
                href={`/api/public/projects?${params}`}
                download
                onClick={() => { setOpen(false); trigger.current?.focus(); }}
                className={`flex min-h-11 items-center rounded-md px-3 font-medium hover:bg-surface-soft ${focusClass}`}
              >
                {format === "csv" ? "Unduh CSV" : "Unduh Excel"}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function PublicArchivePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams?.toString() ?? "";
  const appliedSearch = searchParams?.get("search") ?? "";
  const [searchDraft, setSearchDraft] = useState({ query, value: appliedSearch });
  // Browser navigation replaces the draft with the search term in the URL.
  if (searchDraft.query !== query) setSearchDraft({ query, value: appliedSearch });
  const search = searchDraft.query === query ? searchDraft.value : appliedSearch;
  const yearParam = searchParams?.get("tahun") ?? "";
  const divisionParam = searchParams?.get("division_id") ?? "";
  const selectedTahun = TAHUN_ANGGARAN_OPTIONS.includes(yearParam) ? yearParam : "";
  const selectedDivision = DPUPKP_DIVISIONS.some(({ id }) => String(id) === divisionParam) ? divisionParam : "";
  const requestedPage = Number(searchParams?.get("page"));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const requestedLimit = Number(searchParams?.get("limit"));
  const pageSize = PAGE_SIZES.includes(requestedLimit) ? requestedLimit : 15;
  const searchInput = useRef<HTMLInputElement>(null);

  const [result, setResult] = useState<{
    requestKey: string;
    projects: PublicProjectItem[];
    total: number;
    page: number;
    error?: string;
  } | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [guestActive, setGuestActive] = useState(false);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [resettingGuest, setResettingGuest] = useState(false);
  const [resetError, setResetError] = useState("");
  const [project, setProject] = useState<PublicProjectItem | null>(null);

  const filters = new URLSearchParams();
  if (appliedSearch.trim()) filters.set("search", appliedSearch.trim());
  if (selectedTahun) filters.set("tahun", selectedTahun);
  if (selectedDivision) filters.set("division_id", selectedDivision);
  const listParams = new URLSearchParams(filters);
  listParams.set("page", String(page));
  listParams.set("limit", String(pageSize));
  const listUrl = `/api/public/projects?${listParams}`;
  const requestKey = `${listUrl}#${reloadCount}`;
  const loading = result?.requestKey !== requestKey;
  const error = loading ? undefined : result.error;
  const projects = loading ? [] : result.projects;
  const totalCount = loading ? 0 : result.total;
  const currentPage = loading ? page : result.page;
  const totalPages = Math.max(1, Math.ceil((result?.total ?? 0) / pageSize));
  const atFirstPage = loading || currentPage <= 1 || search !== appliedSearch;
  const atLastPage = loading || currentPage >= totalPages || search !== appliedSearch;
  const resultCount = totalCount > 0
    ? `${numberFormat.format((currentPage - 1) * pageSize + 1)}–${numberFormat.format(Math.min(currentPage * pageSize, totalCount))} dari ${numberFormat.format(totalCount)} arsip`
    : "0 arsip";

  useEffect(() => {
    const controller = new AbortController();
    // Only the server validates the opaque session flag. Remove the legacy PII copy.
    try { localStorage.removeItem("dpupkp_guest_info"); } catch { /* Storage may be disabled. */ }
    fetch("/api/public/guest-session", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        if (controller.signal.aborted) return;
        setGuestActive(Boolean(data.active));
        setShowGuestModal(!data.active);
      })
      .catch(() => { if (!controller.signal.aborted) setShowGuestModal(true); });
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
      try {
        const response = await fetch(listUrl, { signal });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || "Gagal memuat arsip publik.");
        }
        const data = await response.json();
        if (signal.aborted) return;
        setResult({ requestKey, projects: data.projects || [], total: data.pagination?.total || 0, page: data.pagination?.page ?? page });
      } catch (err) {
        if (!signal.aborted) {
          setResult({
            requestKey, projects: [], total: 0, page,
            error: err instanceof Error ? err.message : "Gagal memuat arsip publik.",
          });
        }
      }
    }
    void fetchProjects();
    return () => controller.abort();
  }, [listUrl, page, requestKey]);

  function clearSearch() {
    setSearchDraft({ query, value: "" });
    updateCatalogUrl({ search: "", page: "" });
    searchInput.current?.focus();
  }

  function clearFilters() {
    setSearchDraft({ query, value: "" });
    updateCatalogUrl({ search: "", tahun: "", division_id: "", page: "" });
    searchInput.current?.focus();
  }

  async function resetGuestSession() {
    setResettingGuest(true);
    setResetError("");
    try {
      const response = await fetch("/api/public/guest-session", { method: "DELETE" });
      if (!response.ok) throw new Error();
      setGuestActive(false);
      setShowGuestModal(true);
    } catch {
      setResetError("Buku tamu tidak dapat dibuka kembali. Coba lagi.");
    } finally {
      setResettingGuest(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-ink-deep selection:bg-cobalt selection:text-white">
      <header className="border-b border-hairline-soft bg-canvas">
        <nav aria-label="Navigasi utama" className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
          <Link href="/" aria-label="Beranda DPUPKP Kota Yogyakarta" className={`flex min-h-11 min-w-0 items-center gap-2 rounded-md text-sm font-semibold ${focusClass}`}>
            <Image src="/landing/logo_dpupkp.png" alt="" width={32} height={32} loading="eager" className="size-8 shrink-0 object-contain" />
            <span>DPUPKP Kota Yogyakarta</span>
          </Link>
          <Link href="/login" className={`flex min-h-11 shrink-0 items-center rounded-md px-1 text-sm font-semibold text-charcoal hover:text-cobalt-deep hover:underline hover:underline-offset-4 ${focusClass}`}>
            Login Pegawai
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-7 pb-12 sm:px-8 sm:pt-10">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">Katalog Arsip Publik</h1>
        <div role="search" aria-label="Pencarian katalog" className="mt-4 grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3 sm:mt-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-4">
          <div className="col-span-2 min-w-0 lg:col-span-1">
            <label htmlFor="catalog-search" className="mb-1.5 block text-sm font-semibold">Cari arsip</label>
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-steel" />
              <input
                id="catalog-search"
                ref={searchInput}
                type="text"
                aria-label="Cari arsip publik"
                enterKeyHint="search"
                value={search}
                onChange={(event) => setSearchDraft({ query, value: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing && search !== appliedSearch) {
                    updateCatalogUrl({ search, page: "" });
                  }
                }}
                placeholder="Nama proyek, kode, atau lokasi"
                className={`${controlClass} w-full pl-10 placeholder:text-steel ${search ? "pr-12" : "pr-3"}`}
              />
              {search && (
                <button
                  type="button"
                  aria-label="Hapus kata kunci"
                  onClick={clearSearch}
                  className={`absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-charcoal hover:bg-surface-soft ${focusClass}`}
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              )}
            </div>
          </div>

          <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
            Tahun anggaran
            <select
              value={selectedTahun}
              onChange={(event) => updateCatalogUrl({ tahun: event.target.value, search, page: "" })}
              className={`${controlClass} w-full font-normal`}
            >
              <option value="">Semua tahun</option>
              {TAHUN_ANGGARAN_OPTIONS.map((year) => <option key={year}>{year}</option>)}
            </select>
          </label>
          <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
            Bidang / UPT
            <select
              value={selectedDivision}
              onChange={(event) => updateCatalogUrl({ division_id: event.target.value, search, page: "" })}
              className={`${controlClass} w-full truncate font-normal`}
            >
              <option value="">Semua bidang</option>
              {DPUPKP_DIVISIONS.map(({ id, name, code }) => <option key={id} value={id}>[{code}] {name}</option>)}
            </select>
          </label>
        </div>

        <section aria-labelledby="catalog-results-title" className="mt-7 sm:mt-9">
          <div className="mb-3 flex min-h-12 items-center justify-between gap-2">
            <div>
              <h2 id="catalog-results-title" className="text-lg font-semibold tracking-tight sm:text-xl">Daftar arsip</h2>
              <p role="status" aria-atomic="true" className="text-sm text-steel">
                {loading ? "Memuat arsip…" : error ? "Daftar arsip gagal dimuat." : resultCount}
              </p>
            </div>
            {!loading && !error && projects.length > 0 && <CatalogExport filters={filters} />}
          </div>

          <div aria-busy={loading} className="rounded-xl border border-hairline-soft bg-canvas">
            {loading ? (
              <div aria-hidden="true" className="min-h-32 divide-y divide-hairline-soft">
                <div className="h-11 rounded-t-xl bg-surface-soft" />
                {[1, 2, 3].map((row) => (
                  <div key={row} className="grid h-14 grid-cols-[2fr_1fr] items-center gap-4 px-3 sm:grid-cols-[5fr_1fr_1fr_3fr] sm:px-5">
                    <span className="h-3 max-w-48 rounded bg-surface-soft" />
                    <span className="h-3 max-w-20 rounded bg-surface-soft" />
                    <span className="hidden h-3 max-w-12 rounded bg-surface-soft sm:block" />
                    <span className="hidden h-3 max-w-36 rounded bg-surface-soft sm:block" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="px-4 py-8 text-center sm:px-6">
                <p className="text-sm text-red-800">{error}</p>
                <button type="button" onClick={() => setReloadCount((count) => count + 1)} className={`mt-2 min-h-11 rounded-md px-3 text-sm font-semibold text-cobalt-deep underline underline-offset-4 ${focusClass}`}>
                  Coba muat ulang
                </button>
              </div>
            ) : projects.length === 0 ? (
              <div className="px-4 py-8 text-center sm:px-6">
                <h3 className="font-semibold">Tidak ada arsip ditemukan</h3>
                {filters.size > 0 ? (
                  <>
                    <p className="mt-1 text-sm text-charcoal">Coba kata kunci lain atau tampilkan semua arsip.</p>
                    <button type="button" onClick={clearFilters} className={`mt-2 min-h-11 rounded-md border border-hairline bg-canvas px-3 text-sm font-semibold text-cobalt-deep hover:bg-surface-soft ${focusClass}`}>
                      Bersihkan filter
                    </button>
                  </>
                ) : <p className="mt-1 text-sm text-charcoal">Belum ada arsip di katalog publik.</p>}
              </div>
            ) : (
              <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm">
                <caption className="sr-only">Daftar arsip publik. Pilih nama proyek untuk melihat rincian dan status dokumen.</caption>
                <thead className="bg-surface-soft text-charcoal">
                  <tr>
                    <th scope="col" className="w-[67%] rounded-tl-xl px-3 py-3 font-semibold sm:w-[42%] sm:px-5">Nama proyek</th>
                    <th scope="col" className="rounded-tr-xl px-2 py-3 font-semibold sm:w-[17%] sm:rounded-tr-none sm:px-4">Registrasi arsip</th>
                    <th scope="col" className="hidden w-[11%] px-3 py-3 font-semibold sm:table-cell">Tahun</th>
                    <th scope="col" className="hidden w-[30%] rounded-tr-xl px-3 py-3 font-semibold sm:table-cell">Bidang / UPT</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((item) => (
                    <tr key={item.id} className="hover:bg-background">
                      <th scope="row" className="border-t border-hairline-soft px-3 py-1 text-left align-middle font-normal sm:px-5">
                        <button
                          type="button"
                          aria-haspopup="dialog"
                          onClick={() => setProject(item)}
                          className={`block min-h-11 w-full rounded py-2 text-left font-semibold wrap-anywhere text-cobalt-deep hover:underline hover:underline-offset-4 ${focusClass}`}
                        >
                          {item.nama_proyek}
                          <span className="mt-0.5 block text-sm font-normal text-charcoal sm:hidden">
                            <span className="sr-only">, tahun </span>{item.tahun}
                            {item.division_code && <> <span aria-hidden="true">·</span> <span className="sr-only">bidang </span>{item.division_code}</>}
                          </span>
                        </button>
                      </th>
                      <td className="border-t border-hairline-soft px-2 py-2 text-sm wrap-anywhere text-charcoal sm:px-4">
                        <span className="font-mono">{item.kode_arsip}</span>
                        {item.kode_klasifikasi_arsip && (
                          <span className="mt-1 block text-xs text-steel">Klasifikasi <span className="font-mono">{item.kode_klasifikasi_arsip}</span></span>
                        )}
                      </td>
                      <td className="hidden border-t border-hairline-soft px-3 py-2 text-charcoal tabular-nums sm:table-cell">{item.tahun}</td>
                      <td className="hidden border-t border-hairline-soft px-3 py-2 wrap-anywhere text-charcoal sm:table-cell">{item.division_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {!error && Boolean(result?.projects.length) && (
            <nav aria-label="Halaman hasil arsip" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <label className="flex items-center gap-2 text-charcoal">
                <span>Per halaman</span>
                <select
                  aria-label="Jumlah arsip per halaman"
                  value={pageSize}
                  onChange={(event) => updateCatalogUrl({ limit: event.target.value, search, page: "" })}
                  className={controlClass}
                >
                  {PAGE_SIZES.map((size) => <option key={size}>{size}</option>)}
                </select>
              </label>
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Halaman sebelumnya"
                    aria-disabled={atFirstPage}
                    onClick={() => { if (!atFirstPage) updateCatalogUrl({ page: currentPage > 2 ? String(currentPage - 1) : "" }); }}
                    className={`grid size-11 place-items-center rounded-md border border-hairline bg-canvas hover:bg-surface-soft aria-disabled:opacity-45 ${focusClass}`}
                  >
                    <ChevronLeft aria-hidden="true" className="size-4" />
                  </button>
                  <span className="font-medium text-charcoal tabular-nums">{currentPage} / {totalPages}</span>
                  <button
                    type="button"
                    aria-label="Halaman berikutnya"
                    aria-disabled={atLastPage}
                    onClick={() => { if (!atLastPage) updateCatalogUrl({ page: String(currentPage + 1) }); }}
                    className={`grid size-11 place-items-center rounded-md border border-hairline bg-canvas hover:bg-surface-soft aria-disabled:opacity-45 ${focusClass}`}
                  >
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </button>
                </div>
              )}
            </nav>
          )}
        </section>
      </main>

      {showGuestModal && (
        <GuestBookDialog
          onComplete={() => {
            setGuestActive(true);
            setShowGuestModal(false);
            requestAnimationFrame(() => searchInput.current?.focus({ preventScroll: true }));
          }}
          onDismiss={() => router.replace("/")}
        />
      )}
      {project && <ProjectDetailDialog project={project} onDismiss={() => setProject(null)} />}

      <footer className="border-t border-hairline-soft bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-5 px-4 py-3 text-sm text-steel sm:px-8">
          <p>© {new Date().getFullYear()} DPUPKP Kota Yogyakarta</p>
          {guestActive && (
            <button type="button" disabled={resettingGuest} onClick={resetGuestSession} className={`min-h-11 rounded-md font-medium text-charcoal underline underline-offset-4 hover:text-cobalt-deep disabled:opacity-60 ${focusClass}`}>
              Isi ulang buku tamu
            </button>
          )}
          {resetError && <p role="alert" className="w-full text-red-800">{resetError}</p>}
        </div>
      </footer>
    </div>
  );
}

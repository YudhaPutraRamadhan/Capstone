"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import PageHeader from "@/components/dashboard/PageHeader";
import ArchiveClassificationField from "@/components/dashboard/ArchiveClassificationField";
import { useUser } from "@/lib/UserContext";
import { canArchive, isArchiveAdministrator } from "@/lib/archive-authorization";
import { ARCHIVE_VERSION_CONFLICT, ARCHIVE_CONFLICT_MESSAGE } from "@/lib/archive-version";
import {
  formatRupiah,
  parseRupiah,
  validateKodeArsip,
  validateProjectText,
  validateNilaiProyek,
  validateUploadedFile,
  getAllowedExtensionsForDocType,
  TAHUN_ANGGARAN_OPTIONS,
} from "@/lib/utils";
import type { Division, ProjectDataWithDivision } from "@/types";
import {
  ArrowLeft,
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  X,
  Building2,
  Calendar,
  FileCheck,
  Save,
  Loader2,
  Info,
  Edit3,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";

interface FileState {
  spk: File | null;
  spmk: File | null;
  ba: File | null;
  spektek: File | null;
  rab: File | null;
  asb_drawing: File | null;
}

interface ExistingFiles {
  spk: string | null;
  spmk: string | null;
  ba: string | null;
  spektek: string | null;
  rab: string | null;
  asb_drawing: string | null;
}

export default function EditProyekPage() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  const { user } = useUser();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (errorMessage) errorRef.current?.focus(); }, [errorMessage]);
  const [uploadProgress, setUploadProgress] = useState<string>("");
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [unauthorized, setUnauthorized] = useState(false);
  // Menandai bahwa data proyek berhasil dimuat dari server. Until flag ini
  // bernilai true, form tidak boleh dikirim karena lampiran dokumen yang
  // ada di server berisiko terhapus.
  const [dataLoaded, setDataLoaded] = useState(false);
  const [projectVersion, setProjectVersion] = useState<number | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    kode_arsip: "",
    kode_klasifikasi_arsip: "",
    tahun: new Date().getFullYear(),
    division_id: "",
    program: "",
    kegiatan: "",
    sub_kegiatan: "",
    lokasi: "",
    nilai_proyek: "",
    nama_proyek: "",
    deskripsi_singkat: "",
  });

  // Existing file paths from server
  const [existingFiles, setExistingFiles] = useState<ExistingFiles>({
    spk: null,
    spmk: null,
    ba: null,
    spektek: null,
    rab: null,
    asb_drawing: null,
  });

  // Newly selected files to replace existing
  const [newFiles, setNewFiles] = useState<FileState>({
    spk: null,
    spmk: null,
    ba: null,
    spektek: null,
    rab: null,
    asb_drawing: null,
  });

  // Dokumen yang sudah tersimpan di server dan sengaja dilepas oleh pengguna
  // Track touched fields for UX validation feedback
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const markTouched = (fieldName: string) => {
    setTouched((prev) => ({ ...prev, [fieldName]: true }));
  };

    const [removedFiles, setRemovedFiles] = useState<Record<keyof FileState, boolean>>({
    spk: false,
    spmk: false,
    ba: false,
    spektek: false,
    rab: false,
    asb_drawing: false,
  });

  // Load project data and divisions
  useEffect(() => {
    if (!id) return;

    async function loadData() {
      try {
        setLoading(true);
        setDataLoaded(false);
        setProjectVersion(null);
        setErrorMessage(null);

        // Fetch divisions
        const divRes = await fetch("/api/divisions");
        if (divRes.ok) {
          const divData = await divRes.json();
          const list: Division[] = Array.isArray(divData) ? divData : divData.divisions || [];
          setDivisions(list);
        }

        // Fetch project
        const projRes = await fetch(`/api/projects/${id}`, { cache: "no-store" });
        if (!projRes.ok) {
          throw new Error("Data arsip proyek tidak ditemukan.");
        }
        const projData = await projRes.json();
        const project: ProjectDataWithDivision = projData.project || projData;

        // RBAC validation — fail-closed.
        // Bila sesi pengguna belum diketahui, hentikan pemuatan (tidak
        // menampilkan form edit) alih-alih membiarkan form terbuka.
        if (!user) {
          setUnauthorized(true);
          setLoading(false);
          return;
        }

        if (!canArchive(user, "edit", project)) {
          setUnauthorized(true);
          setLoading(false);
          return;
        }

        // Tandai data berhasil dimuat. Tanpa penanda ini, form edit tetap
        // bisa terkirim dengan lampiran dokumen kosong sehingga seluruh
        // lampiran proyek terhapus.
        if (!Number.isInteger(project.version) || project.version < 1) {
          throw new Error("Data belum siap disunting. Muat ulang atau hubungi administrator.");
        }
        setProjectVersion(project.version);
        setDataLoaded(true);

        // Populate fields
        setFormData({
          kode_arsip: project.kode_arsip || "",
          kode_klasifikasi_arsip: project.kode_klasifikasi_arsip ?? "",
          tahun: project.tahun || new Date().getFullYear(),
          division_id: String(project.division_id || ""),
          program: project.program || "",
          kegiatan: project.kegiatan || "",
          sub_kegiatan: project.sub_kegiatan || "",
          lokasi: project.lokasi || "",
          nilai_proyek: project.nilai_proyek ? String(project.nilai_proyek) : "",
          nama_proyek: project.nama_proyek || "",
          deskripsi_singkat: project.deskripsi_singkat || "",
        });

        setExistingFiles({
          spk: project.file_spk,
          spmk: project.file_spmk,
          ba: project.file_ba,
          spektek: project.file_spektek,
          rab: project.file_rab,
          asb_drawing: project.file_asb_drawing,
        });
      } catch (err: unknown) {
        console.error("Gagal memuat data edit:", err);
        if (err instanceof Error) {
          setErrorMessage(err.message);
        } else {
          setErrorMessage("Gagal memuat data arsip proyek.");
        }
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [id, user]);

  // Handle text inputs
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    if (name === "kode_arsip") {
      setFormData((prev) => ({
        ...prev,
        kode_arsip: value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 10),
      }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Handle Nilai Proyek input
  const handleNilaiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const numeric = parseRupiah(rawVal);
    setFormData((prev) => ({
      ...prev,
      nilai_proyek: numeric > 0 ? numeric.toString() : "",
    }));
  };

  // Handle new file selection with strict client validation
  const handleNewFileChange = (field: keyof FileState, file: File | null) => {
    if (!file) {
      setNewFiles((prev) => ({ ...prev, [field]: null }));
      return;
    }

    const check = validateUploadedFile(file, String(field));
    if (!check.valid) {
      setErrorMessage(check.message);
      return;
    }

    setErrorMessage(null);
    setNewFiles((prev) => ({ ...prev, [field]: file }));
    setRemovedFiles((prev) => ({ ...prev, [field]: false }));
  };

  // Handle pelepasan dokumen yang sudah tersimpan
  const handleRemoveExistingFile = (field: keyof FileState) => {
    setRemovedFiles((prev) => ({ ...prev, [field]: true }));
    setNewFiles((prev) => ({ ...prev, [field]: null }));
  };

  // Upload single file helper
  const uploadFile = async (file: File, docType?: string): Promise<{ path: string; receipt: string }> => {
    const body = new FormData();
    body.append("file", file);
    if (docType) body.append("doc_type", docType);

    const res = await fetch("/api/upload", {
      method: "POST",
      body,
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || `Gagal mengunggah ${file.name}`);
    }

    const data = await res.json();
    if (!data.filePath || !data.uploadReceipt) throw new Error("Tanda terima unggahan tidak tersedia. Coba unggah kembali.");
    return { path: data.filePath, receipt: data.uploadReceipt };
  };

  // Handle Submit PUT
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || conflict) return;
    setErrorMessage(null);

    // Guard: data proyek harus benar-benar berhasil dimuat. Tanpa guard ini,
    // lampiran dokumen di server akan terkirim sebagai `null` dan seluruh
    // berkas proyek terhapus.
    if (!dataLoaded || projectVersion === null) {
      setErrorMessage(
        "Data arsip belum berhasil dimuat. Silakan muat ulang halaman sebelum melakukan perubahan."
      );
      return;
    }

    // Validation
    const kodeCheck = validateKodeArsip(formData.kode_arsip);
    if (!kodeCheck.valid) {
      setErrorMessage(kodeCheck.message);
      return;
    }
    if (!formData.kode_arsip.trim()) {
      setErrorMessage("Kode Arsip wajib diisi.");
      return;
    }
    if (!formData.nama_proyek.trim()) {
      setErrorMessage("Nama Proyek wajib diisi.");
      return;
    }
    if (!formData.division_id) {
      setErrorMessage("Bidang / Divisi wajib dipilih.");
      return;
    }
    if (!formData.program.trim() || !formData.kegiatan.trim()) {
      setErrorMessage("Program dan Kegiatan wajib diisi.");
      return;
    }
    if (!formData.lokasi.trim()) {
      setErrorMessage("Lokasi proyek wajib diisi.");
      return;
    }
    if (!formData.nilai_proyek || Number(formData.nilai_proyek) <= 0) {
      setErrorMessage("Nilai proyek harus diisi dengan angka valid.");
      return;
    }

    // Validasi kelengkapan berkas mandatori (SPK, SPMK, Berita Acara)
    // untuk staf bidang. Super Admin dibebaskan untuk akomodasi arsip lama.
    if (!isSuperAdmin) {
      const missing: string[] = [];
      for (const key of ["spk", "spmk", "ba"] as const) {
        const hasNew = !!newFiles[key];
        const hasExisting = !!existingFiles[key] && !removedFiles[key];
        if (!hasNew && !hasExisting) {
          const label =
            key === "spk" ? "SPK" : key === "spmk" ? "SPMK" : "Berita Acara";
          missing.push(label);
        }
      }
      if (missing.length > 0) {
        setErrorMessage(
          `Berkas wajib belum tersedia: ${missing.join(", ")}. Harap pastikan ketiga dokumen tersebut tersimpan sebelum memperbarui data proyek.`
        );
        return;
      }
    }

    setSubmitting(true);

    try {
      // Avoid uploading replacements for a form already known to be stale.
      // The PUT still checks the revision atomically after uploads complete.
      const latestResponse = await fetch(`/api/projects/${id}`, { cache: "no-store" });
      if ([403, 404].includes(latestResponse.status)) {
        setConflict("Arsip ini sudah tidak tersedia untuk disunting. Isian Anda tetap dipertahankan; periksa data terbaru.");
        return;
      }
      if (!latestResponse.ok) throw new Error("Gagal memeriksa data terbaru. Coba kembali setelah koneksi pulih.");
      const latest: ProjectDataWithDivision = await latestResponse.json();
      if (latest.version !== projectVersion || !canArchive(user, "edit", latest)) {
        setConflict(ARCHIVE_CONFLICT_MESSAGE);
        return;
      }
      // 1. Process files: keep existing, or upload new replacement
      const uploadReceipts: Record<string, string> = {};
      const finalFiles: Record<string, string | null> = {
        file_spk: existingFiles.spk,
        file_spmk: existingFiles.spmk,
        file_ba: existingFiles.ba,
        file_spektek: existingFiles.spektek,
        file_rab: existingFiles.rab,
        file_asb_drawing: existingFiles.asb_drawing,
      };

      const fileMap: [keyof FileState, string][] = [
        ["spk", "file_spk"],
        ["spmk", "file_spmk"],
        ["ba", "file_ba"],
        ["spektek", "file_spektek"],
        ["rab", "file_rab"],
        ["asb_drawing", "file_asb_drawing"],
      ];

      // Dokumen yang pengguna minta dilepas dikirim sebagai `null` sehingga
      // tautan lampirannya dilepas dari basis data.
      for (const [stateKey, payloadKey] of fileMap) {
        if (removedFiles[stateKey]) {
          finalFiles[payloadKey] = null;
        }
      }

      for (const [stateKey, payloadKey] of fileMap) {
        const newFile = newFiles[stateKey];
        if (newFile) {
          setUploadProgress(`Mengunggah berkas pengganti ${newFile.name}...`);
          const uploaded = await uploadFile(newFile, stateKey);
          finalFiles[payloadKey] = uploaded.path;
          uploadReceipts[payloadKey] = uploaded.receipt;
        }
      }

      setUploadProgress("Menyimpan perubahan arsip proyek...");

      // 2. Submit PUT payload
      const payload = {
        version: projectVersion,
        kode_arsip: formData.kode_arsip.trim(),
        kode_klasifikasi_arsip: formData.kode_klasifikasi_arsip || undefined,
        tahun: Number(formData.tahun),
        division_id: Number(formData.division_id),
        program: formData.program.trim(),
        kegiatan: formData.kegiatan.trim(),
        sub_kegiatan: formData.sub_kegiatan.trim(),
        lokasi: formData.lokasi.trim(),
        nilai_proyek: Number(formData.nilai_proyek),
        nama_proyek: formData.nama_proyek.trim(),
        deskripsi_singkat: formData.deskripsi_singkat.trim(),
        ...finalFiles,
        uploadReceipts,
      };

      const res = await fetch(`/api/projects/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (err.code === ARCHIVE_VERSION_CONFLICT || [403, 404].includes(res.status)) {
          setConflict(err.error || ARCHIVE_CONFLICT_MESSAGE);
          return;
        }
        throw new Error(err.error || "Gagal memperbarui data proyek.");
      }

      // Success: redirect to project detail
      router.push(`/dashboard/${id}`);
    } catch (err: unknown) {
      console.error("Submit edit error:", err);
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Terjadi kesalahan yang tidak terduga saat memperbarui data.");
      }
    } finally {
      setSubmitting(false);
      setUploadProgress("");
    }
  };

  const isSuperAdmin = isArchiveAdministrator(user);

  // (selectedDivision tidak lagi dibutuhkan setelah kodeCheck dihapus)

  const namaCheck = validateProjectText("Nama Proyek", formData.nama_proyek, 8, true, 2);
  const lokasiCheck = validateProjectText("Lokasi Pelaksanaan", formData.lokasi, 4, true, 1);
  const programCheck = validateProjectText("Program", formData.program, 6, true, 2);
  const kegiatanCheck = validateProjectText("Kegiatan", formData.kegiatan, 6, true, 2);
  const subKegCheck = validateProjectText("Sub Kegiatan", formData.sub_kegiatan, 3, false, 1);
  const deskCheck = validateProjectText(
    "Deskripsi Singkat",
    formData.deskripsi_singkat,
    5,
    false,
    2
  );
  const nilaiCheck = validateNilaiProyek(formData.nilai_proyek);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] space-y-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-sm text-slate-600 font-medium">Memuat data arsip proyek...</p>
      </div>
    );
  }

  // Unauthorized page
  if (unauthorized) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 bg-white border border-red-200 rounded-2xl shadow-sm text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-full bg-red-50 text-red-600 flex items-center justify-center">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900">Akses Ditolak (RBAC)</h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Sebagai <strong className="text-slate-800">User Biasa</strong>, Anda hanya
            memiliki izin untuk mengubah arsip proyek yang berasal dari bidang/unit kerja
            Anda sendiri.
          </p>
        </div>
        <div className="flex justify-center gap-3">
          <Link
            href={`/dashboard/${id}`}
            className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            Kembali ke Detail
          </Link>
          <Link
            href="/dashboard"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition"
          >
            Ke Daftar Arsip
          </Link>
        </div>
      </div>
    );
  }

  // File definitions
  const fileFields: {
    key: keyof FileState;
    label: string;
    description: string;
    code: string;
  }[] = [
    {
      key: "spk",
      label: "Surat Perintah Kerja (SPK)",
      description: "Surat perjanjian kerja atau kontrak pelaksanaan",
      code: "SPK",
    },
    {
      key: "spmk",
      label: "Surat Perintah Mulai Kerja (SPMK)",
      description: "Surat resmi dimulainya pekerjaan di lapangan",
      code: "SPMK",
    },
    {
      key: "ba",
      label: "Berita Acara (BA)",
      description: "Berita Acara Serah Terima Pertama (PHO) / Akhir (FHO)",
      code: "BA",
    },
    {
      key: "spektek",
      label: "Spesifikasi Teknis (Spektek)",
      description: "Spesifikasi rincian teknis material dan metode",
      code: "SPEKTEK",
    },
    {
      key: "rab",
      label: "Rencana Anggaran Biaya (RAB)",
      description: "Rincian kalkulasi harga perkiraan sendiri / kontrak",
      code: "RAB",
    },
    {
      key: "asb_drawing",
      label: "As-Built Drawing",
      description: "Gambar terlaksana akhir setelah pekerjaan tuntas",
      code: "ASB",
    },
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <PageHeader
        title="Ubah Arsip Pekerjaan"
        icon={Edit3}
        description="Perbarui data pekerjaan atau lampiran arsip."
        actions={
          <Link href={`/dashboard/${id}`} className="dash-button">
            <ArrowLeft aria-hidden="true" className="size-4" /> Detail arsip
          </Link>
        }
      />

      {conflict && (
        <section role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-3">
          <h2 className="font-semibold text-amber-950">Arsip sudah berubah</h2>
          <p className="text-sm text-amber-950">{conflict}</p>
          <p className="text-sm text-amber-900">Isian dan pilihan berkas Anda tetap ada di formulir ini. Simpan salinannya jika diperlukan sebelum memuat ulang.</p>
          <div className="flex flex-wrap gap-3">
            <Link href={`/dashboard/${id}`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-amber-400 px-4 py-2 text-sm font-semibold text-amber-950">Lihat data terbaru</Link>
            <button type="button" onClick={() => {
              if (window.confirm("Muat data terbaru? Isian dan pilihan berkas pada formulir ini akan diganti. Pastikan perubahan yang masih diperlukan sudah Anda salin.")) window.location.reload();
            }} className="rounded-lg bg-amber-900 px-4 py-2 text-sm font-semibold text-white">Muat data terbaru</button>
          </div>
        </section>
      )}

      {errorMessage && (
        <div role="alert" tabIndex={-1} ref={errorRef} className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <p className="min-w-0 flex-1 wrap-anywhere">{errorMessage}</p>
          <button type="button" onClick={() => setErrorMessage(null)} aria-label="Tutup pesan kesalahan" className="dash-icon-button min-h-8 w-8 text-red-900">
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}

      {/* Main Edit Form */}
      <form onSubmit={handleSubmit} className="dash-archive-form space-y-5">
        {/* Section 1: Informasi Registrasi & Identitas */}
        <div className="dash-panel space-y-5 p-4 sm:p-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-soft text-cobalt-deep">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-ink-deep">
                Registrasi & Identitas Arsip
              </h2>
              <p className="text-sm text-steel">
                Nomor arsip, tahun anggaran, dan unit kerja.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="archive-edit-kode_arsip" className="dash-label mb-2">
                  Nomor Registrasi Arsip <span className="text-red-500">*</span>
                </label>
              </div>
              <input id="archive-edit-kode_arsip"
                type="text"
                name="kode_arsip"
                required
                value={formData.kode_arsip}
                onChange={handleChange}
                maxLength={10}
                placeholder="Contoh: 01-123456 atau BM-001"
                className="dash-field font-mono uppercase"
              />
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                <span>Nomor registrasi unik, maksimal 10 karakter.</span>
                <span className="font-mono text-slate-400">{formData.kode_arsip.length}/10</span>
              </div>
            </div>

            {/* Tahun Anggaran */}
            <div>
              <label htmlFor="archive-edit-tahun" className="dash-label mb-2">
                Tahun Anggaran <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <select id="archive-edit-tahun"
                  name="tahun"
                  required
                  value={formData.tahun}
                  onChange={handleChange}
                  className="dash-field"
                >
                  {TAHUN_ANGGARAN_OPTIONS.map((th) => (
                    <option key={th} value={th}>
                      Tahun {th} {Number(th) === new Date().getFullYear() ? "(Tahun Berjalan)" : ""}
                    </option>
                  ))}
                </select>
                <Calendar className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
              </div>
            </div>

            {/* Bidang / Divisi */}
            <div>
              <label htmlFor="archive-edit-division_id" className="dash-label mb-2">
                Bidang / Unit Kerja <span className="text-red-500">*</span>
              </label>
              <select id="archive-edit-division_id"
                name="division_id"
                required
                disabled={!isSuperAdmin}
                value={formData.division_id}
                onChange={handleChange}
                className="dash-field"
              >
                <option value="">-- Pilih Bidang / Divisi --</option>
                {divisions.map((div) => (
                  <option key={div.id} value={div.id}>
                    {div.division_name} ({div.code})
                  </option>
                ))}
              </select>
              {!isSuperAdmin && (
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Hanya Super Admin yang dapat memindahkan bidang arsip
                </span>
              )}
            </div>
            <ArchiveClassificationField
              value={formData.kode_klasifikasi_arsip}
              onChange={(code) => setFormData((prev) => ({ ...prev, kode_klasifikasi_arsip: code }))}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            {/* Nama Pekerjaan */}
            <div className="md:col-span-2">
              <label htmlFor="archive-edit-nama_proyek" className="dash-label mb-2">
                Nama Pekerjaan <span className="text-red-500">*</span>
              </label>
              <input id="archive-edit-nama_proyek"
                type="text"
                name="nama_proyek"
                required
                value={formData.nama_proyek}
                onChange={handleChange}
                onBlur={() => markTouched("nama_proyek")}
                placeholder="Contoh: Peningkatan Struktur Aspal dan Trotoar Jalan Malioboro Tahap III"
                className={`dash-field ${
                  formData.nama_proyek.trim()
                    ? namaCheck.valid
                      ? "border-emerald-500 focus:ring-emerald-500"
                      : "border-rose-500 focus:ring-rose-500"
                    : touched.nama_proyek
                    ? "border-rose-500 focus:ring-rose-500"
                    : "border-slate-300 focus:ring-blue-500"
                }`}
              />
              <div className="mt-1.5">
                {formData.nama_proyek.trim() && !namaCheck.valid && (
                  <span className="text-xs text-rose-600 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> {namaCheck.message}
                  </span>
                )}
              </div>
            </div>

            {/* Nilai Proyek */}
            <div>
              <label htmlFor="archive-edit-nilai_proyek" className="dash-label mb-2">
                Nilai Proyek (Rupiah) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-sm font-semibold text-slate-500">
                  Rp
                </span>
                <input id="archive-edit-nilai_proyek" inputMode="numeric"
                  type="text"
                  required
                  value={
                    formData.nilai_proyek
                      ? Number(formData.nilai_proyek).toLocaleString("id-ID")
                      : ""
                  }
                  onChange={handleNilaiChange}
                  onBlur={() => markTouched("nilai_proyek")}
                  placeholder="0"
                  className={`dash-field ps-11 ${
                    formData.nilai_proyek
                      ? nilaiCheck.valid
                        ? "border-emerald-500 focus:ring-emerald-500"
                        : "border-rose-500 focus:ring-rose-500"
                      : touched.nilai_proyek
                      ? "border-rose-500 focus:ring-rose-500"
                      : "border-slate-300 focus:ring-blue-500"
                  }`}
                />
              </div>
              <div className="mt-1.5">
                {formData.nilai_proyek ? (
                  nilaiCheck.valid ? (
                    <span className="text-xs text-blue-600 font-medium block">
                      {formatRupiah(Number(formData.nilai_proyek))}
                    </span>
                  ) : (
                    <span className="text-xs text-rose-600 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" /> {nilaiCheck.message}
                    </span>
                  )
                ) : null}
              </div>
            </div>

            {/* Lokasi */}
            <div>
              <label htmlFor="archive-edit-lokasi" className="dash-label mb-2">
                Lokasi Pelaksanaan <span className="text-red-500">*</span>
              </label>
              <input id="archive-edit-lokasi"
                type="text"
                name="lokasi"
                required
                value={formData.lokasi}
                onChange={handleChange}
                onBlur={() => markTouched("lokasi")}
                placeholder="Contoh: Kawasan Malioboro, Kemantren Gedongtengen"
                className={`dash-field ${
                  formData.lokasi.trim()
                    ? lokasiCheck.valid
                      ? "border-emerald-500 focus:ring-emerald-500"
                      : "border-rose-500 focus:ring-rose-500"
                    : touched.lokasi
                    ? "border-rose-500 focus:ring-rose-500"
                    : "border-slate-300 focus:ring-blue-500"
                }`}
              />
              <div className="mt-1.5">
                {formData.lokasi.trim() && !lokasiCheck.valid && (
                  <span className="text-xs text-rose-600 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> {lokasiCheck.message}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Klasifikasi Anggaran & Program */}
        <div className="dash-panel space-y-5 p-4 sm:p-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-ink-deep">
                Klasifikasi Program & Kegiatan
              </h2>
              <p className="text-sm text-steel">
                Nomenklatur program, kegiatan, dan uraian teknis sesuai DPA dinas
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Program */}
            <div>
              <label htmlFor="archive-edit-program" className="dash-label mb-2">
                Program <span className="text-red-500">*</span>
              </label>
              <input id="archive-edit-program"
                type="text"
                name="program"
                required
                value={formData.program}
                onChange={handleChange}
                onBlur={() => markTouched("program")}
                className={`dash-field ${
                  formData.program.trim()
                    ? programCheck.valid
                      ? "border-emerald-500 focus:ring-emerald-500"
                      : "border-rose-500 focus:ring-rose-500"
                    : touched.program
                    ? "border-rose-500 focus:ring-rose-500"
                    : "border-slate-300 focus:ring-blue-500"
                }`}
              />
              <div className="mt-1.5">
                {formData.program.trim() && !programCheck.valid && (
                  <span className="text-xs text-rose-600 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> {programCheck.message}
                  </span>
                )}
              </div>
            </div>

            {/* Kegiatan */}
            <div>
              <label htmlFor="archive-edit-kegiatan" className="dash-label mb-2">
                Kegiatan <span className="text-red-500">*</span>
              </label>
              <input id="archive-edit-kegiatan"
                type="text"
                name="kegiatan"
                required
                value={formData.kegiatan}
                onChange={handleChange}
                onBlur={() => markTouched("kegiatan")}
                className={`dash-field ${
                  formData.kegiatan.trim()
                    ? kegiatanCheck.valid
                      ? "border-emerald-500 focus:ring-emerald-500"
                      : "border-rose-500 focus:ring-rose-500"
                    : touched.kegiatan
                    ? "border-rose-500 focus:ring-rose-500"
                    : "border-slate-300 focus:ring-blue-500"
                }`}
              />
              <div className="mt-1.5">
                {formData.kegiatan.trim() && !kegiatanCheck.valid && (
                  <span className="text-xs text-rose-600 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> {kegiatanCheck.message}
                  </span>
                )}
              </div>
            </div>

            {/* Sub Kegiatan */}
            <div>
              <label htmlFor="archive-edit-sub_kegiatan" className="dash-label mb-2">
                Sub Kegiatan
              </label>
              <input id="archive-edit-sub_kegiatan"
                type="text"
                name="sub_kegiatan"
                value={formData.sub_kegiatan}
                onChange={handleChange}
                onBlur={() => markTouched("sub_kegiatan")}
                className={`dash-field ${
                  formData.sub_kegiatan.trim()
                    ? subKegCheck.valid
                      ? "border-emerald-500 focus:ring-emerald-500"
                      : "border-rose-500 focus:ring-rose-500"
                    : "border-slate-300 focus:ring-blue-500"
                }`}
              />
              <div className="mt-1.5">
                {formData.sub_kegiatan.trim() && !subKegCheck.valid && (
                  <span className="text-xs text-rose-600 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> {subKegCheck.message}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Deskripsi Singkat */}
          <div>
            <label htmlFor="archive-edit-deskripsi_singkat" className="dash-label mb-2">
              Deskripsi Singkat / Ruang Lingkup Pekerjaan
            </label>
            <textarea id="archive-edit-deskripsi_singkat"
              name="deskripsi_singkat"
              rows={3}
              value={formData.deskripsi_singkat}
              onChange={handleChange}
              onBlur={() => markTouched("deskripsi_singkat")}
              className={`dash-field resize-y ${
                formData.deskripsi_singkat.trim()
                  ? deskCheck.valid
                    ? "border-emerald-500 focus:ring-emerald-500"
                    : "border-rose-500 focus:ring-rose-500"
                  : "border-slate-300 focus:ring-blue-500"
              }`}
            />
            <div className="mt-1.5">
              {formData.deskripsi_singkat.trim() && !deskCheck.valid && (
                <span className="text-xs text-rose-600 flex items-center gap-1 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" /> {deskCheck.message}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Section 3: Berkas Dokumen Kontrak & Teknis */}
        <div className="dash-panel space-y-5 p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-2">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-50 text-indigo-700 rounded-lg">
                <FileCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-ink-deep">
                Berkas Dokumen Kontrak & Teknis
                </h2>
                <p className="text-sm text-steel">
                  Format berkas: PDF, DOCX, XLSX, DWG. Batas maksimal 1 GiB per berkas.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-sm text-steel bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200 w-fit">
              <Info className="w-3.5 h-3.5 text-blue-500" />
              <span>Pilih file baru hanya bila ingin mengganti berkas tersimpan</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {fileFields.map((field) => {
              const currentExisting = existingFiles[field.key];
              const newlySelected = newFiles[field.key];
              const existingFileName = currentExisting ? currentExisting.split("/").pop() : null;
              const isRemoved = removedFiles[field.key];

              return (
                <div
                  key={field.key}
                  className={`border rounded-xl p-4 transition-all ${
                    newlySelected
                      ? "bg-amber-50/40 border-amber-300"
                      : isRemoved
                      ? "bg-red-50/40 border-red-300"
                      : currentExisting
                      ? "bg-blue-50/20 border-slate-200"
                      : "bg-slate-50/50 border-dashed border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-slate-200 text-slate-700 uppercase">
                          {field.code}
                        </span>
                        <h3 className="text-sm font-semibold text-slate-800">
                          {field.label}
                        </h3>
                      </div>
                      <p className="text-sm text-steel mt-1">{field.description}</p>
                    </div>

                    {newlySelected ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                        <RefreshCw className="w-3 h-3" />
                        Akan Diganti
                      </span>
                    ) : isRemoved ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                        <Trash2 className="w-3 h-3" />
                        Akan Dilepas
                      </span>
                    ) : currentExisting ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Tersimpan
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-400 bg-slate-200/60 px-2 py-0.5 rounded-full">
                        Kosong
                      </span>
                    )}
                  </div>

                  {/* Status / Replacement Preview */}
                  <div className="mt-3 space-y-2">
                    {/* Existing file info */}
                    {currentExisting && !newlySelected && (
                      <div
                        className={`flex items-center justify-between p-2 rounded-lg text-xs ${
                          isRemoved
                            ? "bg-red-50 border border-red-200"
                            : "bg-slate-100/70"
                        }`}
                      >
                        <div
                          className={`flex items-center gap-1.5 truncate font-mono ${
                            isRemoved ? "text-red-700 line-through" : "text-slate-700"
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5 flex-shrink-0" />
                          <span className="truncate">{existingFileName}</span>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0 ml-2">
                          <a
                            href={currentExisting}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-600 hover:text-blue-800 font-medium"
                          >
                            Lihat
                          </a>
                          <button
                            type="button"
                            onClick={() => handleRemoveExistingFile(field.key)}
                            className="text-red-600 hover:text-red-800 font-medium inline-flex items-center gap-1 cursor-pointer"
                            title="Lepas lampiran dokumen ini dari arsip"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Lepas
                          </button>
                        </div>
                      </div>
                    )}

                    {/* New replacement file preview */}
                    {newlySelected && (
                      <div className="flex items-center justify-between p-2 bg-amber-100/60 border border-amber-200 rounded-lg text-xs">
                        <div className="flex items-center gap-1.5 truncate text-amber-900 font-medium">
                          <Upload className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                          <span className="truncate">{newlySelected.name}</span>
                          <span className="text-[10px] text-amber-700">
                            ({(newlySelected.size / 1024).toFixed(1)} KB)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleNewFileChange(field.key, null)}
                          className="text-slate-500 hover:text-red-600 ml-2 p-1 cursor-pointer"
                          title="Batal ganti"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Selector button */}
                    {!newlySelected && (
                      <label className="dash-upload mt-3">
                        <Upload className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {currentExisting ? "Ganti Berkas Ini" : `Unggah Dokumen ${field.code}`}
                        </span>
                        <input
                          type="file"
                          className="sr-only"
                          accept={getAllowedExtensionsForDocType(field.key).join(",")}
                          onChange={(e) => {
                            const file = e.target.files?.[0] || null;
                            handleNewFileChange(field.key, file);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200">
          <Link
            href={`/dashboard/${id}`}
            className="dash-button w-full sm:w-auto"
          >
            Batal
          </Link>

          <div className="w-full sm:w-auto flex items-center gap-3">
            {uploadProgress && (
              <span className="text-xs text-blue-600 font-medium animate-pulse">
                {uploadProgress}
              </span>
            )}
            <button
              type="submit"
              disabled={submitting || !dataLoaded || conflict !== null}
              className="dash-primary w-full sm:w-auto"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan Perubahan...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Simpan Perubahan</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

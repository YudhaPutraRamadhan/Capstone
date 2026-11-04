"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useUser } from "@/lib/UserContext";
import { formatRupiah, parseRupiah, validateKodeArsip, TAHUN_ANGGARAN_OPTIONS } from "@/lib/utils";
import type { Division } from "@/types";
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
  FolderPlus,
} from "lucide-react";

interface UploadedFilesState {
  spk: File | null;
  spmk: File | null;
  ba: File | null;
  spektek: File | null;
  rab: File | null;
  asb_drawing: File | null;
}

export default function TambahProyekPage() {
  const router = useRouter();
  const { user } = useUser();

  const [divisions, setDivisions] = useState<Division[]>([]);
  const [loadingDivisions, setLoadingDivisions] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<string>("");

  // Form state
  const [formData, setFormData] = useState({
    kode_arsip: "",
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

  // Selected files
  const [files, setFiles] = useState<UploadedFilesState>({
    spk: null,
    spmk: null,
    ba: null,
    spektek: null,
    rab: null,
    asb_drawing: null,
  });

  // Fetch divisions
  useEffect(() => {
    async function loadDivisions() {
      try {
        const res = await fetch("/api/divisions");
        if (res.ok) {
          const data = await res.json();
          const list: Division[] = Array.isArray(data) ? data : data.divisions || [];
          setDivisions(list);
        }
      } catch (err) {
        console.error("Gagal memuat data bidang/divisi:", err);
      } finally {
        setLoadingDivisions(false);
      }
    }
    loadDivisions();
  }, []);

  // Set default division based on user role
  useEffect(() => {
    if (user && user.role_id !== 1 && user.division_id) {
      queueMicrotask(() => {
        setFormData((prev) => ({
          ...prev,
          division_id: String(user.division_id),
        }));
      });
    }
  }, [user]);

  // Handle text inputs
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Handle Rupiah formatted input
  const handleNilaiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const numeric = parseRupiah(rawVal);
    setFormData((prev) => ({
      ...prev,
      nilai_proyek: numeric > 0 ? numeric.toString() : "",
    }));
  };

  // Handle file selection
  const handleFileChange = (field: keyof UploadedFilesState, file: File | null) => {
    setFiles((prev) => ({ ...prev, [field]: file }));
  };

  // Upload single file helper
  const uploadFile = async (file: File): Promise<string> => {
    const body = new FormData();
    body.append("file", file);

    const res = await fetch("/api/upload", {
      method: "POST",
      body,
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || `Gagal mengunggah ${file.name}`);
    }

    const data = await res.json();
    return data.filePath || data.url || data.path || data.file_path || "";
  };

  // Handle form submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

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

    setSubmitting(true);

    try {
      // 1. Upload files if any
      const uploadedPaths: Record<string, string | null> = {
        file_spk: null,
        file_spmk: null,
        file_ba: null,
        file_spektek: null,
        file_rab: null,
        file_asb_drawing: null,
      };

      const fileEntries: [keyof UploadedFilesState, string][] = [
        ["spk", "file_spk"],
        ["spmk", "file_spmk"],
        ["ba", "file_ba"],
        ["spektek", "file_spektek"],
        ["rab", "file_rab"],
        ["asb_drawing", "file_asb_drawing"],
      ];

      for (const [stateKey, payloadKey] of fileEntries) {
        const file = files[stateKey];
        if (file) {
          setUploadProgress(`Mengunggah berkas ${file.name}...`);
          const path = await uploadFile(file);
          uploadedPaths[payloadKey] = path;
        }
      }

      setUploadProgress("Menyimpan data arsip proyek...");

      // 2. Submit project payload
      const payload = {
        kode_arsip: formData.kode_arsip.trim(),
        tahun: Number(formData.tahun),
        division_id: Number(formData.division_id),
        program: formData.program.trim(),
        kegiatan: formData.kegiatan.trim(),
        sub_kegiatan: formData.sub_kegiatan.trim(),
        lokasi: formData.lokasi.trim(),
        nilai_proyek: Number(formData.nilai_proyek),
        nama_proyek: formData.nama_proyek.trim(),
        deskripsi_singkat: formData.deskripsi_singkat.trim(),
        ...uploadedPaths,
      };

      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Gagal menyimpan data proyek.");
      }

      // Success: redirect to dashboard
      router.push("/dashboard");
    } catch (err: unknown) {
      console.error("Submit error:", err);
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Terjadi kesalahan yang tidak terduga saat menyimpan data.");
      }
    } finally {
      setSubmitting(false);
      setUploadProgress("");
    }
  };

  const isSuperAdmin = user?.role_id === 1;

  // File field config
  const fileFields: {
    key: keyof UploadedFilesState;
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
      description: "Rincian kalkulasi harga perkiraan sendiri / kontrak (XLS/PDF)",
      code: "RAB",
    },
    {
      key: "asb_drawing",
      label: "As-Built Drawing",
      description: "Gambar terlaksana akhir setelah pekerjaan tuntas (DWG/PDF)",
      code: "ASB",
    },
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#dee3e9]">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#5d6c7b] mb-1.5 font-medium">
            <Link
              href="/dashboard"
              className="hover:text-[#0064e0] transition flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Arsip
            </Link>
            <span>/</span>
            <span className="text-[#0a1317] font-bold">Tambah Arsip Baru</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0a1317] flex items-center gap-2 tracking-tight">
            <FolderPlus className="w-6 h-6 text-[#0064e0]" />
            Tambah Arsip Proyek Baru
          </h1>
          <p className="text-xs text-[#5d6c7b] mt-1">
            Isi formulir identitas proyek strategis dan lampirkan berkas kontrak ke repositori digital DPUPKP.
          </p>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2 border border-[#dee3e9] rounded-full text-xs font-bold text-[#444950] bg-white hover:bg-[#f1f4f7] transition w-fit"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Batal
        </Link>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 flex items-start gap-3 shadow-sm animate-fade-in">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
          <div className="flex-1">
            <h4 className="text-sm font-semibold text-red-800">Gagal Menyimpan</h4>
            <p className="text-sm text-red-700 mt-0.5">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-red-400 hover:text-red-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Form */}
      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Section 1: Informasi Registrasi & Identitas */}
        <div className="bg-white rounded-[24px] border border-[#dee3e9] shadow-[0_1px_3px_rgba(20,22,26,0.04)] p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-[#dee3e9]">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0a1317] text-white">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0a1317]">
                1. Registrasi & Identitas Arsip
              </h2>
              <p className="text-xs text-[#5d6c7b]">
                Data nomor kode pengarsipan, tahun anggaran, dan unit kerja penanggung jawab
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Kode Arsip */}
            <div>
              <label className="block text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider mb-2">
                Kode Arsip <span className="text-[#e41e3f]">*</span>
              </label>
              <input
                type="text"
                name="kode_arsip"
                required
                value={formData.kode_arsip}
                onChange={handleChange}
                placeholder="Contoh: ARS-2026-BM-013"
                className={`w-full px-4 py-2.5 bg-[#f1f4f7] border rounded-full text-xs text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:outline-none transition-colors font-mono uppercase ${
                  formData.kode_arsip.trim()
                    ? validateKodeArsip(formData.kode_arsip).valid
                      ? "border-[#31a24c] focus:border-[#31a24c]"
                      : "border-[#e41e3f] focus:border-[#e41e3f]"
                    : "border-[#dee3e9] focus:border-[#0064e0]"
                }`}
              />
              <div className="mt-1.5">
                {formData.kode_arsip.trim() ? (
                  validateKodeArsip(formData.kode_arsip).valid ? (
                    <span className="text-[11px] text-[#31a24c] flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Format kode arsip sesuai standar resmi
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" /> {validateKodeArsip(formData.kode_arsip).message}
                    </span>
                  )
                ) : (
                  <span className="text-[10px] text-[#8595a4] block">
                    Format standar: ARS-[TAHUN]-[KODE_BIDANG]-[NO_URUT] (contoh: ARS-2026-BM-013)
                  </span>
                )}
              </div>
            </div>

            {/* Tahun Anggaran */}
            <div>
              <label className="block text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider mb-2">
                Tahun Anggaran <span className="text-[#e41e3f]">*</span>
              </label>
              <div className="relative">
                <select
                  name="tahun"
                  required
                  value={formData.tahun}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 bg-[#f1f4f7] border border-[#dee3e9] rounded-full text-xs text-[#0a1317] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors cursor-pointer appearance-none"
                >
                  {TAHUN_ANGGARAN_OPTIONS.map((th) => (
                    <option key={th} value={th}>
                      Tahun {th} {th === "2026" ? "(Tahun Berjalan)" : ""}
                    </option>
                  ))}
                </select>
                <Calendar className="w-4 h-4 text-[#8595a4] absolute right-4 top-2.5 pointer-events-none" />
              </div>
            </div>

            {/* Bidang / Divisi */}
            <div>
              <label className="block text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider mb-2">
                Bidang / Unit Kerja <span className="text-[#e41e3f]">*</span>
              </label>
              <select
                name="division_id"
                required
                disabled={
                  loadingDivisions || (!isSuperAdmin && !!user?.division_id)
                }
                value={formData.division_id}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-[#f1f4f7] border border-[#dee3e9] rounded-full text-xs text-[#0a1317] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors disabled:bg-[#dee3e9]/50 disabled:text-[#8595a4] disabled:cursor-not-allowed"
              >
                <option value="">
                  {loadingDivisions
                    ? "-- Memuat daftar bidang... --"
                    : "-- Pilih Bidang / Divisi --"}
                </option>
                {divisions.map((div) => (
                  <option key={div.id} value={div.id}>
                    {div.division_name} ({div.code})
                  </option>
                ))}
              </select>
              {!isSuperAdmin && (
                <span className="text-[10px] text-[#8595a4] mt-1.5 block">
                  Terkunci otomatis sesuai kewenangan akun Anda
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            {/* Nama Proyek */}
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider mb-2">
                Nama Proyek Strategis <span className="text-[#e41e3f]">*</span>
              </label>
              <input
                type="text"
                name="nama_proyek"
                required
                value={formData.nama_proyek}
                onChange={handleChange}
                placeholder="Contoh: Peningkatan Struktur Aspal dan Trotoar Jalan Malioboro Tahap III"
                className="w-full px-4 py-2.5 bg-[#f1f4f7] border border-[#dee3e9] rounded-full text-xs text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
              />
            </div>

            {/* Nilai Proyek */}
            <div>
              <label className="block text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider mb-2">
                Nilai Proyek (Rupiah) <span className="text-[#e41e3f]">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-2.5 text-xs font-bold text-[#5d6c7b]">
                  Rp
                </span>
                <input
                  type="text"
                  required
                  value={
                    formData.nilai_proyek
                      ? Number(formData.nilai_proyek).toLocaleString("id-ID")
                      : ""
                  }
                  onChange={handleNilaiChange}
                  placeholder="0"
                  className="w-full pl-11 pr-4 py-2.5 bg-[#f1f4f7] border border-[#dee3e9] rounded-full text-xs text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors font-mono font-bold"
                />
              </div>
              {formData.nilai_proyek && Number(formData.nilai_proyek) > 0 && (
                <span className="text-[11px] text-[#0064e0] font-bold mt-1.5 block">
                  {formatRupiah(Number(formData.nilai_proyek))}
                </span>
              )}
            </div>

            {/* Lokasi */}
            <div>
              <label className="block text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider mb-2">
                Lokasi Pelaksanaan <span className="text-[#e41e3f]">*</span>
              </label>
              <input
                type="text"
                name="lokasi"
                required
                value={formData.lokasi}
                onChange={handleChange}
                placeholder="Contoh: Kawasan Malioboro, Kemantren Gedongtengen"
                className="w-full px-4 py-2.5 bg-[#f1f4f7] border border-[#dee3e9] rounded-full text-xs text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Klasifikasi Anggaran & Program */}
        <div className="bg-white rounded-[24px] border border-[#dee3e9] shadow-[0_1px_3px_rgba(20,22,26,0.04)] p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-[#dee3e9]">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0a1317] text-white">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0a1317]">
                2. Klasifikasi Program & Kegiatan
              </h2>
              <p className="text-xs text-[#5d6c7b]">
                Nomenklatur program, kegiatan, dan uraian teknis sesuai DPA dinas
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Program */}
            <div>
              <label className="block text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider mb-2">
                Program <span className="text-[#e41e3f]">*</span>
              </label>
              <input
                type="text"
                name="program"
                required
                value={formData.program}
                onChange={handleChange}
                placeholder="Contoh: Program Penyelenggaraan Jalan Kota"
                className="w-full px-4 py-2.5 bg-[#f1f4f7] border border-[#dee3e9] rounded-full text-xs text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
              />
            </div>

            {/* Kegiatan */}
            <div>
              <label className="block text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider mb-2">
                Kegiatan <span className="text-[#e41e3f]">*</span>
              </label>
              <input
                type="text"
                name="kegiatan"
                required
                value={formData.kegiatan}
                onChange={handleChange}
                placeholder="Contoh: Penyelenggaraan Jalan dan Jembatan"
                className="w-full px-4 py-2.5 bg-[#f1f4f7] border border-[#dee3e9] rounded-full text-xs text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
              />
            </div>

            {/* Sub Kegiatan */}
            <div>
              <label className="block text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider mb-2">
                Sub Kegiatan <span className="text-[#e41e3f]">*</span>
              </label>
              <input
                type="text"
                name="sub_kegiatan"
                required
                value={formData.sub_kegiatan}
                onChange={handleChange}
                placeholder="Contoh: Rekonstruksi dan Peningkatan Struktur Jalan"
                className="w-full px-4 py-2.5 bg-[#f1f4f7] border border-[#dee3e9] rounded-full text-xs text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Deskripsi Singkat */}
          <div>
            <label className="block text-[11px] font-bold text-[#5d6c7b] uppercase tracking-wider mb-2">
              Deskripsi Singkat / Ruang Lingkup Pekerjaan
            </label>
            <textarea
              name="deskripsi_singkat"
              rows={3}
              value={formData.deskripsi_singkat}
              onChange={handleChange}
              placeholder="Jelaskan ringkasan teknis pekerjaan, spesifikasi khusus, output fisik atau rincian penting lainnya..."
              className="w-full px-4 py-3 bg-[#f1f4f7] border border-[#dee3e9] rounded-[16px] text-xs text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors resize-y"
            />
          </div>
        </div>

        {/* Section 3: Unggah Berkas Arsip Dokumen (6 Dokumen Utama) */}
        <div className="bg-white rounded-[24px] border border-[#dee3e9] shadow-[0_1px_3px_rgba(20,22,26,0.04)] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#dee3e9] gap-2">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0a1317] text-white">
                <FileCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0a1317]">
                  3. Berkas Dokumen Kontrak & Teknis
                </h2>
                <p className="text-xs text-[#5d6c7b]">
                  Unggah 6 dokumen standar pengarsipan (PDF, DOCX, XLSX, DWG, ZIP, dll.)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-[#5d6c7b] bg-[#f8fafc] px-3.5 py-1.5 rounded-full border border-[#dee3e9] w-fit">
              <Info className="w-3.5 h-3.5 text-[#0064e0]" />
              <span>Berkas dapat diunggah bertahap sesuai progres</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {fileFields.map((field) => {
              const currentFile = files[field.key];
              return (
                <div
                  key={field.key}
                  className={`border rounded-[18px] p-4 transition-all ${
                    currentFile
                      ? "bg-[#eefbf0]/40 border-[#bbf2c4]"
                      : "bg-[#f8fafc] border-[#dee3e9] hover:border-[#ced0d4]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-[#dee3e9] text-[#0a1317] uppercase">
                          {field.code}
                        </span>
                        <h3 className="text-xs font-bold text-[#0a1317]">
                          {field.label}
                        </h3>
                      </div>
                      <p className="text-[11px] text-[#5d6c7b] mt-1">{field.description}</p>
                    </div>

                    {currentFile && (
                      <span className="flex-shrink-0 text-[#31a24c]">
                        <CheckCircle2 className="w-4 h-4" />
                      </span>
                    )}
                  </div>

                  {currentFile ? (
                    <div className="mt-3 flex items-center justify-between p-2.5 bg-white border border-[#bbf2c4] rounded-full">
                      <div className="flex items-center gap-2 truncate pl-2">
                        <FileText className="w-3.5 h-3.5 text-[#31a24c] flex-shrink-0" />
                        <span className="text-xs font-bold text-[#0a1317] truncate">
                          {currentFile.name}
                        </span>
                        <span className="text-[10px] text-[#8595a4] flex-shrink-0">
                          ({(currentFile.size / 1024).toFixed(1)} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleFileChange(field.key, null)}
                        className="p-1 text-[#8595a4] hover:text-[#e41e3f] rounded-full hover:bg-black/5 transition"
                        title="Hapus berkas"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <label className="mt-3 flex items-center justify-center gap-2 px-3 py-2 border border-dashed border-[#ced0d4] rounded-full text-xs font-bold text-[#5d6c7b] bg-white hover:bg-[#f1f4f7] hover:border-[#0a1317] cursor-pointer transition">
                      <Upload className="w-3.5 h-3.5 text-[#8595a4]" />
                      <span>Pilih Berkas {field.code}</span>
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          handleFileChange(field.key, file);
                        }}
                      />
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[#dee3e9]">
          <Link
            href="/dashboard"
            className="w-full sm:w-auto px-5 py-2.5 border border-[#dee3e9] rounded-full text-xs font-bold text-[#444950] bg-white hover:bg-[#f1f4f7] transition text-center"
          >
            Batal
          </Link>

          <div className="w-full sm:w-auto flex items-center gap-3">
            {uploadProgress && (
              <span className="text-xs text-[#0064e0] font-bold animate-pulse">
                {uploadProgress}
              </span>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#0064e0] hover:bg-[#0457cb] text-white rounded-full text-xs font-bold transition shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyimpan Arsip...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan Arsip Proyek</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

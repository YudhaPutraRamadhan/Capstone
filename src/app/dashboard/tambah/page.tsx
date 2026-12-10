"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useUser } from "@/lib/UserContext";
import PageHeader from "@/components/dashboard/PageHeader";
import ArchiveClassificationField from "@/components/dashboard/ArchiveClassificationField";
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
import type { Division } from "@/types";
import {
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
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (errorMessage) errorRef.current?.focus(); }, [errorMessage]);
  const [uploadProgress, setUploadProgress] = useState<string>("");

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

  // Track touched fields for UX validation feedback
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const markTouched = (fieldName: string) => {
    setTouched((prev) => ({ ...prev, [fieldName]: true }));
  };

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
        setFormData((prev) => {
          if (prev.division_id === String(user.division_id)) return prev;
          return {
            ...prev,
            division_id: String(user.division_id),
          };
        });
      });
    }
  }, [user]);

  // Active division code
  const selectedDivision = divisions.find(
    (d) => String(d.id) === String(formData.division_id)
  );
  const activeDivisionCode = selectedDivision?.code || "";

  // Real-time field validations
  const kodeCheck = validateKodeArsip(formData.kode_arsip);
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

  // Handle text inputs
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    setFormData((prev) => {
      const next = { ...prev, [name]: value };

      // Nomor registrasi manual hanya menerima huruf, angka, dan tanda hubung.
      if (name === "kode_arsip") {
        next.kode_arsip = value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 10);
      }

      return next;
    });
  };

  const handleNilaiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const numeric = parseRupiah(rawVal);
    setFormData((prev) => ({
      ...prev,
      nilai_proyek: numeric > 0 ? numeric.toString() : "",
    }));
  };

  // Handle file selection with strict client validation
  const handleFileChange = (field: keyof UploadedFilesState, file: File | null) => {
    if (!file) {
      setFiles((prev) => ({ ...prev, [field]: null }));
      return;
    }

    const check = validateUploadedFile(file, String(field));
    if (!check.valid) {
      setErrorMessage(check.message);
      // Jangan masukkan file yang tidak valid ke dalam state
      return;
    }

    // Berkas valid
    setErrorMessage(null);
    setFiles((prev) => ({ ...prev, [field]: file }));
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

  // Handle form submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Tandai semua field sebagai touched agar error muncul jika ada yang belum valid
    setTouched({
      kode_arsip: true,
      division_id: true,
      nama_proyek: true,
      nilai_proyek: true,
      lokasi: true,
      program: true,
      kegiatan: true,
      sub_kegiatan: true,
      deskripsi_singkat: true,
    });

    // Validasi Divisi
    if (!formData.division_id) {
      setErrorMessage("Bidang / Divisi wajib dipilih.");
      return;
    }

    // Validasi Kode Arsip
    if (!kodeCheck.valid) {
      setErrorMessage(kodeCheck.message);
      return;
    }
    if (!formData.kode_klasifikasi_arsip) {
      setErrorMessage("Kode klasifikasi arsip wajib dipilih.");
      return;
    }

    // Validasi Nama Proyek
    if (!namaCheck.valid) {
      setErrorMessage(namaCheck.message);
      return;
    }

    // Validasi Nilai Proyek
    if (!nilaiCheck.valid) {
      setErrorMessage(nilaiCheck.message);
      return;
    }

    // Validasi Lokasi
    if (!lokasiCheck.valid) {
      setErrorMessage(lokasiCheck.message);
      return;
    }

    // Validasi Program & Kegiatan
    if (!programCheck.valid) {
      setErrorMessage(programCheck.message);
      return;
    }
    if (!kegiatanCheck.valid) {
      setErrorMessage(kegiatanCheck.message);
      return;
    }

    if (formData.sub_kegiatan && !subKegCheck.valid) {
      setErrorMessage(subKegCheck.message);
      return;
    }

    if (formData.deskripsi_singkat && !deskCheck.valid) {
      setErrorMessage(deskCheck.message);
      return;
    }

    // Validasi kelengkapan berkas mandatori (SPK, SPMK, Berita Acara)
    // untuk staf bidang. Super Admin dibebaskan untuk akomodasi arsip lama.
    if (!isSuperAdmin) {
      const missing: string[] = [];
      if (!files.spk) missing.push("SPK");
      if (!files.spmk) missing.push("SPMK");
      if (!files.ba) missing.push("Berita Acara");
      if (missing.length > 0) {
        setErrorMessage(
          `Berkas wajib belum diunggah: ${missing.join(", ")}. Harap unggah ketiga dokumen tersebut sebelum menyimpan data proyek.`
        );
        return;
      }
    }

    setSubmitting(true);

    try {
      // 1. Upload files if any
      const uploadReceipts: Record<string, string> = {};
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
          const uploaded = await uploadFile(file, stateKey);
          uploadedPaths[payloadKey] = uploaded.path;
          uploadReceipts[payloadKey] = uploaded.receipt;
        }
      }

      setUploadProgress("Menyimpan data arsip proyek...");

      // 2. Submit project payload
      const payload = {
        kode_arsip: formData.kode_arsip.trim(),
        kode_klasifikasi_arsip: formData.kode_klasifikasi_arsip,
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
        uploadReceipts,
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
      <PageHeader
        title="Tambah Arsip"
        icon={FolderPlus}
        breadcrumb="Tambah Arsip Baru"
        description="Isi data pekerjaan dan tambahkan berkas kontrak yang sudah tersedia."
      />

      {errorMessage && (
        <div role="alert" tabIndex={-1} ref={errorRef} className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <p className="min-w-0 flex-1 wrap-anywhere">{errorMessage}</p>
          <button type="button" onClick={() => setErrorMessage(null)} aria-label="Tutup pesan kesalahan" className="dash-icon-button min-h-8 w-8 text-red-900">
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}

      {/* Main Form */}
      <form onSubmit={handleSubmit} className="dash-archive-form space-y-5">
        {/* Section 1: Informasi Registrasi & Identitas */}
        <div className="dash-panel space-y-5 p-4 sm:p-6">
          <div className="flex items-center gap-3 pb-4 border-b border-[#dee3e9]">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-soft text-cobalt-deep">
              <Building2 className="w-4 h-4" />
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
            {/* Tahun Anggaran */}
            <div>
              <label htmlFor="archive-add-tahun" className="dash-label mb-2">
                Tahun Anggaran <span className="text-[#e41e3f]">*</span>
              </label>
              <div className="relative">
                <select id="archive-add-tahun"
                  name="tahun"
                  required
                  value={formData.tahun}
                  onChange={handleChange}
                  className="dash-field appearance-none pe-10"
                >
                  {TAHUN_ANGGARAN_OPTIONS.map((th) => (
                    <option key={th} value={th}>
                      Tahun {th} {Number(th) === new Date().getFullYear() ? "(Tahun Berjalan)" : ""}
                    </option>
                  ))}
                </select>
                <Calendar className="w-4 h-4 text-[#8595a4] absolute right-4 top-2.5 pointer-events-none" />
              </div>
            </div>

            {/* Bidang / Divisi */}
            <div>
              <label htmlFor="archive-add-division_id" className="dash-label mb-2">
                Bidang / Unit Kerja <span className="text-[#e41e3f]">*</span>
              </label>
              <select id="archive-add-division_id"
                name="division_id"
                required
                disabled={loadingDivisions || (!isSuperAdmin && !!user?.division_id)}
                value={formData.division_id}
                onChange={handleChange}
                onBlur={() => markTouched("division_id")}
                className={`dash-field ${
                  touched.division_id && !formData.division_id
                    ? "border-[#e41e3f]"
                    : "border-[#dee3e9] focus:border-[#0064e0]"
                }`}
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
              {!isSuperAdmin ? (
                <span className="text-xs text-steel mt-1.5 block">
                  Terkunci otomatis sesuai kewenangan akun Anda ({activeDivisionCode || "Unit Kerja"})
                </span>
              ) : (
                touched.division_id &&
                !formData.division_id && (
                  <span className="text-[11px] text-[#e41e3f] mt-1.5 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> Wajib memilih unit kerja
                  </span>
                )
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="archive-add-kode_arsip" className="dash-label mb-2">
                  Nomor Registrasi Arsip <span className="text-[#e41e3f]">*</span>
                </label>
              </div>
              <input id="archive-add-kode_arsip"
                type="text"
                name="kode_arsip"
                required
                value={formData.kode_arsip}
                onChange={handleChange}
                onBlur={() => markTouched("kode_arsip")}
                maxLength={10}
                placeholder="Contoh: 01-123456 atau BM-001"
                className={`dash-field font-mono uppercase ${
                  formData.kode_arsip.trim()
                    ? kodeCheck.valid
                      ? "border-[#31a24c] focus:border-[#31a24c]"
                      : "border-[#e41e3f] focus:border-[#e41e3f]"
                    : touched.kode_arsip
                    ? "border-[#e41e3f]"
                    : "border-[#dee3e9] focus:border-[#0064e0]"
                }`}
              />
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-[10px] text-[#5d6c7b]">
                  Nomor registrasi unik, maksimal 10 karakter.
                </span>
                <span className="text-xs text-steel font-mono">
                  {formData.kode_arsip.length}/10
                </span>
              </div>
              <div className="mt-1">
                {formData.kode_arsip.trim() ? (
                  kodeCheck.valid ? (
                    <span className="text-[11px] text-[#31a24c] flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {kodeCheck.message}
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" /> {kodeCheck.message}
                    </span>
                  )
                ) : touched.kode_arsip ? (
                  <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> Nomor registrasi wajib diisi
                  </span>
                ) : null}
              </div>
            </div>
            <ArchiveClassificationField
              required
              value={formData.kode_klasifikasi_arsip}
              onChange={(code) => setFormData((prev) => ({ ...prev, kode_klasifikasi_arsip: code }))}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            {/* Nama Pekerjaan */}
            <div className="md:col-span-2">
              <label htmlFor="archive-add-nama_proyek" className="dash-label mb-2">
                Nama Pekerjaan <span className="text-[#e41e3f]">*</span>
              </label>
              <input id="archive-add-nama_proyek"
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
                      ? "border-[#31a24c] focus:border-[#31a24c]"
                      : "border-[#e41e3f] focus:border-[#e41e3f]"
                    : touched.nama_proyek
                    ? "border-[#e41e3f]"
                    : "border-[#dee3e9] focus:border-[#0064e0]"
                }`}
              />
              <div className="mt-1.5">
                {formData.nama_proyek.trim() ? (
                  namaCheck.valid ? (
                    <span className="text-[11px] text-[#31a24c] flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Judul pekerjaan valid
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" /> {namaCheck.message}
                    </span>
                  )
                ) : touched.nama_proyek ? (
                  <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> Nama pekerjaan wajib diisi
                  </span>
                ) : (
                  <span className="text-xs text-steel block">
                    Gunakan nama pekerjaan yang deskriptif dan baku sesuai kontrak fisik
                  </span>
                )}
              </div>
            </div>

            {/* Nilai Proyek */}
            <div>
              <label htmlFor="archive-add-nilai_proyek" className="dash-label mb-2">
                Nilai Proyek (Rupiah) <span className="text-[#e41e3f]">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-2.5 text-xs font-bold text-[#5d6c7b]">
                  Rp
                </span>
                <input id="archive-add-nilai_proyek" inputMode="numeric"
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
                        ? "border-[#31a24c] focus:border-[#31a24c]"
                        : "border-[#e41e3f] focus:border-[#e41e3f]"
                      : touched.nilai_proyek
                      ? "border-[#e41e3f]"
                      : "border-[#dee3e9] focus:border-[#0064e0]"
                  }`}
                />
              </div>
              <div className="mt-1.5">
                {formData.nilai_proyek ? (
                  nilaiCheck.valid ? (
                    <span className="text-[11px] text-[#0064e0] font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#31a24c]" />
                      {formatRupiah(Number(formData.nilai_proyek))}
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" /> {nilaiCheck.message}
                    </span>
                  )
                ) : touched.nilai_proyek ? (
                  <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> Nilai proyek wajib diisi
                  </span>
                ) : (
                  <span className="text-xs text-steel block">
                    Masukkan nominal kontrak / pagu anggaran (minimal Rp 100.000)
                  </span>
                )}
              </div>
            </div>

            {/* Lokasi */}
            <div>
              <label htmlFor="archive-add-lokasi" className="dash-label mb-2">
                Lokasi Pelaksanaan <span className="text-[#e41e3f]">*</span>
              </label>
              <input id="archive-add-lokasi"
                type="text"
                name="lokasi"
                required
                value={formData.lokasi}
                onChange={handleChange}
                onBlur={() => markTouched("lokasi")}
                placeholder="Contoh: Kawasan Malioboro, Kemantren Danurejan & Gedongtengen"
                className={`dash-field ${
                  formData.lokasi.trim()
                    ? lokasiCheck.valid
                      ? "border-[#31a24c] focus:border-[#31a24c]"
                      : "border-[#e41e3f] focus:border-[#e41e3f]"
                    : touched.lokasi
                    ? "border-[#e41e3f]"
                    : "border-[#dee3e9] focus:border-[#0064e0]"
                }`}
              />
              <div className="mt-1.5">
                {formData.lokasi.trim() ? (
                  lokasiCheck.valid ? (
                    <span className="text-[11px] text-[#31a24c] flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Lokasi valid
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" /> {lokasiCheck.message}
                    </span>
                  )
                ) : touched.lokasi ? (
                  <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> Lokasi pelaksanaan wajib diisi
                  </span>
                ) : (
                  <span className="text-xs text-steel block">
                    Sebutkan jalan, kemantren, atau kelurahan di Kota Yogyakarta
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Klasifikasi Anggaran & Program */}
        <div className="dash-panel space-y-5 p-4 sm:p-6">
          <div className="flex items-center gap-3 pb-4 border-b border-[#dee3e9]">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-soft text-cobalt-deep">
              <FileText className="w-4 h-4" />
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
              <label htmlFor="archive-add-program" className="dash-label mb-2">
                Program <span className="text-[#e41e3f]">*</span>
              </label>
              <input id="archive-add-program"
                type="text"
                name="program"
                required
                value={formData.program}
                onChange={handleChange}
                onBlur={() => markTouched("program")}
                placeholder="Contoh: Program Penyelenggaraan Jalan Kota"
                className={`dash-field ${
                  formData.program.trim()
                    ? programCheck.valid
                      ? "border-[#31a24c] focus:border-[#31a24c]"
                      : "border-[#e41e3f] focus:border-[#e41e3f]"
                    : touched.program
                    ? "border-[#e41e3f]"
                    : "border-[#dee3e9] focus:border-[#0064e0]"
                }`}
              />
              <div className="mt-1.5">
                {formData.program.trim() ? (
                  programCheck.valid ? (
                    <span className="text-[11px] text-[#31a24c] flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Program valid
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" /> {programCheck.message}
                    </span>
                  )
                ) : touched.program ? (
                  <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> Program wajib diisi
                  </span>
                ) : null}
              </div>
            </div>

            {/* Kegiatan */}
            <div>
              <label htmlFor="archive-add-kegiatan" className="dash-label mb-2">
                Kegiatan <span className="text-[#e41e3f]">*</span>
              </label>
              <input id="archive-add-kegiatan"
                type="text"
                name="kegiatan"
                required
                value={formData.kegiatan}
                onChange={handleChange}
                onBlur={() => markTouched("kegiatan")}
                placeholder="Contoh: Penyelenggaraan Jalan dan Jembatan"
                className={`dash-field ${
                  formData.kegiatan.trim()
                    ? kegiatanCheck.valid
                      ? "border-[#31a24c] focus:border-[#31a24c]"
                      : "border-[#e41e3f] focus:border-[#e41e3f]"
                    : touched.kegiatan
                    ? "border-[#e41e3f]"
                    : "border-[#dee3e9] focus:border-[#0064e0]"
                }`}
              />
              <div className="mt-1.5">
                {formData.kegiatan.trim() ? (
                  kegiatanCheck.valid ? (
                    <span className="text-[11px] text-[#31a24c] flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Kegiatan valid
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" /> {kegiatanCheck.message}
                    </span>
                  )
                ) : touched.kegiatan ? (
                  <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> Kegiatan wajib diisi
                  </span>
                ) : null}
              </div>
            </div>

            {/* Sub Kegiatan */}
            <div>
              <label htmlFor="archive-add-sub_kegiatan" className="dash-label mb-2">
                Sub Kegiatan
              </label>
              <input id="archive-add-sub_kegiatan"
                type="text"
                name="sub_kegiatan"
                value={formData.sub_kegiatan}
                onChange={handleChange}
                onBlur={() => markTouched("sub_kegiatan")}
                placeholder="Contoh: Rekonstruksi dan Peningkatan Struktur Jalan"
                className={`dash-field ${
                  formData.sub_kegiatan.trim()
                    ? subKegCheck.valid
                      ? "border-[#31a24c] focus:border-[#31a24c]"
                      : "border-[#e41e3f] focus:border-[#e41e3f]"
                    : "border-[#dee3e9] focus:border-[#0064e0]"
                }`}
              />
              <div className="mt-1.5">
                {formData.sub_kegiatan.trim() && !subKegCheck.valid && (
                  <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" /> {subKegCheck.message}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Deskripsi Singkat */}
          <div>
            <label htmlFor="archive-add-deskripsi_singkat" className="dash-label mb-2">
              Deskripsi Singkat / Ruang Lingkup Pekerjaan
            </label>
            <textarea id="archive-add-deskripsi_singkat"
              name="deskripsi_singkat"
              rows={3}
              value={formData.deskripsi_singkat}
              onChange={handleChange}
              onBlur={() => markTouched("deskripsi_singkat")}
              placeholder="Jelaskan ringkasan teknis pekerjaan, spesifikasi khusus, output fisik atau rincian penting lainnya..."
              className={`dash-field resize-y ${
                formData.deskripsi_singkat.trim()
                  ? deskCheck.valid
                    ? "border-[#31a24c] focus:border-[#31a24c]"
                    : "border-[#e41e3f] focus:border-[#e41e3f]"
                  : "border-[#dee3e9] focus:border-[#0064e0]"
              }`}
            />
            <div className="mt-1.5">
              {formData.deskripsi_singkat.trim() && !deskCheck.valid && (
                <span className="text-[11px] text-[#e41e3f] flex items-center gap-1 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" /> {deskCheck.message}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Section 3: Unggah Berkas Arsip Dokumen (6 Dokumen Utama) */}
        <div className="dash-panel space-y-5 p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#dee3e9] gap-2">
            <div className="flex items-center gap-3">
              <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-soft text-cobalt-deep">
                <FileCheck className="w-4 h-4" />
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

            <div className="flex items-center gap-1.5 text-sm text-steel bg-[#f8fafc] px-3.5 py-1.5 rounded-full border border-[#dee3e9] w-fit">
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
                  className={`border rounded-lg p-4 transition-all ${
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
                      <p className="text-xs text-steel mt-1">{field.description}</p>
                    </div>

                    {currentFile && (
                      <span className="flex-shrink-0 text-[#31a24c]">
                        <CheckCircle2 className="w-4 h-4" />
                      </span>
                    )}
                  </div>

                  {currentFile ? (
                    <div className="mt-3 flex items-center justify-between p-2.5 bg-white border border-[#bbf2c4] rounded-lg">
                      <div className="flex items-center gap-2 truncate pl-2">
                        <FileText className="w-3.5 h-3.5 text-[#31a24c] flex-shrink-0" />
                        <span className="text-xs font-bold text-[#0a1317] truncate">
                          {currentFile.name}
                        </span>
                        <span className="text-xs text-steel flex-shrink-0">
                          ({(currentFile.size / 1024).toFixed(1)} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleFileChange(field.key, null)}
                        className="p-1 text-[#8595a4] hover:text-[#e41e3f] rounded-full hover:bg-black/5 transition cursor-pointer"
                        title="Hapus berkas"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <label className="dash-upload mt-3">
                      <Upload className="w-3.5 h-3.5 text-[#8595a4]" />
                      <span>Pilih Berkas {field.code}</span>
                      <input
                        type="file"
                        className="sr-only"
                        accept={getAllowedExtensionsForDocType(field.key).join(",")}
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          handleFileChange(field.key, file);
                          e.target.value = "";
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
            className="dash-button w-full sm:w-auto"
          >
            Batal
          </Link>

          <div className="w-full sm:w-auto flex items-center gap-3">
            {uploadProgress && (
              <span role="status" className="text-xs font-semibold text-cobalt-deep">
                {uploadProgress}
              </span>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="dash-primary w-full sm:w-auto"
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

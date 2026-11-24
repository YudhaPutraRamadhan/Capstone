"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useUser } from "@/lib/UserContext";
import { canArchive, hasArchiveFile, type ArchiveFileField } from "@/lib/archive-authorization";
import { ARCHIVE_VERSION_CONFLICT } from "@/lib/archive-version";
import { formatRupiah, formatTanggal, countDocuments } from "@/lib/utils";
import type { ProjectDataWithDivision } from "@/types";
import {
  ArrowLeft,
  Building2,
  MapPin,
  FileText,
  FileCheck,
  CheckCircle2,
  Clock,
  Edit,
  Trash2,
  Download,
  AlertCircle,
  Loader2,
  User,
  ShieldCheck,
  Lock,
} from "lucide-react";

export default function DetailProyekPage() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  const { user } = useUser();

  const [project, setProject] = useState<ProjectDataWithDivision | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteConflict, setDeleteConflict] = useState(false);

  useEffect(() => {
    if (!id) return;

    async function fetchProject() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`/api/projects/${id}`, { cache: "no-store" });
        if (!res.ok) {
          if (res.status === 404) {
            throw new Error("Data arsip proyek tidak ditemukan.");
          }
          throw new Error("Terjadi kesalahan saat memuat data proyek.");
        }
        const data = await res.json();
        const projectItem: ProjectDataWithDivision = data.project || data;
        setProject(projectItem);
      } catch (err: unknown) {
        console.error("Gagal memuat detail proyek:", err);
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Gagal memuat data arsip proyek.");
        }
      } finally {
        setLoading(false);
      }
    }

    fetchProject();
  }, [id]);

  // Handle Delete
  const handleDelete = async () => {
    if (!project || deleting || deleteConflict) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: project.version }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.code === ARCHIVE_VERSION_CONFLICT) setDeleteConflict(true);
        throw new Error(data.error || "Gagal menghapus arsip proyek.");
      }

      setDeleteModalOpen(false);
      router.push("/dashboard");
    } catch (err: unknown) {
      console.error("Gagal menghapus proyek:", err);
      if (err instanceof Error) {
        setDeleteError(err.message);
      } else {
        setDeleteError("Terjadi kesalahan saat menghapus arsip proyek.");
      }
      setDeleting(false);
    }
  };

  // RBAC checks
  const canEdit = canArchive(user, "edit", project ?? undefined);
  const canDelete = canArchive(user, "delete", project ?? undefined);
  const canDownload = canArchive(user, "download", project ?? undefined);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] space-y-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-sm text-slate-600 font-medium">Memuat rincian arsip proyek...</p>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 bg-white border border-slate-200 rounded-2xl shadow-sm text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-full bg-red-50 text-red-600 flex items-center justify-center">
          <AlertCircle className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900">Arsip Tidak Ditemukan</h2>
          <p className="text-sm text-slate-600 mt-1">
            {error || "Data arsip proyek yang Anda cari tidak tersedia atau telah dihapus."}
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Daftar Arsip
        </Link>
      </div>
    );
  }

  const { filled, total } = countDocuments(project);
  const isComplete = filled === total;

  const docList: {
    key: string;
    label: string;
    code: string;
    filePath: string | null;
    desc: string;
  }[] = [
    {
      key: "file_spk",
      label: "Surat Perintah Kerja (SPK)",
      code: "SPK",
      filePath: project.file_spk,
      desc: "Kontrak & surat perintah kerja pelaksanaan",
    },
    {
      key: "file_spmk",
      label: "Surat Perintah Mulai Kerja (SPMK)",
      code: "SPMK",
      filePath: project.file_spmk,
      desc: "Instruksi resmi dimulainya pekerjaan lapangan",
    },
    {
      key: "file_ba",
      label: "Berita Acara (BA)",
      code: "BA",
      filePath: project.file_ba,
      desc: "Berita acara serah terima hasil pekerjaan (PHO/FHO)",
    },
    {
      key: "file_spektek",
      label: "Spesifikasi Teknis (Spektek)",
      code: "SPEKTEK",
      filePath: project.file_spektek,
      desc: "Standar mutu teknis material dan instalasi",
    },
    {
      key: "file_rab",
      label: "Rencana Anggaran Biaya (RAB)",
      code: "RAB",
      filePath: project.file_rab,
      desc: "Daftar volume kuantitas dan harga satuan",
    },
    {
      key: "file_asb_drawing",
      label: "As-Built Drawing",
      code: "ASB",
      filePath: project.file_asb_drawing,
      desc: "Gambar terlaksana akhir konstruksi",
    },
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Top Navigation & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
            <Link
              href="/dashboard"
              className="hover:text-blue-600 transition flex items-center gap-1"
            >
              <ArrowLeft className="w-4 h-4" />
              Daftar Arsip
            </Link>
            <span>/</span>
            <span className="text-slate-800 font-medium">Detail Proyek</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{project.nama_proyek}</h1>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                isComplete
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              {isComplete ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Berkas Lengkap ({filled}/{total})
                </>
              ) : (
                <>
                  <Clock className="w-3.5 h-3.5" />
                  Belum Lengkap ({filled}/{total})
                </>
              )}
            </span>
          </div>

        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          {canEdit && (
            <Link
              href={`/dashboard/${project.id}/edit`}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition shadow-sm"
            >
              <Edit className="w-4 h-4" />
              <span>Ubah Data</span>
            </Link>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-sm font-semibold transition"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Metadata Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Key Info Cards */}
        <div className="md:col-span-2 space-y-6">
          {/* Card 1: Informasi Proyek */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Building2 className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900">
                Informasi & Spesifikasi Proyek
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                  Bidang / Unit Kerja
                </span>
                <span className="font-medium text-slate-900">
                  {project.division_name || `Divisi ID ${project.division_id}`}
                </span>
                {project.division_code && (
                  <span className="ml-2 text-xs font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-semibold">
                    {project.division_code}
                  </span>
                )}
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                  Nilai Proyek Kontrak
                </span>
                <span className="text-base font-bold text-blue-700">
                  {formatRupiah(project.nilai_proyek)}
                </span>
              </div>

              <div className="sm:col-span-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                  Lokasi Pelaksanaan
                </span>
                <div className="flex items-start gap-1.5 text-slate-800">
                  <MapPin className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                  <span>{project.lokasi}</span>
                </div>
              </div>

              <div className="sm:col-span-2 pt-2 border-t border-slate-100">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                  Deskripsi / Ruang Lingkup
                </span>
                <p className="text-slate-700 leading-relaxed text-sm bg-slate-50 p-3.5 rounded-lg border border-slate-100">
                  {project.deskripsi_singkat || "Tidak ada deskripsi tambahan."}
                </p>
              </div>
            </div>
          </div>

          {/* Card 2: Klasifikasi Program & Kegiatan */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <FileText className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">
                Klasifikasi Program & Kegiatan
              </h2>
            </div>

            <div className="space-y-3.5 text-sm">
              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                  Program
                </span>
                <p className="font-medium text-slate-800 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                  {project.program}
                </p>
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                  Kegiatan
                </span>
                <p className="font-medium text-slate-800 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                  {project.kegiatan}
                </p>
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                  Sub Kegiatan
                </span>
                <p className="font-medium text-slate-800 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                  {project.sub_kegiatan}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Meta Info Card */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-3">
              Informasi Pengarsipan
            </h3>

            <div className="space-y-4 text-sm">
              <div>
                <span className="text-xs text-slate-500 block">Kode Registrasi Arsip</span>
                <span className="font-mono font-semibold text-slate-900">
                  {project.kode_arsip}
                </span>
              </div>

              <div>
                <span className="text-xs text-slate-500 block">Tahun Anggaran</span>
                <span className="font-semibold text-slate-900">{project.tahun}</span>
              </div>

              <div>
                <span className="text-xs text-slate-500 block">Waktu Pengunggahan</span>
                <span className="font-medium text-slate-800">
                  {project.uploaded_at ? formatTanggal(project.uploaded_at) : "-"}
                </span>
              </div>

              <div>
                <span className="text-xs text-slate-500 block">Diupload Oleh</span>
                <div className="flex items-center gap-1.5 mt-1 font-medium text-slate-800">
                  <User className="w-4 h-4 text-slate-400" />
                  <span>
                    {project.uploader_name || `Petugas ID #${project.uploaded_by}`}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <span className="text-xs text-slate-500 block mb-1">
                  Kelengkapan Berkas
                </span>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-2.5 rounded-full transition-all duration-500 ${
                      isComplete ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                    style={{ width: `${(filled / total) * 100}%` }}
                  />
                </div>
                <span className="text-xs font-semibold text-slate-600 mt-1.5 block text-right">
                  {filled} dari {total} dokumen ({Math.round((filled / total) * 100)}%)
                </span>
              </div>
            </div>
          </div>

          {/* Quick RBAC notice */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span>Hak Akses Anda</span>
            </div>
            <p>
              Anda masuk sebagai{" "}
              <strong className="text-slate-900">{user?.name || "Pengguna"}</strong> (
              {user?.role_name || "User"}).
            </p>
            {canEdit ? (
              <p className="text-emerald-700 font-medium">
                ✓ Anda memiliki wewenang untuk mengubah data dan mengunduh berkas proyek ini.
              </p>
            ) : canEdit ? (
              <p className="text-slate-500">
                Mode hanya baca. Anda dapat melihat dan mengunduh berkas arsip milik divisi Anda.
              </p>
            ) : (
              <p className="text-amber-700 font-medium">
                🔒 Mode lintas bidang. Informasi deskripsi dapat dibaca, namun berkas fisik dokumen dikunci demi kerahasiaan bidang.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Section 4: Berkas Dokumen Kontrak & Teknis */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-slate-100 gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 text-indigo-700 rounded-lg">
              <FileCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Berkas Dokumen Kontrak & Teknis (6 Dokumen)
              </h2>
              <p className="text-xs text-slate-500">
                Unduh atau tinjau berkas arsip resmi kegiatan proyek fisik
              </p>
            </div>
          </div>

          {!canEdit && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
              <Lock className="w-3.5 h-3.5 text-amber-600" />
              <span>Berkas Fisik Dikunci (Kerahasiaan Bidang)</span>
            </div>
          )}
        </div>

        {!canEdit && (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 text-xs leading-relaxed">
            <Lock className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">Kebijakan Kerahasiaan Berkas Antar-Bidang</p>
              <p className="mt-0.5 text-amber-800">
                Ringkasan proyek ini ditampilkan untuk transparansi perencanaan lintas sektor DPUPKP Kota Yogyakarta. Namun seluruh berkas fisik (SPK, SPMK, BA, Spektek, RAB, As-Built Drawing) <strong>hanya dapat diakses dan diunduh</strong> oleh personil <strong>{project.division_name || "divisi terkait"}</strong> atau Super Admin.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {docList.map((doc) => {
            const hasFile = hasArchiveFile(project, doc.key as ArchiveFileField);
            const fileName = doc.filePath ? doc.filePath.split("/").pop() : "Akses berkas dibatasi";

            return (
              <div
                key={doc.key}
                className={`p-4 rounded-xl border flex flex-col justify-between transition-all ${
                  hasFile
                    ? "bg-white border-slate-200 hover:border-blue-300 hover:shadow-sm"
                    : "bg-slate-50/70 border-dashed border-slate-300"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-700 uppercase">
                      {doc.code}
                    </span>
                    {hasFile ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" />
                        Tersedia
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 bg-slate-200/60 px-2 py-0.5 rounded-full">
                        Belum diunggah
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-slate-900">{doc.label}</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-normal">{doc.desc}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  {hasFile ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 truncate font-mono bg-slate-50 p-1.5 rounded">
                        <FileText className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                        <span className="truncate">{fileName}</span>
                      </div>
                      {canDownload && doc.filePath ? (
                        <a
                          href={doc.filePath!}
                          target="_blank"
                          rel="noreferrer"
                          download
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold transition"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Unduh Dokumen</span>
                        </a>
                      ) : (
                        <div
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 text-slate-500 rounded-lg text-xs font-semibold cursor-not-allowed border border-slate-200"
                          title="Dokumen fisik terkunci untuk bidang lain"
                        >
                          <Lock className="w-3.5 h-3.5 text-slate-400" />
                          <span>Dokumen Terkunci (Rahasia Bidang)</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="py-2 text-center text-xs text-slate-400 italic">
                      Dokumen belum dilampirkan
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-lg font-bold text-slate-900">
                Hapus Arsip Proyek Ini?
              </h3>
              <p className="text-sm text-slate-600">
                Apakah Anda yakin ingin menghapus arsip{" "}
                <strong className="text-slate-800 font-semibold">
                  {project.nama_proyek}
                </strong>{" "}
                ({project.kode_arsip})? Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>

            {deleteError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
                {deleteError}
              </div>
            )}
            {deleteConflict && (
              <button type="button" onClick={() => window.location.reload()} className="w-full rounded-lg border border-amber-400 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-950">Muat rincian terbaru</button>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteModalOpen(false)}
                className="flex-1 px-4 py-2.5 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting || deleteConflict}
                onClick={handleDelete}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition disabled:opacity-50"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <span>Ya, Hapus Data</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

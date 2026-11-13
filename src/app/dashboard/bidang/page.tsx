"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useUser } from "@/lib/UserContext";
import PageHeader from "@/components/dashboard/PageHeader";
import type { Division } from "@/types";
import {
  DIVISION_TYPES,
  capitalizeWords,
  generateDivisionCode,
  validateDivisionName,
  validateDivisionCode,
  validateDivisionType,
} from "@/lib/utils";
import {
  Building2,
  Edit2,
  Trash2,
  Check,
  Loader2,
  ArrowLeft,
  ShieldAlert,
  AlertTriangle,
  X,
  Sparkles,
} from "lucide-react";

export default function DivisionsManagementPage() {
  const { user, loading: userLoading } = useUser();
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [divisionForm, setDivisionForm] = useState({
    division_name: "",
    type: "Bidang",
    code: "",
  });
  const [isAutoCode, setIsAutoCode] = useState(true);
  const [editingDivision, setEditingDivision] = useState<Division | null>(null);
  const [divisionSubmitting, setDivisionSubmitting] = useState(false);

  // In-app custom delete confirmation modal
  const [deleteConfirm, setDeleteConfirm] = useState<{
    open: boolean;
    division: Division | null;
    deleting: boolean;
  }>({
    open: false,
    division: null,
    deleting: false,
  });

  const refreshDivisions = async () => {
    try {
      const res = await fetch("/api/divisions");
      if (res.ok) {
        const data = await res.json();
        const list: Division[] = Array.isArray(data) ? data : data.divisions || [];
        setDivisions(list);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (user && user.role_id === 1) {
      queueMicrotask(() => {
        setLoading(true);
        refreshDivisions().finally(() => setLoading(false));
      });
    }
  }, [user]);

  if (userLoading || !user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin" />
          Memuat data...
        </div>
      </div>
    );
  }

  if (user.role_id !== 1) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 bg-white border border-red-200 rounded-2xl shadow-sm text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-full bg-red-50 text-red-600 flex items-center justify-center">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">Akses Terbatas (Super Admin)</h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Halaman ini hanya dapat diakses oleh akun dengan peran{" "}
            <strong className="text-slate-900">Super Admin</strong>.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Dashboard Arsip
        </Link>
      </div>
    );
  }

  const openEdit = (div: Division) => {
    setEditingDivision(div);
    setIsAutoCode(false);
    setDivisionForm({
      division_name: div.division_name,
      type: div.type || "Bidang",
      code: div.code,
    });
    setErrorMessage(null);
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    // Otomatis kapitalisasi huruf awal setiap kata
    const formattedName = capitalizeWords(rawVal);

    if (isAutoCode && !editingDivision) {
      const generated = generateDivisionCode(formattedName);
      setDivisionForm({
        ...divisionForm,
        division_name: formattedName,
        code: generated,
      });
    } else {
      setDivisionForm({
        ...divisionForm,
        division_name: formattedName,
      });
    }
  };

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setIsAutoCode(false);
    // Hanya huruf kapital, angka, dan tanda hubung (-), maksimal 10 karakter
    const sanitized = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 10);
    setDivisionForm((prev) => ({ ...prev, code: sanitized }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validasi ketat nama, tipe, dan kode
    const nameCheck = validateDivisionName(divisionForm.division_name);
    if (!nameCheck.valid) {
      setErrorMessage(nameCheck.message);
      return;
    }

    const typeCheck = validateDivisionType(divisionForm.type);
    if (!typeCheck.valid) {
      setErrorMessage(typeCheck.message);
      return;
    }

    const codeCheck = validateDivisionCode(divisionForm.code);
    if (!codeCheck.valid) {
      setErrorMessage(codeCheck.message);
      return;
    }

    setDivisionSubmitting(true);
    try {
      const url = editingDivision
        ? `/api/divisions/${editingDivision.id}`
        : "/api/divisions";
      const method = editingDivision ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          division_name: divisionForm.division_name.trim(),
          type: divisionForm.type.trim(),
          code: divisionForm.code.trim().toUpperCase(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan bidang/UPT.");

      setEditingDivision(null);
      setIsAutoCode(true);
      setDivisionForm({ division_name: "", type: "Bidang", code: "" });
      setSuccessMessage(
        editingDivision ? "Bidang/UPT berhasil diperbarui." : "Bidang/UPT berhasil ditambahkan."
      );
      setTimeout(() => setSuccessMessage(null), 4000);
      await refreshDivisions();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setDivisionSubmitting(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteConfirm.division) return;
    setDeleteConfirm((prev) => ({ ...prev, deleting: true }));
    try {
      const res = await fetch(`/api/divisions/${deleteConfirm.division.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal menghapus bidang/UPT.");

      setSuccessMessage(`Bidang/UPT "${deleteConfirm.division.division_name}" berhasil dihapus.`);
      setTimeout(() => setSuccessMessage(null), 4000);
      setDeleteConfirm({ open: false, division: null, deleting: false });
      await refreshDivisions();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Terjadi kesalahan saat menghapus.");
      setDeleteConfirm({ open: false, division: null, deleting: false });
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <PageHeader
        title="Kelola Bidang / UPT"
        icon={Building2}
        breadcrumb="Kelola Bidang/UPT"
        description="Tambah, ubah, atau hapus nama bidang dan UPT sesuai struktur organisasi terbaru."
      />

      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm flex items-center justify-between">
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-500 hover:text-emerald-700 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center justify-between">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-red-500 hover:text-red-700 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Modal Konfirmasi Hapus In-App (Bukan Native Popup) */}
      {deleteConfirm.open && deleteConfirm.division && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in"
          onClick={() => !deleteConfirm.deleting && setDeleteConfirm({ open: false, division: null, deleting: false })}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-red-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-lg font-bold text-slate-900">Konfirmasi Hapus Bidang / UPT</h3>
              <p className="text-sm text-slate-600">
                Apakah Anda yakin ingin menghapus bidang/UPT{" "}
                <strong className="text-slate-900 font-semibold">
                  &ldquo;{deleteConfirm.division.division_name}&rdquo;
                </strong>{" "}
                (Kode: <span className="font-mono font-bold text-slate-800">{deleteConfirm.division.code}</span>)?
              </p>
              <p className="text-xs text-amber-600 bg-amber-50 rounded-lg p-2.5 border border-amber-200">
                Bidang tidak dapat dihapus jika masih terkait dengan data arsip pekerjaan atau akun pengguna aktif.
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={deleteConfirm.deleting}
                onClick={() => setDeleteConfirm({ open: false, division: null, deleting: false })}
                className="w-1/2 px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleteConfirm.deleting}
                onClick={executeDelete}
                className="w-1/2 inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 transition-colors disabled:opacity-50 shadow-sm"
              >
                {deleteConfirm.deleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Ya, Hapus
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form Tambah / Edit Bidang */}
        <div className="lg:col-span-1">
          <form
            onSubmit={handleSubmit}
            className="space-y-4 border border-slate-200 rounded-2xl p-5 bg-white shadow-sm"
          >
            <div>
              <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                {editingDivision ? "Ubah Bidang/UPT" : "Tambah Bidang/UPT Baru"}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Huruf awal otomatis kapital & kode dibuat otomatis dari inisial nama.
              </p>
            </div>

            {/* Nama Bidang / UPT */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Bidang / UPT <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Contoh: Bina Marga atau Sumber Daya Air"
                value={divisionForm.division_name}
                onChange={handleNameChange}
                maxLength={100}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                required
              />
            </div>

            {/* Tipe Dropdown */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tipe Organisasi <span className="text-red-500">*</span>
              </label>
              <select
                value={divisionForm.type}
                onChange={(e) =>
                  setDivisionForm((p) => ({ ...p, type: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer font-medium"
                required
              >
                {DIVISION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {/* Kode Bidang */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Kode Bidang / UPT <span className="text-red-500">*</span>
                </label>
                {isAutoCode && !editingDivision && (
                  <span className="text-[10px] text-blue-600 font-medium inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Auto
                  </span>
                )}
              </div>
              <input
                type="text"
                placeholder="Contoh: BM, SDA, PAL"
                value={divisionForm.code}
                onChange={handleCodeChange}
                maxLength={10}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm font-mono uppercase font-bold focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                required
              />
              <p className="text-[10px] text-slate-500 mt-1">
                Maksimal 10 karakter huruf kapital/angka/strip (tanpa simbol acak).
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                disabled={divisionSubmitting}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition disabled:opacity-50 flex-1 shadow-sm"
              >
                {divisionSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                {editingDivision ? "Simpan Perubahan" : "Tambah Bidang"}
              </button>
              {editingDivision && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDivision(null);
                    setIsAutoCode(true);
                    setDivisionForm({ division_name: "", type: "Bidang", code: "" });
                    setErrorMessage(null);
                  }}
                  className="px-4 py-2.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Daftar Bidang / UPT */}
        <div className="lg:col-span-2 space-y-2.5">
          {loading ? (
            <div className="flex items-center justify-center py-16 bg-white border border-slate-200 rounded-2xl">
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                <span>Memuat daftar bidang & UPT...</span>
              </div>
            </div>
          ) : divisions.length === 0 ? (
            <div className="text-center py-16 bg-white border border-slate-200 rounded-2xl text-slate-500">
              <Building2 className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-medium">Belum ada bidang/UPT terdaftar.</p>
            </div>
          ) : (
            divisions.map((div) => (
              <div
                key={div.id}
                className="flex items-center justify-between p-4 border border-slate-200 rounded-xl bg-white shadow-xs hover:border-slate-300 transition-colors"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-slate-900">
                    {div.division_name}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 font-medium text-slate-700">
                      {div.type || "Bidang"}
                    </span>
                    <span>·</span>
                    <span>
                      Kode: <strong className="font-mono text-slate-800">{div.code}</strong>
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(div)}
                    className="p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Ubah Bidang"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm({ open: true, division: div, deleting: false })}
                    className="p-2 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Hapus Bidang"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

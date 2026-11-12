"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useUser } from "@/lib/UserContext";
import PageHeader from "@/components/dashboard/PageHeader";
import type { Division } from "@/types";
import {
  Building2,
  Edit2,
  Trash2,
  Check,
  Loader2,
  ArrowLeft,
  ShieldAlert,
} from "lucide-react";

export default function DivisionsManagementPage() {
  const { user, loading: userLoading } = useUser();
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [divisionForm, setDivisionForm] = useState({
    division_name: "",
    type: "",
    code: "",
  });
  const [editingDivision, setEditingDivision] = useState<Division | null>(null);
  const [divisionSubmitting, setDivisionSubmitting] = useState(false);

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
    setDivisionForm({
      division_name: div.division_name,
      type: div.type,
      code: div.code,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setDivisionSubmitting(true);
    try {
      const url = editingDivision
        ? `/api/divisions/${editingDivision.id}`
        : "/api/divisions";
      const method = editingDivision ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(divisionForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan bidang/UPT.");
      setEditingDivision(null);
      setDivisionForm({ division_name: "", type: "", code: "" });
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

  const handleDelete = async (div: Division) => {
    if (!confirm(`Hapus bidang/UPT "${div.division_name}"?`)) return;
    try {
      const res = await fetch(`/api/divisions/${div.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal menghapus bidang/UPT.");
      setSuccessMessage(`Bidang/UPT "${div.division_name}" berhasil dihapus.`);
      setTimeout(() => setSuccessMessage(null), 4000);
      await refreshDivisions();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Terjadi kesalahan.");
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
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm">
          {successMessage}
        </div>
      )}
      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <form
            onSubmit={handleSubmit}
            className="space-y-3 border border-slate-200 rounded-xl p-4 bg-white shadow-sm"
          >
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              {editingDivision ? "Ubah Bidang/UPT" : "Tambah Bidang/UPT Baru"}
            </p>
            <input
              type="text"
              placeholder="Nama Bidang/UPT"
              value={divisionForm.division_name}
              onChange={(e) =>
                setDivisionForm((p) => ({ ...p, division_name: e.target.value }))
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              required
            />
            <input
              type="text"
              placeholder="Tipe (mis. bidang/upt)"
              value={divisionForm.type}
              onChange={(e) =>
                setDivisionForm((p) => ({ ...p, type: e.target.value }))
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              required
            />
            <input
              type="text"
              placeholder="Kode (mis. BM)"
              value={divisionForm.code}
              onChange={(e) =>
                setDivisionForm((p) => ({ ...p, code: e.target.value }))
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              required
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={divisionSubmitting}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition disabled:opacity-50"
              >
                {divisionSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                {editingDivision ? "Simpan Perubahan" : "Tambah"}
              </button>
              {editingDivision && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDivision(null);
                    setDivisionForm({ division_name: "", type: "", code: "" });
                  }}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-2">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            </div>
          ) : divisions.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-12">
              Belum ada bidang/UPT.
            </p>
          ) : (
            divisions.map((div) => (
              <div
                key={div.id}
                className="flex items-center justify-between p-4 border border-slate-200 rounded-xl bg-white shadow-sm"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {div.division_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {div.type} · Kode: {div.code}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(div)}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                    title="Ubah"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(div)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                    title="Hapus"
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
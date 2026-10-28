"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useUser } from "@/lib/UserContext";
import { formatTanggal } from "@/lib/utils";
import {
  MessageSquare,
  CheckCircle2,
  Clock,
  Trash2,
  ArrowLeft,
  RotateCcw,
  Eye,
  AlertCircle,
  Loader2,
  Sparkles,
  Inbox,
  User,
  Phone,
} from "lucide-react";

interface FeedbackItem {
  id: number;
  nama_pengirim: string;
  kontak_pengirim: string | null;
  kategori: string;
  pesan: string;
  status: "baru" | "dibaca" | "ditindaklanjuti";
  created_at: string;
  reviewer_name: string | null;
}

export default function KotakAspirasiPage() {
  const { user } = useUser();
  const isSuperAdmin = user?.role_id === 1;

  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedFeedback, setSelectedFeedback] = useState<FeedbackItem | null>(null);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fetchFeedbacks = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const url = statusFilter === "all" ? "/api/feedbacks" : `/api/feedbacks?status=${statusFilter}`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error("Gagal memuat aspirasi.");
      }
      const data = await res.json();
      setFeedbacks(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat data.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (isSuperAdmin) {
      queueMicrotask(() => {
        fetchFeedbacks();
      });
    }
  }, [isSuperAdmin, fetchFeedbacks]);

  const handleUpdateStatus = async (id: number, newStatus: "baru" | "dibaca" | "ditindaklanjuti") => {
    try {
      setUpdating(true);
      const res = await fetch(`/api/feedbacks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Gagal memperbarui status.");
      
      setSuccess(`Status berhasil diubah menjadi "${newStatus}".`);
      setTimeout(() => setSuccess(null), 3000);

      if (selectedFeedback && selectedFeedback.id === id) {
        setSelectedFeedback({ ...selectedFeedback, status: newStatus });
      }
      fetchFeedbacks();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal mengupdate status.");
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Apakah Anda yakin ingin menghapus masukan ini?")) return;
    try {
      const res = await fetch(`/api/feedbacks/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus.");
      if (selectedFeedback?.id === id) setSelectedFeedback(null);
      fetchFeedbacks();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Gagal menghapus.");
    }
  };

  if (!isSuperAdmin) {
    return (
      <div className="mx-auto max-w-4xl p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-600">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900">Akses Terbatas</h2>
        <p className="mt-2 text-sm text-slate-600">
          Halaman Kotak Aspirasi Publik hanya dapat diakses oleh Super Admin.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Dashboard</span>
        </Link>
      </div>
    );
  }

  const unreadCount = feedbacks.filter((f) => f.status === "baru").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#dee3e9] pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#0064e0]">
              Administrasi Publik
            </span>
            {unreadCount > 0 && (
              <span className="rounded-full bg-[#e41e3f] px-2 py-0.5 text-[10px] font-bold text-white">
                {unreadCount} Baru
              </span>
            )}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0a1317]">
            Kotak Aspirasi & Feedback Warga
          </h1>
          <p className="mt-1 text-xs text-[#5d6c7b]">
            Daftar kritik, saran, dan laporan kondisi fisik infrastruktur yang dikirim masyarakat melalui Landing Page.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchFeedbacks}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dee3e9] bg-[#ffffff] px-4 py-2 text-xs font-bold text-[#0a1317] hover:bg-[#f1f4f7] disabled:opacity-50 transition-colors shadow-2xs"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {success && (
        <div className="flex items-center gap-2.5 rounded-[16px] bg-[#eefbf0] border border-[#bbf2c4] p-3 text-xs text-[#1c7832]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="font-semibold">{success}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2.5 rounded-[16px] bg-[#fff0f2] border border-[#fca5a5] p-3 text-xs text-[#e41e3f]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="font-semibold">{error}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "all", label: "Semua Aspirasi", count: feedbacks.length },
          { key: "baru", label: "Baru (Belum Ditinjau)", count: feedbacks.filter((f) => f.status === "baru").length },
          { key: "dibaca", label: "Sudah Dibaca", count: feedbacks.filter((f) => f.status === "dibaca").length },
          { key: "ditindaklanjuti", label: "Ditindaklanjuti", count: feedbacks.filter((f) => f.status === "ditindaklanjuti").length },
        ].map((tab) => {
          const isActive = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all ${
                isActive
                  ? "bg-[#0a1317] text-white shadow-xs"
                  : "bg-[#ffffff] text-[#444950] border border-[#dee3e9] hover:bg-[#f1f4f7] hover:text-[#0a1317]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] ${
                  isActive ? "bg-[#ffffff]/20 text-white" : "bg-[#f1f4f7] text-[#5d6c7b]"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Table Container */}
      <div className="rounded-[20px] border border-[#dee3e9] bg-[#ffffff] shadow-2xs overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#0064e0]" />
            <p className="mt-3 text-xs font-medium text-[#5d6c7b]">Memuat masukan warga...</p>
          </div>
        ) : feedbacks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Inbox className="h-10 w-10 text-[#8595a4]" />
            <h3 className="mt-3 text-sm font-bold text-[#0a1317]">Belum ada pesan pada kategori ini</h3>
            <p className="mt-1 text-xs text-[#5d6c7b]">
              Kritik dan saran dari masyarakat melalui Landing Page akan otomatis masuk ke tabel ini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#dee3e9] bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#5d6c7b]">
                <tr>
                  <th className="px-4 py-3 text-center w-12">No</th>
                  <th className="px-4 py-3">Pengirim & Waktu</th>
                  <th className="px-4 py-3">Topik Sektor</th>
                  <th className="px-4 py-3">Ringkasan Pesan</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center w-36">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dee3e9]">
                {feedbacks.map((item, idx) => {
                  return (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedFeedback(item)}
                      className="cursor-pointer hover:bg-[#f8fafc] transition-colors"
                    >
                      <td className="px-4 py-3 text-center text-[#8595a4] font-medium">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-bold text-[#0a1317]">{item.nama_pengirim}</p>
                        <p className="text-[11px] text-[#5d6c7b]">{formatTanggal(item.created_at)}</p>
                        {item.kontak_pengirim && (
                          <p className="text-[10px] text-[#0064e0] font-mono mt-0.5">{item.kontak_pengirim}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="rounded-full bg-[#f1f4f7] px-2.5 py-1 text-[10px] font-bold text-[#0a1317] border border-[#dee3e9]">
                          {item.kategori}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="line-clamp-2 max-w-md text-[#1c1e21] leading-relaxed">
                          {item.pesan}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold border ${
                            item.status === "baru"
                              ? "bg-[#fff0f2] text-[#e41e3f] border-[#fca5a5]"
                              : item.status === "dibaca"
                              ? "bg-[#fffbeb] text-[#a16207] border-[#fef08a]"
                              : "bg-[#eefbf0] text-[#1c7832] border-[#bbf2c4]"
                          }`}
                        >
                          {item.status === "baru" ? "Baru" : item.status === "dibaca" ? "Dibaca" : "Ditindaklanjuti"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedFeedback(item)}
                            className="flex h-7 w-7 items-center justify-center rounded-full border border-[#dee3e9] text-[#0064e0] hover:bg-[#eff6ff] transition-colors"
                            title="Buka Pesan Penuh"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="flex h-7 w-7 items-center justify-center rounded-full border border-[#dee3e9] text-[#e41e3f] hover:bg-[#fff0f2] transition-colors"
                            title="Hapus Pesan"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedFeedback && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a1317]/50 backdrop-blur-xs p-4 animate-fade-in"
          onClick={() => setSelectedFeedback(null)}
        >
          <div
            className="w-full max-w-xl rounded-[24px] border border-[#dee3e9] bg-[#ffffff] p-6 shadow-xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#dee3e9] pb-4">
              <div>
                <span className="rounded-full bg-[#f1f4f7] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0064e0] border border-[#dee3e9]">
                  {selectedFeedback.kategori}
                </span>
                <h3 className="mt-2 text-lg font-bold text-[#0a1317]">
                  Detail Aspirasi Warga
                </h3>
                <p className="text-xs text-[#5d6c7b]">
                  Diterima pada {formatTanggal(selectedFeedback.created_at)}
                </p>
              </div>

              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold border ${
                  selectedFeedback.status === "baru"
                    ? "bg-[#fff0f2] text-[#e41e3f] border-[#fca5a5]"
                    : selectedFeedback.status === "dibaca"
                    ? "bg-[#fffbeb] text-[#a16207] border-[#fef08a]"
                    : "bg-[#eefbf0] text-[#1c7832] border-[#bbf2c4]"
                }`}
              >
                {selectedFeedback.status === "baru" ? "Status: Baru" : selectedFeedback.status === "dibaca" ? "Status: Dibaca" : "Status: Ditindaklanjuti"}
              </span>
            </div>

            {/* Sender Info */}
            <div className="grid grid-cols-2 gap-3 rounded-[16px] bg-[#f8fafc] p-3 text-xs border border-[#dee3e9]">
              <div>
                <span className="text-[11px] text-[#5d6c7b] block">Pengirim:</span>
                <span className="font-bold text-[#0a1317]">{selectedFeedback.nama_pengirim}</span>
              </div>
              <div>
                <span className="text-[11px] text-[#5d6c7b] block">Kontak:</span>
                <span className="font-semibold text-[#0a1317]">{selectedFeedback.kontak_pengirim || "Tidak dilampirkan"}</span>
              </div>
            </div>

            {/* Message Body */}
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#5d6c7b] block mb-1">
                Isi Pesan Masukan:
              </span>
              <div className="rounded-[16px] bg-[#ffffff] border border-[#dee3e9] p-4 text-xs text-[#1c1e21] leading-relaxed whitespace-pre-wrap max-h-60 overflow-y-auto">
                {selectedFeedback.pesan}
              </div>
            </div>

            {/* Actions: Change Status */}
            <div className="border-t border-[#dee3e9] pt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#5d6c7b]">Tandai sebagai:</span>
                <button
                  type="button"
                  disabled={updating || selectedFeedback.status === "dibaca"}
                  onClick={() => handleUpdateStatus(selectedFeedback.id, "dibaca")}
                  className="rounded-full border border-[#dee3e9] bg-[#f1f4f7] px-3 py-1 text-xs font-bold text-[#0a1317] hover:bg-[#e4e6eb] disabled:opacity-40"
                >
                  Dibaca
                </button>
                <button
                  type="button"
                  disabled={updating || selectedFeedback.status === "ditindaklanjuti"}
                  onClick={() => handleUpdateStatus(selectedFeedback.id, "ditindaklanjuti")}
                  className="rounded-full bg-[#1c7832] px-3 py-1 text-xs font-bold text-white hover:bg-[#155b26] disabled:opacity-40"
                >
                  Ditindaklanjuti
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedFeedback(null)}
                className="rounded-full border border-[#dee3e9] bg-[#ffffff] px-4 py-1.5 text-xs font-bold text-[#0a1317] hover:bg-[#f1f4f7]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

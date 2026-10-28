"use client";

import { useEffect, useState, useCallback } from "react";
import { useUser } from "@/lib/UserContext";
import {
  History,
  Search,
  RotateCcw,
  ShieldAlert,
  Loader2,
  Calendar,
  User,
  AlertTriangle,
  Info,
} from "lucide-react";
import type { ActivityLogRow } from "@/app/api/activity-logs/route";

export default function LogAktivitasPage() {
  const { user } = useUser();
  const isSuperAdmin = user?.role_id === 1;

  const [logs, setLogs] = useState<ActivityLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [selectedAction, setSelectedAction] = useState("all");

  const fetchLogs = useCallback(async () => {
    if (!isSuperAdmin) return;
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (selectedAction && selectedAction !== "all") params.set("action", selectedAction);
      params.set("limit", "100");

      const res = await fetch(`/api/activity-logs?${params.toString()}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Gagal memuat log audit aktivitas");
      }

      const json = await res.json();
      setLogs(json.logs || []);
      setTotal(json.total || 0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat log");
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, search, selectedAction]);

  useEffect(() => {
    queueMicrotask(() => {
      fetchLogs();
    });
  }, [fetchLogs]);

  // Format timestamp ke WIB
  const formatTimestamp = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(d);
    } catch {
      return dateStr;
    }
  };

  // Badge aksi
  const renderActionBadge = (action: string) => {
    switch (action) {
      case "CREATE_PROJECT":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#eefbf0] border border-[#bbf2c4] px-2.5 py-0.5 text-[11px] font-bold text-[#1c7832]">
            Tambah Proyek
          </span>
        );
      case "UPDATE_PROJECT":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#eff6ff] border border-[#bfdbfe] px-2.5 py-0.5 text-[11px] font-bold text-[#0064e0]">
            Ubah Proyek
          </span>
        );
      case "DELETE_PROJECT":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#fff0f2] border border-[#fca5a5] px-2.5 py-0.5 text-[11px] font-bold text-[#e41e3f]">
            Hapus (Soft Delete)
          </span>
        );
      case "RESTORE_PROJECT":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] px-2.5 py-0.5 text-[11px] font-bold text-[#047857]">
            Pulihkan Proyek
          </span>
        );
      case "LOGIN":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#f8fafc] border border-[#dee3e9] px-2.5 py-0.5 text-[11px] font-bold text-[#444950]">
            Sesi Masuk
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#f1f4f7] px-2.5 py-0.5 text-[11px] font-bold text-[#5d6c7b]">
            {action}
          </span>
        );
    }
  };

  if (!isSuperAdmin) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center p-6 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#fee2e2] text-[#dc2626]">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h3 className="text-base font-bold text-[#0a1317]">Akses Ditolak</h3>
        <p className="mt-1 max-w-sm text-xs text-[#5d6c7b]">
          Menu Audit Trail / Log Aktivitas Sistem hanya dapat diakses oleh akun Super Administrator.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner Header */}
      <div className="rounded-[24px] border border-[#dee3e9] bg-white p-6 shadow-[0_1px_3px_rgba(20,22,26,0.04)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eff6ff] text-[#0064e0]">
                <History className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-bold text-[#0a1317]">
                Audit Trail & Log Aktivitas Sistem
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#5d6c7b]">
              Rekaman riwayat perubahan data, penghapusan, dan sesi pengguna DPUPKP untuk akuntabilitas kearsipan.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#f1f4f7] border border-[#dee3e9] px-3 py-1 text-xs font-bold text-[#444950]">
              Total {total} Catatan
            </span>
            <button
              type="button"
              onClick={fetchLogs}
              title="Perbarui Log"
              className="flex items-center gap-1.5 rounded-full border border-[#dee3e9] bg-white px-3.5 py-1.5 text-xs font-bold text-[#444950] hover:bg-[#f1f4f7] hover:text-[#0a1317] transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-12 border-t border-[#f1f4f7] pt-4">
          <div className="relative sm:col-span-8">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8595a4]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama pengguna, deskripsi aksi, atau IP address..."
              className="w-full rounded-full border border-[#dee3e9] bg-[#f1f4f7] pl-10 pr-4 py-2 text-xs text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value)}
              className="w-full rounded-full border border-[#dee3e9] bg-[#f1f4f7] px-4 py-2 text-xs font-medium text-[#1c1e21] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
            >
              <option value="all">Semua Jenis Aksi</option>
              <option value="CREATE_PROJECT">Tambah Proyek Baru</option>
              <option value="UPDATE_PROJECT">Ubah Data Proyek</option>
              <option value="DELETE_PROJECT">Hapus Proyek (Soft Delete)</option>
              <option value="RESTORE_PROJECT">Pulihkan Proyek</option>
              <option value="LOGIN">Sesi Masuk Pengguna</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="rounded-[24px] border border-[#dee3e9] bg-white shadow-[0_1px_3px_rgba(20,22,26,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-[#0064e0]" />
              <p className="text-xs font-medium text-[#5d6c7b]">Memuat catatan audit log...</p>
            </div>
          ) : error ? (
            <div className="flex h-64 flex-col items-center justify-center gap-2 p-6 text-center">
              <AlertTriangle className="h-8 w-8 text-[#e41e3f]" />
              <h4 className="text-sm font-bold text-[#0a1317]">Gagal Mengambil Log</h4>
              <p className="max-w-md text-xs text-[#5d6c7b]">{error}</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center gap-2 p-6 text-center">
              <Info className="h-8 w-8 text-[#ced0d4]" />
              <p className="text-sm font-bold text-[#0a1317]">Belum ada aktivitas tercatat</p>
              <p className="text-xs text-[#8595a4]">
                Aktivitas login, penambahan, dan pengubahan arsip akan muncul secara otomatis di sini.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[900px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#dee3e9] bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#5d6c7b]">
                  <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                    Waktu (WIB)
                  </th>
                  <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                    Pengguna
                  </th>
                  <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                    Peran / Bidang
                  </th>
                  <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                    Aksi
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Rincian Aktivitas
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-center whitespace-nowrap">
                    IP Address
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dee3e9]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#f8fafc] transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-[#5d6c7b]">
                      {formatTimestamp(log.created_at)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0a1317] whitespace-nowrap">
                      {log.user_name}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="rounded-full bg-[#f1f4f7] border border-[#dee3e9] px-2 py-0.5 text-[10px] font-bold text-[#5d6c7b]">
                        {log.division_name || log.user_role}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {renderActionBadge(log.action)}
                    </td>
                    <td className="px-4 py-3 text-xs leading-relaxed text-[#1c2d42]">
                      {log.description}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap font-mono text-[11px] text-[#8595a4]">
                      {log.ip_address || "Internal"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

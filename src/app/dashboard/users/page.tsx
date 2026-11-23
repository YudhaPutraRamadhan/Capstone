"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useUser } from "@/lib/UserContext";
import PageHeader from "@/components/dashboard/PageHeader";
import type { Division } from "@/types";
import { validatePersonName, validateUsername } from "@/lib/utils";
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_BYTES } from "@/lib/password-policy.mjs";
import {
  Users,
  UserPlus,
  Edit2,
  Shield,
  Key,
  X,
  Check,
  AlertCircle,
  Loader2,
  Search,
  UserCheck,
  ArrowLeft,
  ShieldAlert,
  Trash2,
} from "lucide-react";

interface UserItem {
  id: number;
  name: string;
  username: string;
  identity_type?: string | null;
  role_id: number;
  role_name?: string;
  division_id: number | null;
  division_name?: string | null;
  division_code?: string | null;
}

/**
 * Alokasi akun sesuai spesifikasi DPUPKP Kota Yogyakarta:
 * 1 akun Super Admin + 9 akun User Biasa.
 */
const ALLOCATED_USER_LIMIT = 10;

export default function UsersManagementPage() {
  const { user, loading: userLoading } = useUser();

  const [users, setUsers] = useState<UserItem[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);

  // Division management modal state
  const [isDivisionModalOpen, setIsDivisionModalOpen] = useState(false);
  const [divisionForm, setDivisionForm] = useState({ division_name: "", type: "", code: "" });
  const [editingDivision, setEditingDivision] = useState<Division | null>(null);
  const [divisionModalError, setDivisionModalError] = useState<string | null>(null);
  const [divisionSubmitting, setDivisionSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserItem | null>(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Add form data
  const [addForm, setAddForm] = useState({
    name: "",
    username: "",
    password: "",
    role_id: 2,
    division_id: "",
    identity_type: "NIP",
  });

  // Edit form data
  const [editForm, setEditForm] = useState({
    name: "",
    username: "",
    password: "",
    role_id: 2,
    division_id: "",
    identity_type: "NIP",
  });

  // Fetch users and divisions
  const fetchData = async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

      // Fetch users
      const usersRes = await fetch("/api/users", {
        headers: { "Cache-Control": "no-cache" },
      });
      if (usersRes.ok) {
        const data = await usersRes.json();
        const userList: UserItem[] = Array.isArray(data) ? data : data.users || [];
        setUsers(userList);
      } else if (usersRes.status === 401 || usersRes.status === 403) {
        // Sesi berakhir atau hak akses tidak mencukupi — jangan
        // menampilkan pesan galat teknis, biarkan gate RBAC yang menangani.
        setUsers([]);
        setLoading(false);
        return;
      } else {
        throw new Error("Gagal memuat daftar pengguna sistem.");
      }

      // Fetch divisions
      const divRes = await fetch("/api/divisions");
      if (divRes.ok) {
        const divData = await divRes.json();
        const divList: Division[] = Array.isArray(divData) ? divData : divData.divisions || [];
        setDivisions(divList);
      } else {
        console.warn("Gagal memuat daftar divisi/unit kerja.");
      }
    } catch (err: unknown) {
      console.error("Gagal memuat data pengguna:", err);
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Terjadi kesalahan saat memuat data.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Data pengguna hanya dimuat bila akses memang tersedia. Bila pengguna
    // bukan Super Admin, halaman menampilkan penolakan akses sehingga tidak
    // ada permintaan ke /api/users.
    if (user && user.role_id === 1) {
      queueMicrotask(() => {
        fetchData();
      });
    }
  }, [user]);

  // Open Edit Modal
  const handleOpenEdit = (userItem: UserItem) => {
    setSelectedUser(userItem);
    setEditForm({
      name: userItem.name,
      username: userItem.username,
      password: "", // Leave blank if not changing
      role_id: userItem.role_id,
      identity_type: userItem.identity_type || "NIP",
      division_id: userItem.division_id ? String(userItem.division_id) : "",
    });
    setModalError(null);
    setIsEditModalOpen(true);
  };

  // Submit Add User
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const nameCheck = validatePersonName("Nama pengguna", addForm.name, 3, true);
    if (!nameCheck.valid) {
      setModalError(nameCheck.message);
      return;
    }

    const usernameCheck = validateUsername(addForm.username);
    if (!usernameCheck.valid) {
      setModalError(usernameCheck.message);
      return;
    }

    if (addForm.password.trim().length < MIN_PASSWORD_LENGTH || new TextEncoder().encode(addForm.password.trim()).length > MAX_PASSWORD_BYTES) {
      setModalError(`Kata sandi sementara harus berisi minimal ${MIN_PASSWORD_LENGTH} karakter dan maksimal ${MAX_PASSWORD_BYTES} byte.`);
      return;
    }

    if (addForm.role_id === 2 && !addForm.division_id) {
      setModalError("Pengguna dengan peran 'User Biasa' wajib memiliki penempatan divisi.");
      return;
    }

    setModalSubmitting(true);
    try {
      const payload = {
        name: addForm.name.trim(),
        username: addForm.username.trim().toLowerCase(),
        password: addForm.password.trim(),
        role_id: Number(addForm.role_id),
        identity_type: addForm.identity_type,
        division_id:
          addForm.role_id === 1 ? null : addForm.division_id ? Number(addForm.division_id) : null,
      };

      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Gagal menambahkan pengguna baru.");
      }

      setIsAddModalOpen(false);
      setAddForm({
        name: "",
        username: "",
        password: "",
        role_id: 2,
        division_id: "",
        identity_type: "NIP",
      });
      setSuccessMessage("Pengguna baru berhasil ditambahkan!");
      setTimeout(() => setSuccessMessage(null), 4000);
      fetchData();
    } catch (err: unknown) {
      console.error("Gagal menambahkan user:", err);
      if (err instanceof Error) {
        setModalError(err.message);
      } else {
        setModalError("Terjadi kesalahan saat menyimpan data pengguna.");
      }
    } finally {
      setModalSubmitting(false);
    }
  };

  // Submit Edit User
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setModalError(null);

    const nameCheck = validatePersonName("Nama pengguna", editForm.name, 3, true);
    if (!nameCheck.valid) {
      setModalError(nameCheck.message);
      return;
    }

    const usernameCheck = validateUsername(editForm.username);
    if (!usernameCheck.valid) {
      setModalError(usernameCheck.message);
      return;
    }

    const temporaryPassword = editForm.password.trim();
    if (temporaryPassword && (temporaryPassword.length < MIN_PASSWORD_LENGTH || new TextEncoder().encode(temporaryPassword).length > MAX_PASSWORD_BYTES)) {
      setModalError(`Kata sandi sementara harus berisi minimal ${MIN_PASSWORD_LENGTH} karakter dan maksimal ${MAX_PASSWORD_BYTES} byte.`);
      return;
    }

    if (editForm.role_id === 2 && !editForm.division_id) {
      setModalError("Pengguna dengan peran 'User Biasa' wajib memiliki penempatan divisi.");
      return;
    }

    setModalSubmitting(true);
    try {
      const payload: {
        id: number;
        name: string;
        username: string;
        identity_type: string;
        role_id: number;
        division_id: number | null;
        password?: string;
      } = {
        id: selectedUser.id,
        name: editForm.name.trim(),
        username: editForm.username.trim().toLowerCase(),
        identity_type: editForm.identity_type,
        role_id: Number(editForm.role_id),
        division_id:
          editForm.role_id === 1
            ? null
            : editForm.division_id
            ? Number(editForm.division_id)
            : null,
      };

      // Only include password if explicitly entered
      if (temporaryPassword) {
        payload.password = temporaryPassword;
      }

      const res = await fetch(`/api/users/${selectedUser.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Gagal memperbarui data pengguna.");
      }

      if (temporaryPassword && selectedUser.id === user?.id) {
        window.location.replace("/login");
        return;
      }

      setIsEditModalOpen(false);
      setSelectedUser(null);
      setSuccessMessage("Data pengguna berhasil diperbarui!");
      setTimeout(() => setSuccessMessage(null), 4000);
      await fetchData();
    } catch (err: unknown) {
      console.error("Gagal update user:", err);
      if (err instanceof Error) {
        setModalError(err.message);
      } else {
        setModalError("Terjadi kesalahan saat memperbarui akun pengguna.");
      }
    } finally {
      setModalSubmitting(false);
    }
  };

  // Submit Delete User
  const handleDeleteSubmit = async () => {
    if (!selectedUser) return;
    setModalError(null);
    setModalSubmitting(true);

    try {
      const res = await fetch(`/api/users/${selectedUser.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Gagal menghapus akun pengguna.");
      }

      setIsDeleteModalOpen(false);
      setSelectedUser(null);
      setSuccessMessage(`Akun "${selectedUser.username}" berhasil dihapus.`);
      setTimeout(() => setSuccessMessage(null), 4000);
      await fetchData();
    } catch (err: unknown) {
      console.error("Gagal hapus user:", err);
      setModalError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menghapus akun pengguna."
      );
    } finally {
      setModalSubmitting(false);
    }
  };

  // --- Division management handlers ---
  const refreshDivisions = async () => {
    try {
      const divRes = await fetch("/api/divisions");
      if (divRes.ok) {
        const divData = await divRes.json();
        const divList: Division[] = Array.isArray(divData)
          ? divData
          : divData.divisions || [];
        setDivisions(divList);
      }
    } catch {
      // ignore
    }
  };

  const openEditDivision = (div: Division) => {
    setEditingDivision(div);
    setDivisionForm({
      division_name: div.division_name,
      type: div.type,
      code: div.code,
    });
    setDivisionModalError(null);
    setIsDivisionModalOpen(true);
  };

  const handleDivisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDivisionModalError(null);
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
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan bidang/UPT.");
      }
      setIsDivisionModalOpen(false);
      setEditingDivision(null);
      setDivisionForm({ division_name: "", type: "", code: "" });
      setSuccessMessage(
        editingDivision
          ? "Bidang/UPT berhasil diperbarui."
          : "Bidang/UPT berhasil ditambahkan."
      );
      setTimeout(() => setSuccessMessage(null), 4000);
      await refreshDivisions();
      await fetchData();
    } catch (err: unknown) {
      setDivisionModalError(
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
    } finally {
      setDivisionSubmitting(false);
    }
  };

  const handleDeleteDivision = async (div: Division) => {
    if (!confirm(`Hapus bidang/UPT "${div.division_name}"?`)) return;
    try {
      const res = await fetch(`/api/divisions/${div.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Gagal menghapus bidang/UPT.");
      }
      setSuccessMessage(`Bidang/UPT "${div.division_name}" berhasil dihapus.`);
      setTimeout(() => setSuccessMessage(null), 4000);
      await refreshDivisions();
      await fetchData();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Terjadi kesalahan.");
    }
  };

  // RBAC check: Super Admin only.
  // Fail-closed — selama sesi belum diketahui, halaman tidak boleh
  // menampilkan antarmuka manajemen pengguna.
  if (userLoading || !user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin" />
          Memuat data pengguna...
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
            Halaman Manajemen Pengguna hanya dapat diakses oleh akun dengan peran{" "}
            <strong className="text-slate-900">Super Admin</strong>. Akun Anda saat ini
            terdaftar sebagai <span className="font-semibold">{user.role_name}</span>.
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

  // Filter users by search
  const query = searchQuery.trim().toLowerCase();
  const filteredUsers = users.filter((u) => {
    const nameMatch = u.name.toLowerCase().includes(query);
    const usernameMatch = u.username.toLowerCase().includes(query);
    const divMatch = (u.division_name || "").toLowerCase().includes(query);
    const roleMatch = (u.role_name || (u.role_id === 1 ? "Super Admin" : "User Biasa"))
      .toLowerCase()
      .includes(query);
    return nameMatch || usernameMatch || divMatch || roleMatch;
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <PageHeader
        title="Manajemen Pengguna Sistem"
        icon={Users}
        breadcrumb="Manajemen Pengguna"
        description="Kelola daftar akun petugas, peran wewenang (RBAC), penempatan bidang dinas, dan kata sandi akun DPUPKP."
        actions={
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setIsAddModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0064e0] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0457cb]"
          >
            <UserPlus className="h-4 w-4" />
            <span>Tambah Pengguna</span>
          </button>
        }
      />

      {/* Notifications */}
      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-sm flex items-center gap-2 animate-fade-in shadow-sm">
          <Check className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            <span>{errorMessage}</span>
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

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari berdasarkan nama, username, bidang..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
          />
        </div>

        <div className="text-xs text-slate-500 flex items-center gap-1.5 self-end sm:self-center">
          <UserCheck className="w-4 h-4 text-blue-600" />
          <span>
            Alokasi akun: <strong>{users.length}</strong> /{" "}
            {ALLOCATED_USER_LIMIT} pengguna
            {users.length > ALLOCATED_USER_LIMIT && (
              <span className="ml-1 font-semibold text-amber-600">
                (melebihi alokasi DPUPKP)
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 space-y-3">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            <p className="text-sm text-slate-500">Memuat data pengguna...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Users className="w-12 h-12 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-medium">Tidak ada data pengguna yang cocok.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4 w-12 text-center">No</th>
                  <th className="py-3.5 px-4">Nama Lengkap</th>
                  <th className="py-3.5 px-4">Username</th>
                  <th className="py-3.5 px-4">Hak Akses (Role)</th>
                  <th className="py-3.5 px-4">Penempatan Bidang / Divisi</th>
                  <th className="py-3.5 px-4 text-center w-28">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u, idx) => {
                  const isSA = u.role_id === 1;
                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-4 text-center text-xs text-slate-400 font-mono">
                        {idx + 1}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{u.name}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-mono text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                          {u.username}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            isSA
                              ? "bg-purple-50 text-purple-700 border border-purple-200"
                              : "bg-blue-50 text-blue-700 border border-blue-200"
                          }`}
                        >
                          <Shield className="w-3 h-3" />
                          {u.role_name || (isSA ? "Super Admin" : "User Biasa")}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-slate-700">
                        {isSA ? (
                          <span className="text-xs text-slate-400 italic">
                            Semua Bidang (Akses Penuh)
                          </span>
                        ) : u.division_name ? (
                          <div className="flex items-center gap-2">
                            <span>{u.division_name}</span>
                            {u.division_code && (
                              <span className="text-[11px] font-mono font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                                {u.division_code}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-amber-600 font-medium">
                            Belum ditentukan
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(u)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 rounded-lg text-xs font-semibold transition"
                            title="Ubah data atau reset password"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Ubah</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUser(u);
                              setModalError(null);
                              setIsDeleteModalOpen(true);
                            }}
                            disabled={u.id === user.id}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-red-50 hover:text-red-700 text-slate-700 rounded-lg text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-slate-100 disabled:hover:text-slate-700"
                            title={
                              u.id === user.id
                                ? "Akun Anda sendiri tidak dapat dihapus"
                                : "Hapus akun pengguna"
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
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

      {/* Modal: Tambah Pengguna Baru */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-50 text-blue-700 rounded-lg">
                  <UserPlus className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Tambah Pengguna Baru</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {modalError}
              </div>
            )}

            <form onSubmit={handleAddSubmit} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Nama Lengkap & Gelar <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="Contoh: Ir. Bambang Nugroho, M.T."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Tipe Identitas <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-4 mb-2">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="radio"
                      name="add_identity_type"
                      value="NIP"
                      checked={addForm.identity_type === "NIP"}
                      onChange={() =>
                        setAddForm({ ...addForm, identity_type: "NIP" })
                      }
                    />
                    NIP (ASN)
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="radio"
                      name="add_identity_type"
                      value="NIK"
                      checked={addForm.identity_type === "NIK"}
                      onChange={() =>
                        setAddForm({ ...addForm, identity_type: "NIK" })
                      }
                    />
                    NIK (Non-ASN)
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Username (NIP/NIK) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={addForm.username}
                    onChange={(e) => setAddForm({ ...addForm, username: e.target.value })}
                    placeholder={
                      addForm.identity_type === "NIK" ? "16 digit NIK" : "18 digit NIP (maks.)"
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Kata Sandi Sementara <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    maxLength={MAX_PASSWORD_BYTES}
                    autoComplete="new-password"
                    value={addForm.password}
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                    placeholder={`Minimal ${MIN_PASSWORD_LENGTH} karakter`}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Peran (Role) <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={addForm.role_id}
                    onChange={(e) =>
                      setAddForm({ ...addForm, role_id: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={2}>User Biasa (Staf Bidang)</option>
                    <option value={1}>Super Admin (Pengelola Penuh)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Penempatan Divisi {addForm.role_id === 2 && <span className="text-red-500">*</span>}
                  </label>
                  <select
                    disabled={addForm.role_id === 1}
                    value={addForm.division_id}
                    onChange={(e) => setAddForm({ ...addForm, division_id: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <option value="">-- Pilih Bidang / UPT --</option>
                    {divisions.map((div) => (
                      <option key={div.id} value={div.id}>
                        {div.division_name} ({div.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {modalSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Pengguna</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Ubah Data Pengguna */}
      {isEditModalOpen && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-50 text-blue-700 rounded-lg">
                  <Edit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Ubah Data Pengguna</h3>
                  <p className="text-xs text-slate-500 font-mono">ID #{selectedUser.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {modalError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Nama Lengkap <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Tipe Identitas <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-4 mb-2">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="radio"
                      name="edit_identity_type"
                      value="NIP"
                      checked={editForm.identity_type === "NIP"}
                      onChange={() =>
                        setEditForm({ ...editForm, identity_type: "NIP" })
                      }
                    />
                    NIP (ASN)
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="radio"
                      name="edit_identity_type"
                      value="NIK"
                      checked={editForm.identity_type === "NIK"}
                      onChange={() =>
                        setEditForm({ ...editForm, identity_type: "NIK" })
                      }
                    />
                    NIK (Non-ASN)
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Username (NIP/NIK) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editForm.username}
                  onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Kata Sandi Sementara (Opsional)
                </label>
                <div className="relative">
                  <input
                    type="password"
                    minLength={MIN_PASSWORD_LENGTH}
                    maxLength={MAX_PASSWORD_BYTES}
                    autoComplete="new-password"
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                    placeholder="Kosongkan jika tidak ingin mengubah sandi"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <Key className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Minimal {MIN_PASSWORD_LENGTH} karakter dan maksimal {MAX_PASSWORD_BYTES} byte. Pengguna harus mengganti kata sandi sementara saat masuk berikutnya.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Peran (Role) <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={editForm.role_id}
                    onChange={(e) =>
                      setEditForm({ ...editForm, role_id: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={2}>User Biasa (Staf Bidang)</option>
                    <option value={1}>Super Admin (Pengelola Penuh)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Penempatan Bidang {editForm.role_id === 2 && <span className="text-red-500">*</span>}
                  </label>
                  <select
                    disabled={editForm.role_id === 1}
                    value={editForm.division_id}
                    onChange={(e) =>
                      setEditForm({ ...editForm, division_id: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <option value="">-- Pilih Bidang / UPT --</option>
                    {divisions.map((div) => (
                      <option key={div.id} value={div.id}>
                        {div.division_name} ({div.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {modalSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Perubahan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={() => {
            if (!modalSubmitting) {
              setIsDeleteModalOpen(false);
              setSelectedUser(null);
              setModalError(null);
            }
          }}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-user-title"
          >
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3
                  id="delete-user-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Hapus Akun Pengguna?
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Akun{" "}
                  <strong className="text-slate-900">
                    {selectedUser.name} ({selectedUser.username})
                  </strong>{" "}
                  akan dihapus permanen dari basis data sistem. Tindakan ini
                  tidak dapat dibatalkan.
                </p>
              </div>
            </div>

            {modalError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{modalError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setSelectedUser(null);
                  setModalError(null);
                }}
                disabled={modalSubmitting}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteSubmit}
                disabled={modalSubmitting}
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition disabled:opacity-50"
              >
                {modalSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Ya, Hapus Akun</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Division Management Modal */}
      {isDivisionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden shadow-xl border border-slate-200 flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-slate-200">
              <h3 className="text-lg font-bold text-slate-900">Kelola Bidang / UPT</h3>
              <button
                type="button"
                onClick={() => setIsDivisionModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {divisionModalError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                  {divisionModalError}
                </div>
              )}

              {/* Add/Edit form */}
              <form onSubmit={handleDivisionSubmit} className="space-y-3 border border-slate-200 rounded-xl p-4 bg-slate-50">
                <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  {editingDivision ? "Ubah Bidang/UPT" : "Tambah Bidang/UPT Baru"}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Nama Bidang/UPT"
                    value={divisionForm.division_name}
                    onChange={(e) =>
                      setDivisionForm((p) => ({ ...p, division_name: e.target.value }))
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Tipe (mis. bidang/upt)"
                    value={divisionForm.type}
                    onChange={(e) =>
                      setDivisionForm((p) => ({ ...p, type: e.target.value }))
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Kode (mis. BM)"
                    value={divisionForm.code}
                    onChange={(e) =>
                      setDivisionForm((p) => ({ ...p, code: e.target.value }))
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    required
                  />
                </div>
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

              {/* List */}
              <div className="space-y-2">
                {divisions.map((div) => (
                  <div
                    key={div.id}
                    className="flex items-center justify-between p-3 border border-slate-200 rounded-lg"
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
                        onClick={() => openEditDivision(div)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                        title="Ubah"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDivision(div)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        title="Hapus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
                {divisions.length === 0 && (
                  <p className="text-sm text-slate-500 text-center py-4">
                    Belum ada bidang/UPT.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

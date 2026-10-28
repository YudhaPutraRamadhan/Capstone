"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  Lock,
  User,
  UserPlus,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Building,
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [instansi, setInstansi] = useState("Masyarakat Umum");
  const [customInstansi, setCustomInstansi] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !username.trim() || !password) {
      setError("Silakan lengkapi seluruh kolom yang wajib diisi.");
      return;
    }

    if (password.length < 6) {
      setError("Kata sandi minimal 6 karakter.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak cocok. Pastikan kedua kolom sama.");
      return;
    }

    const finalInstansi = instansi === "Lainnya" ? (customInstansi.trim() || "Masyarakat Umum") : instansi;

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          username: username.trim().toLowerCase(),
          password,
          instansi: finalInstansi,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Gagal melakukan pendaftaran akun. Silakan coba lagi.");
        setLoading(false);
        return;
      }

      setSuccess(true);
      // Redirect ke portal arsip publik setelah 1.5 detik
      setTimeout(() => {
        router.push("/arsip");
        router.refresh();
      }, 1500);
    } catch {
      setError("Gagal terhubung ke server. Periksa koneksi internet Anda.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-[#f8fafc] text-[#1c1e21]">
      <div className="h-1 w-full bg-[#0064e0]" />

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md bg-white rounded-[28px] border border-[#dee3e9] shadow-[0_4px_24px_rgba(20,22,26,0.06)] p-8 sm:p-10">
          {/* Header Brand */}
          <div className="flex flex-col items-center text-center">
            <div className="w-14 h-14 rounded-full bg-[#0064e0] text-white flex items-center justify-center mb-4 shadow-sm">
              <Building2 className="w-7 h-7" />
            </div>

            <span className="text-[11px] font-bold tracking-wider uppercase text-[#0064e0] bg-[#eff6ff] px-3.5 py-1 rounded-full border border-[#bfdbfe] mb-2.5">
              Portal Publik DPUPKP Kota Yogyakarta
            </span>

            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0a1317] tracking-tight">
              Pendaftaran Akun Warga
            </h1>
            <p className="text-xs text-[#5d6c7b] mt-1">
              Buat akun masyarakat untuk mengakses arsip digital & informasi keterbukaan publik
            </p>
          </div>

          {/* Success Banner */}
          {success && (
            <div className="mt-6 flex items-start gap-2.5 rounded-2xl bg-[#eefbf0] border border-[#bbf2c4] p-4 text-xs text-[#1c7832] animate-fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#31a24c]" />
              <div>
                <p className="font-bold">Pendaftaran Berhasil!</p>
                <p className="mt-0.5 text-[11px]">
                  Mengarahkan Anda ke Portal Arsip Digital Paket Strategis...
                </p>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div
              className="mt-6 flex items-start gap-2.5 rounded-2xl bg-[#fff0f2] border border-[#fca5a5] p-3.5 text-xs text-[#e41e3f] animate-fade-in"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-semibold">{error}</span>
            </div>
          )}

          {/* Registration Form */}
          {!success && (
            <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
              {/* Nama Lengkap */}
              <div>
                <label className="block text-xs font-bold text-[#0a1317] uppercase tracking-wider mb-1">
                  Nama Lengkap *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#8595a4]">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Ahmad Syarifudin"
                    className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-[#dee3e9] bg-[#f1f4f7] text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Username */}
              <div>
                <label className="block text-xs font-bold text-[#0a1317] uppercase tracking-wider mb-1">
                  Nama Pengguna (Username) *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#8595a4]">
                    <span className="text-xs font-mono">@</span>
                  </div>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="nama_pengguna (huruf kecil & angka)"
                    className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-[#dee3e9] bg-[#f1f4f7] text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Asal Instansi / Kategori */}
              <div>
                <label className="block text-xs font-bold text-[#0a1317] uppercase tracking-wider mb-1">
                  Kategori Pemohon / Asal
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#8595a4]">
                    <Building className="w-4 h-4" />
                  </div>
                  <select
                    value={instansi}
                    onChange={(e) => setInstansi(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-[#dee3e9] bg-[#f1f4f7] text-[#0a1317] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
                  >
                    <option value="Masyarakat Umum">Masyarakat Umum / Warga Kota Yogyakarta</option>
                    <option value="Universitas / Akademisi">Mahasiswa / Peneliti / Akademisi</option>
                    <option value="Penyedia Jasa Konstruksi">Penyedia Jasa / Kontraktor / Rekanan</option>
                    <option value="LSM / Media / Komunitas">LSM / Media / Lembaga Masyarakat</option>
                    <option value="Lainnya">Lainnya...</option>
                  </select>
                </div>
              </div>

              {instansi === "Lainnya" && (
                <div>
                  <input
                    type="text"
                    value={customInstansi}
                    onChange={(e) => setCustomInstansi(e.target.value)}
                    placeholder="Sebutkan instansi atau lembaga Anda"
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#dee3e9] bg-[#f1f4f7] text-[#0a1317] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
                  />
                </div>
              )}

              {/* Kata Sandi */}
              <div>
                <label className="block text-xs font-bold text-[#0a1317] uppercase tracking-wider mb-1">
                  Kata Sandi *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#8595a4]">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full pl-10 pr-10 py-2.5 text-xs rounded-xl border border-[#dee3e9] bg-[#f1f4f7] text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#8595a4] hover:text-[#0a1317]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Konfirmasi Kata Sandi */}
              <div>
                <label className="block text-xs font-bold text-[#0a1317] uppercase tracking-wider mb-1">
                  Ulangi Kata Sandi *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#8595a4]">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-[#dee3e9] bg-[#f1f4f7] text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-4 flex items-center justify-center gap-2 rounded-full bg-[#0064e0] hover:bg-[#0051b3] text-white py-3 text-xs font-bold tracking-tight shadow-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mendaftarkan Akun Publik...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Daftar Akun Publik</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Already have account */}
          <div className="mt-6 pt-5 border-t border-[#dee3e9] text-center">
            <p className="text-xs text-[#5d6c7b]">
              Sudah memiliki akun?{" "}
              <Link
                href="/login?portal=eksternal"
                className="font-bold text-[#0064e0] hover:underline"
              >
                Masuk di sini
              </Link>
            </p>
            <p className="text-[11px] text-[#8595a4] mt-2">
              Atau langsung jelajahi data:{" "}
              <Link href="/arsip" className="font-semibold text-[#1c1e21] hover:underline">
                Buka Arsip Digital Publik (Read-Only) &rarr;
              </Link>
            </p>
          </div>
        </div>
      </div>

      <footer className="py-4 text-center text-[11px] text-[#8595a4] border-t border-[#dee3e9]">
        DPUPKP Kota Yogyakarta © 2026 • Keterbukaan Informasi Publik (UU No. 14 Tahun 2008)
      </footer>
    </div>
  );
}

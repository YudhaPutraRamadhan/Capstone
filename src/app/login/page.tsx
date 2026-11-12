"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  Lock,
  User,
  LogIn,
  Eye,
  EyeOff,
  AlertCircle,
  ShieldCheck,
  Loader2,
  Clock,
  FolderArchive,
  ArrowRight,
} from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isExpired = searchParams.get("expired") === "1";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [identityType, setIdentityType] = useState<"NIP" | "NIK">("NIP");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password.trim()) {
      setError("Silakan isi nama pengguna dan kata sandi.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: username.trim(),
          password: password.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(
          data.error ||
            data.message ||
            "Nama pengguna atau kata sandi tidak valid. Silakan coba lagi."
        );
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError(
        "Gagal terhubung ke server. Pastikan server aplikasi sedang berjalan."
      );
      setLoading(false);
    }
  };

  const handleQuickFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setError(null);
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-[#f8fafc] text-[#1c1e21]">
      {/* Top Hairline */}
      <div className="h-1.5 w-full bg-[#0a1317]" />

      {/* Main Content Area */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md bg-white rounded-[28px] border border-[#dee3e9] shadow-[0_4px_24px_rgba(20,22,26,0.06)] p-8 sm:p-10">
          
          {/* Header Brand */}
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center">
              <Image
                src="/landing/logo_dpupkp.png"
                alt="Logo DPUPKP Kota Yogyakarta"
                width={56}
                height={56}
                className="h-full w-full object-contain"
                priority
              />
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0a1317] tracking-tight">
              Portal Pegawai & Staf
            </h1>
            <p className="text-xs text-[#5d6c7b] mt-1">
              Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman
            </p>
          </div>

          {/* Banner Akses Publik / Buku Tamu */}
          <div className="mt-5 rounded-2xl bg-[#eff6ff] border border-[#bfdbfe] p-3.5 text-xs text-[#1e40af]">
            <div className="flex items-start gap-2">
              <FolderArchive className="h-4 w-4 text-[#0064e0] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#0064e0]">Pengunjung Publik / Tamu Eksternal?</p>
                <p className="mt-0.5 text-[11px] text-[#3b82f6] leading-relaxed">
                  Masyarakat umum tidak memerlukan akun login pegawai. Anda cukup mengisi buku tamu digital langsung di katalog.
                </p>
                <Link
                  href="/arsip"
                  className="inline-flex items-center gap-1 font-bold text-[#0064e0] hover:underline mt-1 text-[11px]"
                >
                  <span>Buka Katalog Arsip Publik</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>

          {/* Session Expired Notice */}
          {isExpired && !error && (
            <div
              className="mt-5 flex items-start gap-2.5 rounded-2xl bg-[#fffbeb] border border-[#fde68a] p-3.5 text-xs text-[#92400e] animate-fade-in"
              role="status"
            >
              <Clock className="w-4 h-4 shrink-0 mt-0.5 text-[#b45309]" />
              <div className="leading-relaxed">
                <p className="font-bold text-[#b45309]">Sesi Anda Telah Berakhir</p>
                <p className="mt-0.5 text-[11px] text-[#92400e]">
                  Sesi login otomatis berakhir setelah 8 jam kerja demi menjaga keamanan data dinas. Silakan masuk kembali.
                </p>
              </div>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div
              className="mt-5 flex items-start gap-2.5 rounded-2xl bg-[#fff0f2] border border-[#fca5a5] p-3.5 text-xs text-[#e41e3f] animate-fade-in"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-semibold">{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Identity Type Radio */}
            <div>
              <label className="block text-xs font-bold text-[#0a1317] uppercase tracking-wider mb-1.5">
                Tipe Identitas
              </label>
              <div className="flex items-center gap-4 mb-3">
                <label className="inline-flex items-center gap-2 text-xs text-[#444950]">
                  <input
                    type="radio"
                    name="login_identity_type"
                    value="NIP"
                    checked={identityType === "NIP"}
                    onChange={() => setIdentityType("NIP")}
                  />
                  NIP (ASN)
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#444950]">
                  <input
                    type="radio"
                    name="login_identity_type"
                    value="NIK"
                    checked={identityType === "NIK"}
                    onChange={() => setIdentityType("NIK")}
                  />
                  NIK (Non-ASN)
                </label>
              </div>
            </div>

            {/* Username Input */}
            <div>
              <label
                htmlFor="username"
                className="block text-xs font-bold text-[#0a1317] uppercase tracking-wider mb-1.5"
              >
                Nama Pengguna (NIP/NIK)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#8595a4]">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username akun dinas"
                  className="w-full pl-11 pr-4 py-2.5 text-xs rounded-full border border-[#dee3e9] bg-[#f1f4f7] text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <label
                htmlFor="password"
                className="block text-xs font-bold text-[#0a1317] uppercase tracking-wider mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#8595a4]">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full pl-11 pr-11 py-2.5 text-xs rounded-full border border-[#dee3e9] bg-[#f1f4f7] text-[#0a1317] placeholder:text-[#8595a4] focus:bg-white focus:border-[#0064e0] focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-[#8595a4] hover:text-[#0a1317]"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-full font-bold text-sm text-white bg-[#0a1317] hover:bg-[#20252b] active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Login</span>
                </>
              )}
            </button>
          </form>

          {/* Quick Fill Testing Credentials */}
          <div className="mt-6 pt-5 border-t border-[#dee3e9]">
            <p className="text-[11px] font-bold text-[#8595a4] uppercase tracking-wider mb-2.5 text-center">
              Akses Cepat Pengujian:
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => handleQuickFill("superadmin", "admin123")}
                className="py-2 px-2.5 rounded-xl border border-[#dee3e9] bg-[#f8fafc] hover:bg-[#f1f4f7] text-left transition-colors cursor-pointer"
              >
                <div className="font-bold text-[#0a1317]">Super Admin</div>
                <div className="text-[10px] text-[#5d6c7b] font-mono">superadmin / admin123</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill("bidang_binamarga", "user123")}
                className="py-2 px-2.5 rounded-xl border border-[#dee3e9] bg-[#f8fafc] hover:bg-[#f1f4f7] text-left transition-colors cursor-pointer"
              >
                <div className="font-bold text-[#0a1317]">Staff Bina Marga</div>
                <div className="text-[10px] text-[#5d6c7b] font-mono">bidang_binamarga / user123</div>
              </button>
            </div>
          </div>

          {/* Security Compliance Footer */}
          <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-[#8595a4]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#16a34a]" />
            <span>Terproteksi Enkripsi Sesi & Audit Trail Resmi</span>
          </div>

        </div>
      </div>

      {/* Footer Minimalis */}
      <footer className="py-6 px-4 text-center text-xs text-[#5d6c7b] border-t border-[#dee3e9] bg-white">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>© 2026 DPUPKP Kota Yogyakarta. Hak Cipta Dilindungi.</p>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <Link href="/" className="hover:text-[#0064e0] transition-colors">
              Beranda
            </Link>
            <Link href="/arsip" className="hover:text-[#0064e0] transition-colors">
              Katalog Arsip Publik
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full flex items-center justify-center bg-[#f8fafc]">
          <Loader2 className="w-8 h-8 animate-spin text-[#0064e0]" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

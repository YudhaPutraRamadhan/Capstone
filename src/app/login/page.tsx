"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  Lock,
  User,
  LogIn,
  Eye,
  EyeOff,
  AlertCircle,
  ShieldCheck,
  Check,
  Loader2,
  Clock,
  Globe,
  UserPlus,
  FileSpreadsheet,
} from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isExpired = searchParams.get("expired") === "1";
  const defaultPortal = searchParams.get("portal") === "eksternal" ? "eksternal" : "internal";

  const [portalType, setPortalType] = useState<"internal" | "eksternal">(defaultPortal);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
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

      // Pengguna eksternal langsung diarahkan ke portal arsip publik
      if (data.user?.role_id === 3) {
        router.push("/arsip");
      } else {
        router.push("/dashboard");
      }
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
      {/* Subtle top hairline */}
      <div className={`h-1.5 w-full transition-colors ${portalType === "internal" ? "bg-[#0a1317]" : "bg-[#0064e0]"}`} />

      {/* Main Content Area */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md bg-white rounded-[28px] border border-[#dee3e9] shadow-[0_4px_24px_rgba(20,22,26,0.06)] p-8 sm:p-10">
          
          {/* Dual Portal Switcher (Internal vs Eksternal) */}
          <div className="mb-6 rounded-2xl bg-[#f1f4f7] p-1 border border-[#dee3e9] flex">
            <button
              type="button"
              onClick={() => {
                setPortalType("internal");
                setError(null);
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs rounded-xl font-bold transition-all cursor-pointer ${
                portalType === "internal"
                  ? "bg-white text-[#0a1317] shadow-xs"
                  : "text-[#5d6c7b] hover:text-[#0a1317]"
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Pegawai Dinas (Internal)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPortalType("eksternal");
                setError(null);
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs rounded-xl font-bold transition-all cursor-pointer ${
                portalType === "eksternal"
                  ? "bg-[#0064e0] text-white shadow-xs"
                  : "text-[#5d6c7b] hover:text-[#0064e0]"
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Masyarakat (Eksternal)</span>
            </button>
          </div>

          {/* Header Brand */}
          <div className="flex flex-col items-center text-center">
            <div
              className={`w-14 h-14 rounded-full text-white flex items-center justify-center mb-4 shadow-sm transition-colors ${
                portalType === "internal" ? "bg-[#0a1317]" : "bg-[#0064e0]"
              }`}
            >
              {portalType === "internal" ? <Building2 className="w-7 h-7" /> : <Globe className="w-7 h-7" />}
            </div>

            <span className="text-[11px] font-bold tracking-wider uppercase text-[#5d6c7b] bg-[#f1f4f7] px-3.5 py-1 rounded-full border border-[#dee3e9] mb-2.5">
              Pemerintah Kota Yogyakarta
            </span>

            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0a1317] tracking-tight">
              {portalType === "internal" ? "Sistem Arsip Pegawai" : "Portal Arsip Publik"}
            </h1>
            <p className="text-xs text-[#5d6c7b] mt-1">
              {portalType === "internal"
                ? "Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman"
                : "Layanan Keterbukaan Informasi Arsip Proyek Strategis DPUPKP"}
            </p>
          </div>

          {/* Session Expired Notice */}
          {isExpired && !error && (
            <div
              className="mt-6 flex items-start gap-2.5 rounded-2xl bg-[#fffbeb] border border-[#fde68a] p-3.5 text-xs text-[#92400e] animate-fade-in"
              role="status"
            >
              <Clock className="w-4 h-4 shrink-0 mt-0.5 text-[#b45309]" />
              <div className="leading-relaxed">
                <p className="font-bold text-[#b45309]">Sesi Anda Telah Berakhir</p>
                <p className="mt-0.5 text-[11px] text-[#92400e]">
                  Sesi login otomatis berakhir setelah 8 jam demi menjaga keamanan data instansi. Silakan masuk kembali.
                </p>
              </div>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div
              className="mt-6 flex items-start gap-2.5 rounded-2xl bg-[#fff0f2] border border-[#fca5a5] p-3.5 text-xs text-[#e41e3f] animate-fade-in"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-semibold">{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {/* Username Input */}
            <div>
              <label
                htmlFor="username"
                className="block text-xs font-bold text-[#0a1317] uppercase tracking-wider mb-1.5"
              >
                Nama Pengguna (Username)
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
                  placeholder="Masukkan username akun"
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
              className={`w-full mt-2 flex items-center justify-center gap-2 rounded-full py-3 text-xs font-bold tracking-tight shadow-xs transition-colors cursor-pointer disabled:opacity-50 text-white ${
                portalType === "internal"
                  ? "bg-[#0a1317] hover:bg-[#2c3036]"
                  : "bg-[#0064e0] hover:bg-[#0051b3]"
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memvalidasi Kredensial...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>{portalType === "internal" ? "Masuk ke Sistem Kedinasan" : "Masuk ke Portal Publik"}</span>
                </>
              )}
            </button>
          </form>

          {/* Contextual Links based on portal */}
          {portalType === "eksternal" ? (
            <div className="mt-6 pt-5 border-t border-[#dee3e9] text-center space-y-2.5">
              <p className="text-xs text-[#5d6c7b]">
                Belum memiliki akun warga?{" "}
                <Link href="/register" className="font-bold text-[#0064e0] hover:underline inline-flex items-center gap-1">
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Daftar Akun Baru (Gratis)</span>
                </Link>
              </p>
              <div className="rounded-xl bg-[#f8fafc] border border-[#dee3e9] p-3 text-left">
                <p className="text-[11px] text-[#5d6c7b] flex items-center gap-1.5 font-semibold text-[#0a1317]">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#0064e0]" />
                  Akses Cepat Keterbukaan Informasi:
                </p>
                <p className="text-[10px] text-[#8595a4] mt-0.5">
                  Anda juga dapat langsung melihat seluruh tabel arsip 16 kolom tanpa perlu login.
                </p>
                <Link
                  href="/arsip"
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#0064e0] hover:underline"
                >
                  <span>Buka Tabel Arsip Digital Langsung &rarr;</span>
                </Link>
              </div>
            </div>
          ) : (
            /* Quick Fill Section for Demonstrations (Internal only) */
            <div className="mt-8 pt-6 border-t border-[#dee3e9]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#5d6c7b] text-center mb-3">
                Akses Pengujian Cepat Pegawai (Demo)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleQuickFill("superadmin", "admin123")}
                  className="flex flex-col items-center text-center p-3 rounded-[16px] border border-[#dee3e9] bg-[#f8fafc] hover:bg-[#f1f4f7] hover:border-[#ced0d4] transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0a1317]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#f7b928]" />
                    <span>Super Admin</span>
                  </div>
                  <span className="text-[10px] text-[#5d6c7b] mt-0.5">
                    superadmin / admin123
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFill("bidang_binamarga", "user123")}
                  className="flex flex-col items-center text-center p-3 rounded-[16px] border border-[#dee3e9] bg-[#f8fafc] hover:bg-[#f1f4f7] hover:border-[#ced0d4] transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0a1317]">
                    <Check className="w-3.5 h-3.5 text-[#31a24c]" />
                    <span>Staf Bidang BM</span>
                  </div>
                  <span className="text-[10px] text-[#5d6c7b] mt-0.5">
                    binamarga / user123
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer fine print */}
      <footer className="py-4 text-center text-[11px] text-[#8595a4] border-t border-[#dee3e9]">
        DPUPKP Kota Yogyakarta © 2026 • Sistem Digitalisasi Dokumen & Keterbukaan Informasi Publik
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f8fafc]" />}>
      <LoginForm />
    </Suspense>
  );
}

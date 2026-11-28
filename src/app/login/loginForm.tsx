"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { AlertCircle, ArrowRight, Clock, Eye, EyeOff, Loader2 } from "lucide-react";

const fieldClass = "min-h-12 w-full rounded-xl border border-steel/80 bg-canvas px-3.5 text-base text-ink-deep focus-visible:border-cobalt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt";

function loginError(response: Response) {
  switch (response.status) {
    case 400:
      return "Isi nama pengguna dan kata sandi, lalu coba lagi.";
    case 401:
      return "Nama pengguna atau kata sandi tidak cocok. Periksa keduanya, lalu coba lagi.";
    case 403:
      return "Permintaan login tidak dapat diproses. Muat ulang halaman, lalu coba lagi.";
    case 429: {
      const seconds = Number(response.headers.get("Retry-After"));
      return Number.isInteger(seconds) && seconds > 0
        ? `Terlalu banyak percobaan login. Coba lagi dalam ${seconds} detik.`
        : "Terlalu banyak percobaan login. Tunggu sebentar, lalu coba lagi.";
    }
    default:
      return "Layanan login sedang bermasalah. Coba lagi dalam beberapa saat.";
  }
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isExpired = searchParams?.get("expired") === "1";
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;

    const fields = new FormData(event.currentTarget);
    const username = String(fields.get("username") ?? "").trim();
    const password = String(fields.get("password") ?? "");
    if (!username || !password.trim()) {
      setError("Isi nama pengguna dan kata sandi, lalu coba lagi.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (!response.ok) {
        setError(loginError(response));
        setLoading(false);
        return;
      }

      const data = await response.json();
      router.push(data.mustChangePassword ? "/ganti-password" : "/dashboard");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung. Periksa koneksi jaringan, lalu coba lagi.");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background text-ink-deep">
      <main className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-4 sm:px-6 sm:py-9">
        <section aria-labelledby="login-title" className="mx-auto w-full max-w-md rounded-2xl border border-hairline-soft bg-canvas px-5 py-5 sm:px-8 sm:py-8">
          <div className="flex items-center gap-2.5">
            <Image
              src="/landing/logo_dpupkp.png"
              alt=""
              width={36}
              height={36}
              loading="eager"
              className="size-9 shrink-0 object-contain"
            />
            <span className="text-sm font-bold tracking-tight">DPUPKP Kota Yogyakarta</span>
          </div>

          <h1 id="login-title" className="mt-3 text-2xl leading-tight font-semibold tracking-tight sm:mt-5 sm:text-3xl">
            Login Pegawai
          </h1>

          {isExpired && !error && (
            <p role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>Sesi berakhir. Silakan login kembali.</span>
            </p>
          )}

          {error && (
            <p
              ref={errorRef}
              tabIndex={-1}
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900 focus:outline-2 focus:outline-offset-2 focus:outline-red-700"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </p>
          )}

          <form method="post" onSubmit={handleSubmit} className="mt-4 grid gap-3.5 sm:mt-5 sm:gap-4">
            <div>
              <label htmlFor="username" className="block text-sm font-semibold">Nama pengguna</label>
              <p id="username-hint" className="mt-0.5 mb-1.5 text-xs leading-snug text-steel">
                Gunakan username atau NIP/NIK jika terdaftar sebagai nama pengguna.
              </p>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby="username-hint"
                required
                className={fieldClass}
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-semibold">Kata sandi</label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  className={`${fieldClass} pe-13`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  aria-controls="password"
                  className="absolute inset-y-0 end-0 flex w-12 cursor-pointer items-center justify-center rounded-xl text-steel hover:text-ink-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
                >
                  {showPassword ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-cobalt px-4 text-sm font-bold text-white transition-colors hover:bg-cobalt-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:cursor-wait disabled:bg-cobalt-deep"
            >
              {loading && <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />}
              <span>{loading ? "Sedang login…" : "Login"}</span>
            </button>
            <span role="status" className="sr-only">{loading ? "Sedang login…" : ""}</span>
          </form>

          <p className="mt-3 text-sm leading-snug text-steel">
            Lupa kata sandi? Hubungi Super Admin.
          </p>

          <div className="mt-3 border-t border-hairline-soft pt-1.5 sm:mt-5">
            <Link
              href="/arsip"
              className="inline-flex min-h-11 items-center gap-2 rounded-sm py-2 text-sm font-semibold text-cobalt underline decoration-cobalt/40 underline-offset-4 hover:text-cobalt-deep hover:decoration-cobalt-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
            >
              Buka Katalog Arsip Publik
              <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </Link>
            <p className="text-sm leading-snug text-steel">Pengunjung cukup mengisi buku tamu di katalog.</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-hairline-soft bg-canvas px-4 text-sm text-steel">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 py-1.5 sm:px-4">
          <p>© 2026 DPUPKP Kota Yogyakarta</p>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-sm font-semibold underline-offset-4 hover:text-cobalt hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
          >
            Beranda
          </Link>
        </div>
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main role="status" className="flex min-h-dvh items-center justify-center bg-background text-steel">
          Memuat formulir login…
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

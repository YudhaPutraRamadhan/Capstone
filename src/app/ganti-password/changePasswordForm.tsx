"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_BYTES } from "@/lib/password-policy.mjs";

const fieldClass =
  "mt-1 w-full rounded-lg border border-[#dee3e9] px-3 py-2 text-[#1c1e21] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#164871]";

export default function ChangePasswordForm({ username }: { username: string }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const fields = new FormData(event.currentTarget);
    const currentPassword = fields.get("currentPassword");
    const newPassword = fields.get("newPassword");
    if (newPassword !== fields.get("confirmPassword")) {
      setError("Konfirmasi kata sandi belum cocok.");
      return;
    }

    setPending(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!response.ok) {
        const data = await response.json();
        setError(data.error || "Kata sandi gagal diganti.");
        return;
      }
      window.location.replace("/dashboard");
    } catch {
      setError("Gagal menghubungi server. Silakan coba kembali.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8fafc] px-4 py-10 text-[#1c1e21]">
      <section className="w-full max-w-md rounded-[28px] border border-[#dee3e9] bg-white p-7 shadow-sm sm:p-10">
        <h1 className="text-2xl font-bold">Ganti kata sandi</h1>
        <p className="mt-2 text-sm text-slate-600">
          Buat kata sandi pribadi sebelum membuka dashboard. Gunakan minimal {MIN_PASSWORD_LENGTH} karakter dan maksimal {MAX_PASSWORD_BYTES} byte.
        </p>
        <form className="mt-6 space-y-4" method="post" onSubmit={submit}>
          <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
          <label className="block text-sm font-medium">
            Kata sandi sementara
            <input className={fieldClass} type="password" name="currentPassword" autoComplete="current-password" required />
          </label>
          <label className="block text-sm font-medium">
            Kata sandi baru
            <input className={fieldClass} type="password" name="newPassword" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={MAX_PASSWORD_BYTES} required />
          </label>
          <label className="block text-sm font-medium">
            Konfirmasi kata sandi baru
            <input className={fieldClass} type="password" name="confirmPassword" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={MAX_PASSWORD_BYTES} required />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={pending} className="w-full rounded-lg bg-[#0a283c] px-4 py-2.5 font-semibold text-white hover:bg-[#164871] disabled:opacity-60">
            {pending ? "Menyimpan…" : "Simpan kata sandi"}
          </button>
          <Link href="/login" className="block text-center text-sm font-medium text-[#164871] underline">Kembali ke halaman masuk</Link>
        </form>
      </section>
    </main>
  );
}

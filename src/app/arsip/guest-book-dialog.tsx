"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import ModalDialog from "@/components/ModalDialog";
import { GUEST_PURPOSES, GUEST_REGIONS } from "@/lib/guest-options";

export default function GuestBookDialog({ onComplete, onDismiss }: { onComplete: () => void; onDismiss: () => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const fieldClass = "mt-1.5 min-h-11 w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-base font-normal text-ink-deep placeholder:text-steel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt";

  async function submitGuestBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/public/guest-book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Gagal menyimpan buku tamu.");
      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan buku tamu. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      labelledBy="guest-book-title"
      describedBy="guest-book-description"
      busy={submitting}
      onDismiss={onDismiss}
      className="max-w-md overflow-y-auto rounded-2xl bg-canvas p-5 sm:p-7"
    >
      <h2 id="guest-book-title" tabIndex={-1} data-dialog-autofocus className="text-2xl font-semibold tracking-tight">
        Buku Tamu Katalog
      </h2>
      <p id="guest-book-description" className="mt-2 text-sm leading-relaxed text-charcoal">
        Buku tamu membantu DPUPKP mencatat kunjungan. Hindari memasukkan alamat lengkap, nomor telepon, atau data pribadi lainnya.
      </p>

      {error && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <form onSubmit={submitGuestBook} className="mt-5 grid gap-3.5">
        <label className="min-w-0 text-sm font-semibold">
          Nama atau alias <span className="font-normal text-steel">(opsional)</span>
          <input id="guest-name" name="nama" type="text" maxLength={80} placeholder="Boleh dikosongkan" className={fieldClass} />
        </label>
        <label className="min-w-0 text-sm font-semibold">
          Wilayah domisili <span className="font-normal text-steel">(opsional)</span>
          <select id="guest-region" name="domisili" defaultValue="Tidak dicatat" className={fieldClass}>
            {GUEST_REGIONS.map((region) => <option key={region}>{region}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold">
          Keperluan
          <select name="keperluan" defaultValue="Melihat katalog" className={fieldClass}>
            {GUEST_PURPOSES.map((purpose) => <option key={purpose}>{purpose}</option>)}
          </select>
        </label>

        <div className="mt-1 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-hairline-soft pt-4 text-sm font-semibold">
          {submitting ? (
            <span aria-disabled="true" className="flex min-h-11 items-center px-2 text-steel">Ke beranda</span>
          ) : (
            <Link href="/" className="flex min-h-11 items-center rounded-md px-2 text-charcoal hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-cobalt">
              Ke beranda
            </Link>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="min-h-11 rounded-md bg-cobalt px-4 text-white hover:bg-cobalt-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:opacity-60"
          >
            {submitting ? "Menyimpan…" : "Buka katalog"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

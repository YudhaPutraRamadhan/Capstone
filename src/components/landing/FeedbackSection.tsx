"use client";

import { useRef, useState } from "react";
import SectionHeading from "@/components/landing/ui/SectionHeading";
import { validatePersonName, validateContact, validateProjectText } from "@/lib/utils";
import { Send, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

const CATEGORIES = [
  "Infrastruktur Jalan & Jembatan",
  "Drainase & Pengendalian Banjir",
  "Kawasan Permukiman & Rusunawa",
  "Bangunan Gedung & Penataan Kota",
  "Penerangan Jalan Umum (PJU)",
  "Pengelolaan Air Limbah (PAL)",
  "Layanan Sistem & Transparansi",
  "Lainnya",
];

type FeedbackField = "nama" | "kontak" | "pesan";

const inputStyle = "w-full rounded-xl border border-hairline bg-canvas px-3.5 py-3 text-base text-ink-deep placeholder:text-steel aria-invalid:border-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt";

export default function FeedbackSection() {
  const [selectedCategory, setSelectedCategory] = useState(CATEGORIES[0]);
  const [fields, setFields] = useState({ nama: "", kontak: "", pesan: "" });
  const { nama, kontak, pesan } = fields;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<FeedbackField | null>(null);
  const [success, setSuccess] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const successHeading = useRef<HTMLHeadingElement>(null);

  const updateField = (field: FeedbackField, value: string) => {
    setFields((previous) => ({ ...previous, [field]: value }));
    if (field === invalidField) {
      setInvalidField(null);
      setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setInvalidField(null);
    const showFieldError = (field: FeedbackField, message: string) => {
      setError(message);
      setInvalidField(field);
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[name=${field}]`)?.focus());
    };

    if (nama.trim()) {
      const namaCheck = validatePersonName("Nama Anda", nama, 3, false);
      if (!namaCheck.valid) {
        showFieldError("nama", namaCheck.message);
        return;
      }
    }

    if (kontak.trim()) {
      const kontakCheck = validateContact(kontak, false);
      if (!kontakCheck.valid) {
        showFieldError("kontak", kontakCheck.message);
        return;
      }
    }

    const pesanCheck = validateProjectText("Pesan aspirasi / saran", pesan, 10, true, 2);
    if (!pesanCheck.valid) {
      showFieldError("pesan", pesanCheck.message);
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/public/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama_pengirim: nama,
          kontak_pengirim: kontak,
          kategori: selectedCategory,
          pesan: pesan.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Gagal mengirimkan aspirasi Anda.");
      }

      setSuccess(true);
      requestAnimationFrame(() => successHeading.current?.focus());
      setFields({ nama: "", kontak: "", pesan: "" });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan pada jaringan.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="aspirasi-warga" tabIndex={-1} aria-labelledby="judul-aspirasi-warga" className="bg-background py-13 sm:py-18">
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-7 px-5 sm:gap-9 sm:px-8">
        <SectionHeading
          id="judul-aspirasi-warga"
          title="Kritik, Saran & Aspirasi Warga"
          description="Sampaikan evaluasi, laporan kondisi fisik infrastruktur, atau masukan untuk peningkatan transparansi pembangunan di Kota Yogyakarta."
          align="center"
        />

        <div className="w-full max-w-3xl rounded-2xl border border-hairline-soft bg-canvas p-4 sm:p-8">
          {success ? (
            <div className="flex flex-col items-center justify-center py-10 text-center animate-fade-in">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#eefbf0] text-[#31a24c]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 ref={successHeading} tabIndex={-1} className="mt-4 text-xl font-bold text-ink-deep">
                Aspirasi Berhasil Terkirim!
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-steel">
                Terima kasih atas partisipasi aktif Anda. Masukan Anda telah tercatat dalam sistem repositori dan akan ditinjau oleh tim teknis DPUPKP Kota Yogyakarta.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSuccess(false);
                  requestAnimationFrame(() => formRef.current?.querySelector<HTMLInputElement>("input:checked")?.focus());
                }}
                className="mt-6 inline-flex min-h-11 items-center rounded-full border border-hairline px-5 text-sm font-bold text-ink-deep transition-colors hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
              >
                <span>Kirim Masukan Lainnya</span>
              </button>
            </div>
          ) : (
            <form ref={formRef} onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div id="feedback-error" role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                  <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span className="font-medium leading-relaxed">{error}</span>
                </div>
              )}

              {/* Kategori Selector */}
              <fieldset className="min-w-0">
                <legend className="mb-2.5 text-sm font-semibold text-ink-deep">
                  Topik / Sektor Pembangunan
                </legend>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => (
                    <label key={cat} className="cursor-pointer">
                      <input
                        className="peer sr-only"
                        type="radio"
                        name="kategori"
                        value={cat}
                        checked={selectedCategory === cat}
                        onChange={() => setSelectedCategory(cat)}
                      />
                      <span className="flex min-h-11 items-center rounded-full border border-hairline-soft bg-background px-3.5 py-2 text-sm leading-snug font-medium text-charcoal hover:border-cobalt peer-checked:border-cobalt peer-checked:bg-cobalt peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cobalt">
                        {cat}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {/* Data Pengirim (Opsional) */}
              <div className="grid gap-4 border-t border-hairline-soft pt-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="feedback-name" className="mb-1.5 block text-sm font-semibold text-charcoal">
                    Nama Anda <span className="text-steel font-normal">(Opsional)</span>
                  </label>
                  <input
                    id="feedback-name"
                    name="nama"
                    type="text"
                    autoComplete="name"
                    value={nama}
                    aria-invalid={invalidField === "nama" || undefined}
                    aria-describedby={invalidField === "nama" ? "feedback-error" : undefined}
                    onChange={(e) => updateField("nama", e.target.value)}
                    placeholder="Warga Yogyakarta / Anonim"
                    maxLength={150}
                    className={inputStyle}
                  />
                </div>

                <div>
                  <label htmlFor="feedback-contact" className="mb-1.5 block text-sm font-semibold text-charcoal">
                    Kontak / Email / No. WhatsApp <span className="text-steel font-normal">(Opsional)</span>
                  </label>
                  <input
                    id="feedback-contact"
                    name="kontak"
                    type="text"
                    value={kontak}
                    aria-invalid={invalidField === "kontak" || undefined}
                    aria-describedby={invalidField === "kontak" ? "feedback-error" : undefined}
                    onChange={(e) => updateField("kontak", e.target.value)}
                    placeholder="Email atau nomor WhatsApp"
                    maxLength={150}
                    className={inputStyle}
                  />
                </div>
              </div>

              {/* Isi Kritik & Saran */}
              <div>
                <label htmlFor="feedback-message" className="mb-1.5 block text-sm font-semibold text-ink-deep">
                  Isi Kritik, Saran atau Laporan Lapangan <span aria-hidden="true" className="text-red-700">*</span>
                </label>
                <textarea
                  id="feedback-message"
                  name="pesan"
                  required
                  maxLength={3000}
                  rows={4}
                  value={pesan}
                  aria-invalid={invalidField === "pesan" || undefined}
                  aria-describedby={invalidField === "pesan" ? "feedback-error feedback-message-help" : "feedback-message-help"}
                  onChange={(e) => updateField("pesan", e.target.value)}
                  placeholder="Tuliskan masukan atau kebutuhan perbaikan di wilayah Anda"
                  className={inputStyle}
                />
                <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-steel">
                  <span id="feedback-message-help">Masukkan 10–3000 karakter.</span>
                  <span>{pesan.length}/3000 karakter</span>
                </div>
              </div>

              {/* Tombol Submit */}
              <div className="pt-2 flex items-center justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-cobalt px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-cobalt-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:opacity-55"
                >
                  {loading ? (
                    <>
                      <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                      <span>Mengirimkan...</span>
                    </>
                  ) : (
                    <>
                      <Send aria-hidden="true" className="size-4" />
                      <span>Kirimkan Aspirasi</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

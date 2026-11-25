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
    <section id="aspirasi-warga" className="scroll-mt-20 border-t border-[#dee3e9] bg-[#ffffff] py-16 sm:py-24">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Kanal Partisipasi Publik"
          title="Kritik, Saran & Aspirasi Warga"
          description="Sampaikan evaluasi, laporan kondisi fisik infrastruktur, atau masukan untuk peningkatan transparansi pembangunan di Kota Yogyakarta."
          align="center"
        />

        <div className="mt-10 rounded-[28px] border border-[#dee3e9] bg-[#ffffff] p-6 shadow-sm sm:p-10">
          {success ? (
            <div className="flex flex-col items-center justify-center py-10 text-center animate-fade-in">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#eefbf0] text-[#31a24c]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 ref={successHeading} tabIndex={-1} className="mt-4 text-xl font-bold text-[#0a1317]">
                Aspirasi Berhasil Terkirim!
              </h3>
              <p className="mt-2 max-w-md text-sm text-[#5d6c7b] leading-relaxed">
                Terima kasih atas partisipasi aktif Anda. Masukan Anda telah tercatat dalam sistem repositori dan akan ditinjau oleh tim teknis DPUPKP Kota Yogyakarta.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSuccess(false);
                  requestAnimationFrame(() => formRef.current?.querySelector<HTMLInputElement>("input:checked")?.focus());
                }}
                className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#dee3e9] bg-[#f1f4f7] px-6 py-2.5 text-xs font-bold text-[#0a1317] hover:bg-[#e4e6eb] transition-colors"
              >
                <span>Kirim Masukan Lainnya</span>
              </button>
            </div>
          ) : (
            <form ref={formRef} onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div id="feedback-error" role="alert" className="flex items-start gap-2.5 rounded-[16px] bg-[#fff0f2] border border-[#fca5a5] p-3.5 text-xs text-red-800">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span className="font-medium leading-relaxed">{error}</span>
                </div>
              )}

              {/* Kategori Selector */}
              <fieldset className="min-w-0">
                <legend className="block text-xs font-bold uppercase tracking-wider text-[#0a1317] mb-2.5">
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
                      <span className="block rounded-full border border-hairline-soft bg-surface-soft px-3.5 py-1.5 text-xs font-semibold text-charcoal hover:bg-[#e4e6eb] peer-checked:border-cobalt peer-checked:bg-cobalt peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cobalt">
                        {cat}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {/* Data Pengirim (Opsional) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2 border-t border-[#f1f4f7]">
                <div>
                  <label htmlFor="feedback-name" className="block text-xs font-semibold text-[#444950] mb-1.5">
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
                    className="w-full rounded-[14px] border border-[#dee3e9] bg-[#ffffff] px-4 py-2.5 text-xs text-[#0a1317] placeholder:text-steel focus:border-[#0064e0] focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="feedback-contact" className="block text-xs font-semibold text-[#444950] mb-1.5">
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
                    placeholder="contoh: warga@gmail.com / 0812xxx"
                    maxLength={150}
                    className="w-full rounded-[14px] border border-[#dee3e9] bg-[#ffffff] px-4 py-2.5 text-xs text-[#0a1317] placeholder:text-steel focus:border-[#0064e0] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Isi Kritik & Saran */}
              <div className="pt-2 border-t border-[#f1f4f7]">
                <label htmlFor="feedback-message" className="block text-xs font-bold uppercase tracking-wider text-[#0a1317] mb-1.5">
                  Isi Kritik, Saran atau Laporan Lapangan <span aria-hidden="true" className="text-[#e41e3f]">*</span>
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
                  placeholder="Tuliskan ulasan, kritik konstruktif, atau informasi kebutuhan perbaikan infrastruktur di wilayah Anda (minimal 10 karakter)..."
                  className="w-full rounded-[16px] border border-[#dee3e9] bg-[#ffffff] p-4 text-xs text-[#0a1317] placeholder:text-steel focus:border-[#0064e0] focus:outline-none leading-relaxed transition-colors"
                />
                <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-steel">
                  <span id="feedback-message-help">Masukkan 10–3000 karakter.</span>
                  <span>{pesan.length}/3000 karakter</span>
                </div>
              </div>

              {/* Tombol Submit */}
              <div className="pt-2 flex items-center justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0064e0] px-6 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#0457cb] disabled:opacity-50 transition-colors"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Mengirimkan...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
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

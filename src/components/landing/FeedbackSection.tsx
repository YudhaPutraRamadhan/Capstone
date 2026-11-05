"use client";

import { useState } from "react";
import SectionHeading from "@/components/landing/ui/SectionHeading";
import { validatePersonName, validateContact, validateProjectText } from "@/lib/utils";
import { Send, CheckCircle2, AlertCircle, Loader2, Sparkles } from "lucide-react";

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

export default function FeedbackSection() {
  const [selectedCategory, setSelectedCategory] = useState(CATEGORIES[0]);
  const [nama, setNama] = useState("");
  const [kontak, setKontak] = useState("");
  const [pesan, setPesan] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (nama.trim()) {
      const namaCheck = validatePersonName("Nama Anda", nama, 3, false);
      if (!namaCheck.valid) {
        setError(namaCheck.message);
        return;
      }
    }

    if (kontak.trim()) {
      const kontakCheck = validateContact(kontak, false);
      if (!kontakCheck.valid) {
        setError(kontakCheck.message);
        return;
      }
    }

    const pesanCheck = validateProjectText("Pesan aspirasi / saran", pesan, 10, true, 2);
    if (!pesanCheck.valid) {
      setError(pesanCheck.message);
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
      setNama("");
      setKontak("");
      setPesan("");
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
              <h3 className="mt-4 text-xl font-bold text-[#0a1317]">
                Aspirasi Berhasil Terkirim!
              </h3>
              <p className="mt-2 max-w-md text-sm text-[#5d6c7b] leading-relaxed">
                Terima kasih atas partisipasi aktif Anda. Masukan Anda telah tercatat dalam sistem repositori dan akan ditinjau oleh tim teknis DPUPKP Kota Yogyakarta.
              </p>
              <button
                type="button"
                onClick={() => setSuccess(false)}
                className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#dee3e9] bg-[#f1f4f7] px-6 py-2.5 text-xs font-bold text-[#0a1317] hover:bg-[#e4e6eb] transition-colors"
              >
                <span>Kirim Masukan Lainnya</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="flex items-start gap-2.5 rounded-[16px] bg-[#fff0f2] border border-[#fca5a5] p-3.5 text-xs text-[#e41e3f]">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span className="font-medium leading-relaxed">{error}</span>
                </div>
              )}

              {/* Kategori Selector */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#0a1317] mb-2.5">
                  1. Pilih Topik / Sektor Pembangunan
                </label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => {
                    const isSelected = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                          isSelected
                            ? "bg-[#0064e0] text-white shadow-xs"
                            : "bg-[#f1f4f7] text-[#444950] border border-[#dee3e9] hover:bg-[#e4e6eb] hover:text-[#0a1317]"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Data Pengirim (Opsional) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2 border-t border-[#f1f4f7]">
                <div>
                  <label className="block text-xs font-semibold text-[#444950] mb-1.5">
                    Nama Anda <span className="text-[#8595a4] font-normal">(Opsional)</span>
                  </label>
                  <input
                    type="text"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Warga Yogyakarta / Anonim"
                    maxLength={150}
                    className="w-full rounded-[14px] border border-[#dee3e9] bg-[#ffffff] px-4 py-2.5 text-xs text-[#0a1317] placeholder-[#8595a4] focus:border-[#0064e0] focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#444950] mb-1.5">
                    Kontak / Email / No. WhatsApp <span className="text-[#8595a4] font-normal">(Opsional)</span>
                  </label>
                  <input
                    type="text"
                    value={kontak}
                    onChange={(e) => setKontak(e.target.value)}
                    placeholder="contoh: warga@gmail.com / 0812xxx"
                    maxLength={150}
                    className="w-full rounded-[14px] border border-[#dee3e9] bg-[#ffffff] px-4 py-2.5 text-xs text-[#0a1317] placeholder-[#8595a4] focus:border-[#0064e0] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Isi Kritik & Saran */}
              <div className="pt-2 border-t border-[#f1f4f7]">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#0a1317] mb-1.5">
                  2. Isi Kritik, Saran atau Laporan Lapangan <span className="text-[#e41e3f]">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  value={pesan}
                  onChange={(e) => setPesan(e.target.value)}
                  placeholder="Tuliskan ulasan, kritik konstruktif, atau informasi kebutuhan perbaikan infrastruktur di wilayah Anda (minimal 10 karakter)..."
                  className="w-full rounded-[16px] border border-[#dee3e9] bg-[#ffffff] p-4 text-xs text-[#0a1317] placeholder-[#8595a4] focus:border-[#0064e0] focus:outline-none leading-relaxed transition-colors"
                />
                <div className="mt-1 flex items-center justify-between text-[11px] text-[#8595a4]">
                  <span>Pesan disampaikan langsung ke basis data pengawasan DPUPKP</span>
                  <span>{pesan.length}/3000 karakter</span>
                </div>
              </div>

              {/* Tombol Submit */}
              <div className="pt-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-[#5d6c7b]">
                  <Sparkles className="h-3.5 w-3.5 text-[#0064e0]" />
                  <span>Transparansi & Akuntabilitas Publik</span>
                </div>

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

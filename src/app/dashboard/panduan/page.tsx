"use client";

import Link from "next/link";
import {
  BookOpen,
  Shield,
  FileCheck,
  Mail,
  MapPin,
  HelpCircle,
  CheckCircle2,
  XCircle,
  FileText,
  Building,
} from "lucide-react";

export default function PanduanPenggunaPage() {
  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="pb-4 border-b border-[#dee3e9]">
        <div className="flex items-center gap-2 text-xs text-[#5d6c7b] mb-1.5 font-medium">
          <Link href="/dashboard" className="hover:text-[#0064e0] transition">
            Dashboard
          </Link>
          <span>/</span>
          <span className="text-[#0a1317] font-bold">Bantuan & Panduan</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#0a1317] flex items-center gap-2.5 tracking-tight">
          <BookOpen className="w-6 h-6 text-[#0064e0]" />
          Panduan Penggunaan Sistem Arsip Proyek Strategis
        </h1>
        <p className="text-xs text-[#5d6c7b] mt-1">
          Petunjuk teknis pengoperasian sistem pengarsipan digital terintegrasi berbasis Role-Based Access Control (RBAC) pada Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman Kota Yogyakarta.
        </p>
      </div>

      {/* Overview Card (Meta ink-deep promo card) */}
      <div className="bg-[#0a1317] text-white rounded-[28px] p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-block px-3 py-1 bg-white/10 rounded-full text-[11px] font-bold uppercase tracking-wider text-[#dee3e9] border border-white/15">
              Sistem Digitalisasi Dokumen
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold leading-snug tracking-tight">
              Sentralisasi Arsip Kontrak & Teknis DPUPKP Kota Yogyakarta
            </h2>
            <p className="text-[#dee3e9] text-xs leading-relaxed">
              Sistem ini dirancang untuk mempermudah penatausahaan, penelusuran riwayat berkas, serta pengamanan arsip proyek fisik dan sarana prasarana kota secara transparan antar-bidang dan unit pelaksana teknis.
            </p>
          </div>
          <div className="bg-white/5 p-5 rounded-[20px] border border-white/10 flex-shrink-0">
            <Building className="w-8 h-8 text-white mb-2" />
            <div className="text-[11px] text-[#8595a4] font-medium">Pemerintah Kota Yogyakarta</div>
            <div className="text-xs font-bold text-white">DPUPKP Yogyakarta</div>
          </div>
        </div>
      </div>

      {/* Section 1: Peran & Hak Akses (RBAC) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="p-2 bg-purple-50 text-purple-700 rounded-lg">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              1. Matriks Peran & Hak Akses (RBAC)
            </h2>
            <p className="text-xs text-slate-500">
              Perbedaan wewenang operasional antara peran Super Admin dan User Biasa (Staf Bidang/UPT)
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4">Fitur / Hak Akses</th>
                <th className="py-3 px-4 text-center">Super Admin (role_id: 1)</th>
                <th className="py-3 px-4 text-center">User Biasa (role_id: 2)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr className="hover:bg-slate-50">
                <td className="py-3 px-4 font-medium">Melihat Seluruh Data Proyek & Arsip</td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                    <CheckCircle2 className="w-4 h-4" /> Ya (Semua Bidang)
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                    <CheckCircle2 className="w-4 h-4" /> Ya (Semua Bidang)
                  </span>
                </td>
              </tr>
              <tr className="hover:bg-slate-50">
                <td className="py-3 px-4 font-medium">Mengunduh Dokumen / Berkas</td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                    <CheckCircle2 className="w-4 h-4" /> Ya (Semua Berkas)
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                    <CheckCircle2 className="w-4 h-4" /> Ya (Semua Berkas)
                  </span>
                </td>
              </tr>
              <tr className="hover:bg-slate-50">
                <td className="py-3 px-4 font-medium">Tambah Arsip Proyek Baru</td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                    <CheckCircle2 className="w-4 h-4" /> Ya (Bisa pilih bidang manapun)
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-blue-700 font-semibold text-xs">
                    <CheckCircle2 className="w-4 h-4" /> Ya (Khusus bidang sendiri)
                  </span>
                </td>
              </tr>
              <tr className="hover:bg-slate-50">
                <td className="py-3 px-4 font-medium">Mengubah (Edit) Data & Berkas Proyek</td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                    <CheckCircle2 className="w-4 h-4" /> Ya (Semua Proyek)
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-blue-700 font-semibold text-xs">
                    <CheckCircle2 className="w-4 h-4" /> Hanya Proyek Bidangnya
                  </span>
                </td>
              </tr>
              <tr className="hover:bg-slate-50">
                <td className="py-3 px-4 font-medium">Menghapus Arsip Proyek</td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                    <CheckCircle2 className="w-4 h-4" /> Ya (Izin Penuh)
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-red-600 font-semibold text-xs">
                    <XCircle className="w-4 h-4" /> Tidak Diizinkan
                  </span>
                </td>
              </tr>
              <tr className="hover:bg-slate-50">
                <td className="py-3 px-4 font-medium">Dashboard Statistik & Grafik Analitik</td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                    <CheckCircle2 className="w-4 h-4" /> Tampil Lengkap
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-slate-500 font-medium text-xs">
                    Langsung Tabel Data
                  </span>
                </td>
              </tr>
              <tr className="hover:bg-slate-50">
                <td className="py-3 px-4 font-medium">Kelola Akun & Pengguna Sistem</td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                    <CheckCircle2 className="w-4 h-4" /> Ya (/dashboard/users)
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1 text-red-600 font-semibold text-xs">
                    <XCircle className="w-4 h-4" /> Tidak Ada Akses
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Standar 6 Berkas Dokumen Proyek */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="p-2 bg-blue-50 text-blue-700 rounded-lg">
            <FileCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              2. Standar 6 Jenis Dokumen Arsip Proyek
            </h2>
            <p className="text-xs text-slate-500">
              Setiap arsip proyek strategis di DPUPKP mencakup 6 dokumen wajib untuk memenuhi status &quot;Lengkap&quot;
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-800">
                1. SPK
              </span>
              <h3 className="text-sm font-bold text-slate-900">Surat Perintah Kerja</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Surat perjanjian / kontrak kerja sama antara Pejabat Pembuat Komitmen (PPK) dengan penyedia jasa pelaksana konstruksi atau pengadaan.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-800">
                2. SPMK
              </span>
              <h3 className="text-sm font-bold text-slate-900">Surat Perintah Mulai Kerja</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Surat resmi penanda dimulainya perhitungan waktu pelaksanaan pekerjaan fisik di lapangan oleh pihak kontraktor.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-800">
                3. BA
              </span>
              <h3 className="text-sm font-bold text-slate-900">Berita Acara (PHO / FHO)</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Dokumen pengesahan serah terima pertama (Provisional Hand Over) atau serah terima akhir pekerjaan setelah masa pemeliharaan tuntas.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-800">
                4. SPEKTEK
              </span>
              <h3 className="text-sm font-bold text-slate-900">Spesifikasi Teknis</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Rincian syarat teknis material, metode pengerjaan, dan standar pengujian mutu konstruksi yang disepakati dalam kontrak.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-800">
                5. RAB
              </span>
              <h3 className="text-sm font-bold text-slate-900">Rencana Anggaran Biaya</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Rincian kuantitas, harga satuan pekerjaan (HSP), dan total rekapitulasi biaya pekerjaan dalam format spreadsheet (.xlsx) atau PDF.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-xs font-bold rounded bg-blue-100 text-blue-800">
                6. ASB DRAWING
              </span>
              <h3 className="text-sm font-bold text-slate-900">As-Built Drawing</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Gambar kerja terlaksana akhir yang menggambarkan kondisi aktual bangunan atau infrastruktur terbangun pasca-konstruksi (.dwg/.pdf).
            </p>
          </div>
        </div>
      </div>

      {/* Section 3: Langkah Operasional */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              3. Panduan Langkah Operasional
            </h2>
            <p className="text-xs text-slate-500">
              Alur kerja umum dalam menggunakan sistem pengarsipan
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex gap-4">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center flex-shrink-0 text-sm">
              1
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Menambah Arsip Proyek Baru
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Buka menu <strong className="text-slate-800">&quot;Tambah Arsip&quot;</strong>. Lengkapi 9 kolom informasi registrasi dan kegiatan. Anda dapat langsung mengunggah dokumen yang sudah siap, atau menyimpannya terlebih dahulu dan melengkapi berkasnya kemudian.
              </p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center flex-shrink-0 text-sm">
              2
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Pencarian dan Filter Dokumen
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Di halaman tabel utama, gunakan kotak pencarian cepat untuk mencari nama proyek, lokasi, atau kode arsip. Anda juga dapat memfilter daftar berdasarkan Tahun Anggaran dan Unit Kerja / Bidang terkait.
              </p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center flex-shrink-0 text-sm">
              3
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Memperbarui Data & Mengganti Dokumen (Edit)
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Klik tombol <strong className="text-slate-800">&quot;Ubah&quot;</strong> pada detail proyek yang bersangkutan. Anda dapat mengunggah file revisi baru tanpa menghapus data sebelumnya. Status kelengkapan dokumen akan otomatis diperbarui.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: Kontak Dukungan Teknis */}
      <div className="bg-slate-50 rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center gap-2 text-slate-900 font-bold">
          <HelpCircle className="w-5 h-5 text-blue-600" />
          <h3>Pusat Dukungan Teknis & Layanan Bantuan</h3>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          Bila Anda mengalami kendala login, kesalahan penempatan data bidang, atau memerlukan pemulihan hak akses akun, silakan hubungi pengelola sistem:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs">
          <div className="bg-white p-3.5 rounded-lg border border-slate-200 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <Building className="w-4 h-4 text-blue-600" />
              <span>Unit Pengelola</span>
            </div>
            <p className="text-slate-600">
              Sub Bagian Umum & Kepegawaian / Tim Pengelola TIK DPUPKP Kota Yogyakarta
            </p>
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-slate-200 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <MapPin className="w-4 h-4 text-blue-600" />
              <span>Alamat Kantor</span>
            </div>
            <p className="text-slate-600">
              Jl. Kenari No. 56, Kompleks Balai Kota Timoho, Kemantren Umbulharjo, Kota Yogyakarta 55165
            </p>
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-slate-200 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <Mail className="w-4 h-4 text-blue-600" />
              <span>Kontak Resmi</span>
            </div>
            <p className="text-slate-600">
              Email: <strong>dpupkp@jogjakota.go.id</strong>
              <br />
              Telepon: (0274) 515865 / 515866
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

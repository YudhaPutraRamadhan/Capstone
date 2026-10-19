import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Masuk | Sistem Arsip Proyek Strategis - DPUPKP Kota Yogyakarta",
  description:
    "Halaman Masuk Sistem Pengelolaan Arsip Proyek Strategis Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman Kota Yogyakarta",
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center">
      {children}
    </div>
  );
}

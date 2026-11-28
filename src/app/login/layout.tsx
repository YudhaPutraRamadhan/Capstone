import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Login | Sistem Arsip Pekerjaan - DPUPKP Kota Yogyakarta",
  description:
    "Halaman Login Sistem Pengelolaan Arsip Pekerjaan Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman Kota Yogyakarta",
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

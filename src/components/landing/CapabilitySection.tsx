import { Check, FileCheck, ShieldCheck, X } from "lucide-react";
import {
  JENIS_DOKUMEN,
  KEUNGGULAN,
  MATRIKS_RBAC,
} from "@/lib/landing-content";
import SectionHeading from "./ui/SectionHeading";

/**
 * Bagian kapabilitas sistem: matriks RBAC, standar dokumen wajib, dan
 * keunggulan implementasi.
 */
export default function CapabilitySection() {
  return (
    <section id="kapabilitas" className="bg-[#f8fafc] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Kapabilitas"
          title="Cara Kerja Sistem"
          description="Akses berbasis peran ditegakkan di sisi server, seluruh lampiran proyek terindeks dalam enam kategori dokumen baku, dan seluruh arsip tersimpan pada satu basis data relasional."
        />

        {/* --- Matriks RBAC --- */}
        <div className="mt-12 overflow-hidden rounded-2xl border border-[#dee3e9] bg-white shadow-[0_1px_3px_rgba(20,22,26,0.04)]">
          <div className="flex items-center gap-2.5 border-b border-[#dee3e9] bg-[#f1f4f7] px-5 py-4">
            <ShieldCheck className="h-5 w-5 text-[#0064e0]" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-[#0a1317]">
                Matriks Hak Akses (Role-Based Access Control)
              </h3>
              <p className="text-[11px] text-[#5d6c7b]">
                1 akun Super Admin dan 9 akun User Biasa lintas bidang, UPT,
                dan Sekretariat.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#dee3e9] text-[11px] uppercase tracking-wider text-[#5d6c7b]">
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Hak Akses
                  </th>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Super Admin
                  </th>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    User Biasa
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f4f7]">
                {MATRIKS_RBAC.map((row) => {
                  const ditolak = row.userBiasa.startsWith("Tidak");
                  return (
                    <tr key={row.aksi} className="align-top">
                      <th
                        scope="row"
                        className="px-5 py-3.5 text-xs font-semibold text-[#1c1e21]"
                      >
                        {row.aksi}
                      </th>
                      <td className="px-5 py-3.5 text-xs">
                        <span className="inline-flex items-start gap-1.5 text-[#1c1e21]">
                          <Check
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#31a24c]"
                            aria-hidden="true"
                          />
                          {row.superAdmin}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <span className="inline-flex items-start gap-1.5">
                          {ditolak ? (
                            <X
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e41e3f]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Check
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0064e0]"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className={
                              ditolak ? "text-[#e41e3f]" : "text-[#1c1e21]"
                            }
                          >
                            {row.userBiasa}
                          </span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* --- Enam dokumen wajib --- */}
        <div className="mt-12">
          <div className="flex items-center gap-2.5">
            <FileCheck className="h-5 w-5 text-[#0064e0]" aria-hidden="true" />
            <h3 className="text-lg font-bold tracking-tight text-[#0a1317]">
              Standar Enam Dokumen Wajib per Proyek
            </h3>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5d6c7b]">
            Setiap proyek wajib dilampirkan enam kategori dokumen berikut.
            Kelengkapan lampiran terindeks otomatis sehingga proyek yang belum
            lengkap dapat segera ditindaklanjuti.
          </p>

          <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {JENIS_DOKUMEN.map((doc) => (
              <li
                key={doc.code}
                className="rounded-2xl border border-[#dee3e9] bg-white p-5 shadow-[0_1px_3px_rgba(20,22,26,0.04)]"
              >
                <span className="inline-block rounded-md bg-[#0a1317] px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                  {doc.code}
                </span>
                <h4 className="mt-3 text-sm font-bold text-[#0a1317]">
                  {doc.label}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5d6c7b]">
                  {doc.desc}
                </p>
              </li>
            ))}
          </ul>
        </div>

        {/* --- Keunggulan --- */}
        <div className="mt-16">
          <h3 className="text-lg font-bold tracking-tight text-[#0a1317]">
            Keunggulan Dibandingkan Sistem Sebelumnya
          </h3>

          <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {KEUNGGULAN.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="rounded-2xl border border-[#dee3e9] bg-white p-5 shadow-[0_1px_3px_rgba(20,22,26,0.04)]"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f1f4f7] text-[#0064e0]">
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <h4 className="mt-3 text-sm font-bold text-[#0a1317]">
                    {item.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5d6c7b]">
                    {item.desc}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

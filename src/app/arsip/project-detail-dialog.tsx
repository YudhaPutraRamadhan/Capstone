"use client";

import { useEffect, useState } from "react";
import { Copy, ExternalLink, X } from "lucide-react";
import ModalDialog from "@/components/ModalDialog";
import type { PublicProjectItem } from "@/app/api/public/projects/route";
import type { PublicDocumentStatuses } from "@/app/api/public/projects/[id]/documents/route";
import { formatRupiah } from "@/lib/utils";

const DOCUMENT_LABELS = {
  file_spk: "Surat Perintah Kerja (SPK)",
  file_spmk: "Surat Perintah Mulai Kerja (SPMK)",
  file_ba: "Berita Acara",
  file_spektek: "Spesifikasi Teknis",
  file_rab: "Rencana Anggaran Biaya (RAB)",
  file_asb_drawing: "Gambar As-Built",
} satisfies Record<keyof PublicDocumentStatuses, string>;

const STATUS_LABELS = {
  found: "Berkas ditemukan",
  recorded: "Tercatat, berkas belum terverifikasi",
  unrecorded: "Belum tercatat",
};

function ProjectMetadata({ items }: { items: { label: string; value: string | number }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 text-sm sm:gap-x-7">
      {items.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-steel">{label}</dt>
          <dd className="mt-0.5 font-medium wrap-anywhere">{value || "–"}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function ProjectDetailDialog({ project, onDismiss }: { project: PublicProjectItem; onDismiss: () => void }) {
  const [documents, setDocuments] = useState<PublicDocumentStatuses | null>(null);
  const [documentsFailed, setDocumentsFailed] = useState(false);
  const [documentCheck, setDocumentCheck] = useState(0);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copying" | "copied" | "failed">("idle");
  const projectValue = formatRupiah(Number(project.nilai_proyek) || 0);
  const details = [
    { label: "Nomor registrasi arsip", value: project.kode_arsip },
    { label: "Kode klasifikasi arsip", value: project.kode_klasifikasi_arsip ?? "–" },
    { label: "Tahun anggaran", value: project.tahun },
    { label: "Bidang / UPT", value: project.division_name },
    { label: "Lokasi", value: project.lokasi },
    { label: "Nilai proyek", value: projectValue },
  ];
  const classifications = [
    { label: "Program", value: project.program },
    { label: "Kegiatan", value: project.kegiatan },
    { label: "Subkegiatan", value: project.sub_kegiatan },
  ];

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/public/projects/${project.id}/documents`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Status dokumen tidak dapat diperiksa.");
        const data = await response.json() as { documents: PublicDocumentStatuses };
        if (!controller.signal.aborted) setDocuments(data.documents);
      })
      .catch(() => {
        if (!controller.signal.aborted) setDocumentsFailed(true);
      });
    return () => controller.abort();
  }, [project.id, documentCheck]);

  async function copyProjectInfo() {
    setCopyStatus("copying");
    const text = [
      "Permohonan informasi PPID",
      `Nama proyek: ${project.nama_proyek}`,
      ...[...details, ...classifications].map(({ label, value }) => `${label}: ${value || "–"}`),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  }

  return (
    <ModalDialog
      labelledBy="ppid-title"
      onDismiss={onDismiss}
      dismissOnBackdrop
      className="max-w-2xl overflow-hidden rounded-2xl bg-canvas"
    >
      <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <header className="flex max-h-[36dvh] shrink-0 items-start gap-2 border-b border-hairline-soft py-4 pr-3 pl-5 sm:px-6">
          <h2 id="ppid-title" className="max-h-[calc(36dvh-2rem)] min-w-0 flex-1 self-center overflow-y-auto text-xl leading-snug font-semibold tracking-tight wrap-anywhere sm:text-2xl">
            {project.nama_proyek}
          </h2>
          <button
            type="button"
            aria-label="Tutup dialog PPID"
            data-dialog-autofocus
            onClick={onDismiss}
            className="grid size-11 shrink-0 place-items-center rounded-md text-charcoal hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-cobalt"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <div data-project-details className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          <ProjectMetadata items={details} />

          <section aria-labelledby="document-status-title" className="mt-5 border-t border-hairline-soft pt-4">
            <h3 id="document-status-title" className="font-semibold">Status dokumen</h3>
            <p className="mt-1 text-sm leading-relaxed text-charcoal">
              Ajukan permohonan ke PPID Kota Yogyakarta untuk meminta salinan dokumen.
            </p>
            <div role="status" className={documents ? "sr-only" : "mt-3 text-sm text-steel"}>
              {documents ? "Status dokumen telah dimuat." : documentsFailed ? "Status dokumen gagal dimuat." : "Memeriksa status dokumen…"}
            </div>
            {documentsFailed && (
              <button
                type="button"
                className="min-h-11 rounded-md font-semibold text-cobalt-deep underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-cobalt"
                onClick={() => { setDocumentsFailed(false); setDocumentCheck((current) => current + 1); }}
              >
                Coba lagi
              </button>
            )}
            {documents && (
              <ul className="mt-3 divide-y divide-hairline-soft border-y border-hairline-soft text-sm">
                {(Object.keys(DOCUMENT_LABELS) as Array<keyof PublicDocumentStatuses>).map((field) => (
                  <li key={field} className="grid gap-0.5 py-2.5 sm:grid-cols-[1fr_13rem] sm:gap-3">
                    <span className="font-medium">{DOCUMENT_LABELS[field]}</span>
                    <span className={documents[field] === "found" ? "text-emerald-800" : "text-charcoal"}>
                      {STATUS_LABELS[documents[field]]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="project-scope-title" className="mt-6">
            <h3 id="project-scope-title" className="mb-3 font-semibold">Lingkup pekerjaan</h3>
            <ProjectMetadata items={classifications} />
            {project.deskripsi_singkat && (
              <p className="mt-3 text-sm leading-relaxed wrap-anywhere whitespace-pre-line text-charcoal">{project.deskripsi_singkat}</p>
            )}
          </section>
        </div>

        <footer className="shrink-0 border-t border-hairline-soft bg-canvas px-5 py-3 sm:px-6">
          <div role="status" className="text-sm">
            {copyStatus === "copied" && <p className="mb-2 text-emerald-800">Rincian proyek disalin.</p>}
            {copyStatus === "failed" && <p className="mb-2 text-red-800">Penyalinan otomatis gagal. Salin rincian proyek secara manual.</p>}
          </div>
          <div className="flex flex-col gap-2 text-sm font-semibold sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={copyProjectInfo}
              disabled={copyStatus === "copying"}
              className="flex min-h-11 items-center justify-center gap-2 rounded-md border border-hairline px-3 hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:opacity-60"
            >
              <Copy aria-hidden="true" className="size-4" />
              {copyStatus === "copying" ? "Menyalin…" : "Salin rincian proyek"}
            </button>
            <a
              href="https://ppid.jogjakota.go.id/fo/information_service?page=Permohonan-Informasi"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 items-center justify-center gap-2 rounded-md bg-cobalt px-4 text-white hover:bg-cobalt-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
            >
              Minta salinan via PPID
              <ExternalLink aria-hidden="true" className="size-4" />
              <span className="sr-only">(tab baru)</span>
            </a>
          </div>
        </footer>
      </div>
    </ModalDialog>
  );
}

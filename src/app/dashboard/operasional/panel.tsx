"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, RotateCcw } from "lucide-react";
import PageHeader from "@/components/dashboard/PageHeader";

interface Status {
  at: string;
  app: string;
  database: string;
  environment: string;
  resources: {
    memory: { usedPercent: number; status: string };
    process: { rssBytes: number; uptimeSeconds: number };
    disks: { label: string; usedPercent: number | null; freeBytes: number | null; status: string }[];
    logging: { written: number; writeErrors: number };
  };
  retention: { hot_audit: string; held_audit: string; expired_guest: string; held_guest: string; archives: string };
}

function statusLabel(value: string) {
  return value === "ok" ? "good" : value;
}

function statusTone(value: string) {
  if (value === "ok") return "text-emerald-800";
  if (value === "warning") return "text-amber-800";
  if (value === "critical") return "text-red-800";
  return "text-steel";
}

export default function OperationsPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      setUpdating(true);
      const response = await fetch("/api/operations", { cache: "no-store", signal });
      if (!response.ok) throw new Error("Status tidak tersedia. Periksa layanan dan database.");
      setStatus(await response.json());
      setError("");
    } catch (error) {
      if (!signal?.aborted) setError(error instanceof Error ? error.message : "Pemantauan gagal.");
    } finally {
      if (!signal?.aborted) setUpdating(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const first = setTimeout(() => { void refresh(controller.signal); }, 0);
    const timer = setInterval(() => { void refresh(controller.signal); }, 30000);
    return () => { controller.abort(); clearTimeout(first); clearInterval(timer); };
  }, [refresh]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pemantauan Sistem"
        icon={Activity}
        breadcrumb="Pemantauan Sistem"
        description="Periksa layanan, penggunaan RAM, penyimpanan, dan catatan operasional. Data diperbarui setiap 30 detik."
        actions={
          <button type="button" disabled={updating} onClick={() => void refresh()} className="dash-button">
            <RotateCcw aria-hidden="true" className={`size-4 ${updating ? "animate-spin" : ""}`} />
            Perbarui
          </button>
        }
      />

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">{error}{status && " Data terakhir dapat kedaluwarsa."}</p>}
      {!status && !error && <p role="status" className="dash-panel p-5 text-steel">Memuat status sistem…</p>}
      {status && (
        <>
          <section aria-labelledby="service-status-title" className="dash-panel">
            <div className="px-4 py-4 sm:px-5">
              <h2 id="service-status-title" className="font-semibold">Status layanan</h2>
              <p className="mt-1 text-sm text-steel">
                {status.environment} · {new Date(status.at).toLocaleString("id-ID")} · Uptime {Math.floor(status.resources.process.uptimeSeconds / 60)} menit
              </p>
            </div>
            <dl className="grid divide-y divide-hairline-soft border-t border-hairline-soft sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {[
                { name: "Aplikasi", state: status.app, usage: null },
                { name: "PostgreSQL", state: status.database, usage: null },
                { name: "RAM host", state: status.resources.memory.status, usage: status.resources.memory.usedPercent },
              ].map(({ name, state, usage }) => (
                <div key={name} className="px-4 py-3 sm:px-5">
                  <dt className="text-sm text-steel">{name}</dt>
                  <dd className="mt-1 flex items-baseline gap-2 font-semibold tabular-nums">
                    {usage !== null && <span className="text-lg">{usage}%</span>}
                    <span className={statusTone(state)}>{statusLabel(state)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="storage-status-title" className="dash-panel p-4 sm:p-5">
            <h2 id="storage-status-title" className="font-semibold">Penyimpanan</h2>
            <ul className="mt-2 divide-y divide-hairline-soft">
              {status.resources.disks.map((disk) => (
                <li key={disk.label} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium wrap-anywhere">{disk.label}</p>
                    <p className="mt-0.5 text-steel tabular-nums">{disk.usedPercent === null ? "Belum terpantau" : `${disk.usedPercent}% terpakai`}{disk.freeBytes !== null && ` · ${(disk.freeBytes / 1024 ** 3).toFixed(1)} GiB kosong`}</p>
                  </div>
                  <span className={`font-medium ${statusTone(disk.status)}`}>{statusLabel(disk.status)}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="audit-status-title" className="dash-panel space-y-2 p-4 text-sm leading-relaxed text-charcoal sm:p-5">
            <h2 id="audit-status-title" className="text-base font-semibold text-ink-deep">Audit dan privasi</h2>
            <p>Audit aktif: {status.retention.hot_audit} · Paket arsip: {status.retention.archives} · Data tamu melewati draf 90 hari: {status.retention.expired_guest}</p>
            <p>Legal hold: {status.retention.held_audit} audit, {status.retention.held_guest} tamu. Retensi teknis masih draf. Penghapusan memerlukan kebijakan resmi.</p>
            <p>Log proses: {status.resources.logging.written} tercatat, {status.resources.logging.writeErrors} gagal ditulis.</p>
            <p className="text-steel">Pemantauan dari mesin lain diperlukan untuk mendeteksi ketika server berhenti.</p>
          </section>
        </>
      )}
    </div>
  );
}

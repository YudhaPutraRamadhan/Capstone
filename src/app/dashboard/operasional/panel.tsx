"use client";
import { useCallback, useEffect, useState } from "react";

interface Status {
  at: string; app: string; database: string; environment: string;
  resources: { memory: { usedPercent: number; status: string }; process: { rssBytes: number; uptimeSeconds: number };
    disks: { label: string; usedPercent: number | null; freeBytes: number | null; status: string }[];
    logging: { written: number; writeErrors: number } };
  retention: { hot_audit: string; held_audit: string; expired_guest: string; held_guest: string; archives: string };
}
export default function OperationsPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/operations", { cache: "no-store" });
      if (!response.ok) throw new Error("Status tidak tersedia; periksa layanan dan database.");
      setStatus(await response.json()); setError("");
    } catch (error) { setError(error instanceof Error ? error.message : "Monitoring gagal."); }
  }, []);
  useEffect(() => { const first = setTimeout(() => { void refresh(); }, 0); const timer = setInterval(() => { void refresh(); }, 30000);
    return () => { clearTimeout(first); clearInterval(timer); }; }, [refresh]);
  return <main className="space-y-5 p-4 sm:p-8">
    <div className="flex items-center justify-between"><h1 className="text-2xl font-bold text-slate-900">Status Operasional</h1>
      <button className="rounded-xl bg-slate-900 px-4 py-2 text-sm text-white" onClick={() => void refresh()}>Perbarui</button></div>
    <p className="text-sm text-slate-600">Status diperbarui setiap 30 detik. Monitoring dari mesin lain tetap diperlukan untuk mendeteksi server mati.</p>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error} Data terakhir dapat kedaluwarsa.</p>}
    {status && <>
      <p className="text-xs text-slate-500">{status.environment} · {new Date(status.at).toLocaleString("id-ID")} · uptime {Math.floor(status.resources.process.uptimeSeconds / 60)} menit</p>
      <div className="grid gap-4 sm:grid-cols-3">{[["Aplikasi", status.app], ["PostgreSQL", status.database], ["RAM host", `${status.resources.memory.usedPercent}% · ${status.resources.memory.status}`]].map(([label, value]) =>
        <article key={label} className="rounded-2xl border bg-white p-5"><h2 className="text-sm text-slate-500">{label}</h2><p className="mt-2 text-lg font-bold">{value}</p></article>)}</div>
      <h2 className="text-lg font-semibold">Penyimpanan</h2>
      <div className="grid gap-4 sm:grid-cols-3">{status.resources.disks.map((disk) => <article key={disk.label} className="rounded-2xl border bg-white p-5">
        <h3 className="font-semibold">{disk.label}</h3><p>{disk.usedPercent === null ? "Belum terpantau" : `${disk.usedPercent}% terpakai`}</p>
        <p className="text-sm text-slate-600">{disk.freeBytes === null ? "Atur direktori pemantauan" : `${(disk.freeBytes / 1024 ** 3).toFixed(1)} GiB kosong`} · {disk.status}</p></article>)}</div>
      <section className="rounded-2xl border bg-white p-5"><h2 className="font-semibold">Audit dan privasi</h2>
        <p className="mt-2 text-sm">Audit aktif: {status.retention.hot_audit} · paket arsip: {status.retention.archives} · data tamu melewati draf 90 hari: {status.retention.expired_guest}</p>
        <p className="text-sm">Legal hold: {status.retention.held_audit} audit, {status.retention.held_guest} tamu. Retensi teknis masih draf; penghapusan memerlukan kebijakan resmi.</p>
        <p className="mt-2 text-sm">Log proses: {status.resources.logging.written} tercatat, {status.resources.logging.writeErrors} gagal ditulis.</p></section>
    </>}
  </main>;
}

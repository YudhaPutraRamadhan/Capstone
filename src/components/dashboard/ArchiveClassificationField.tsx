"use client";

import { useEffect, useId, useState } from "react";
import type { ArchiveClassification } from "@/types";

interface Props {
  value: string;
  onChange: (code: string) => void;
  required?: boolean;
}

type SearchResult = { term: string; matches: ArchiveClassification[]; error?: boolean };

export default function ArchiveClassificationField({ value, onChange, required = false }: Props) {
  const id = useId();
  const [search, setSearch] = useState("");
  const [result, setResult] = useState<SearchResult>();
  const term = search.trim() || value || "600";
  const current = result?.term === term ? result : undefined;
  const matches = current?.matches ?? [];
  const selected = matches.find(({ code }) => code === value);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/archive-classifications?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Gagal memuat klasifikasi.");
        const matches: ArchiveClassification[] = await response.json();
        if (!controller.signal.aborted) setResult({ term, matches });
      } catch {
        if (!controller.signal.aborted) setResult({ term, matches: [], error: true });
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  return (
    <div className="col-span-full min-w-0 space-y-2">
      <label htmlFor={id} className="dash-label">
        Kode Klasifikasi Arsip {required && <span className="text-red-600">*</span>}
      </label>
      <p id={`${id}-hint`} className="text-xs text-steel">
        Pilih kode sesuai Lampiran Perwal Yogyakarta Nomor 23 Tahun 2024. Pada kode <code>600.1.8</code>,
        tiga digit awal (<code>600</code>) adalah klasifikasi primer, <code>1</code> adalah sekunder,
        dan <code>8</code> adalah rincian Pembangunan Jalan.
      </p>
      <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <input
          type="search"
          aria-label="Cari kode atau uraian klasifikasi"
          className="dash-field"
          placeholder="600.1.8 atau Pembangunan Jalan"
          value={search}
          maxLength={100}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
        />
        <select
          id={id}
          aria-describedby={`${id}-hint`}
          className="dash-field min-w-0"
          value={value}
          required={required}
          onChange={(event) => {
            onChange(event.target.value);
            setSearch("");
          }}
        >
          <option value="" disabled>Pilih kode klasifikasi arsip</option>
          {value && !selected && <option value={value}>{value}</option>}
          {matches.map(({ code, title }) => <option key={code} value={code}>{code} — {title}</option>)}
        </select>
      </div>
      <p role="status" className="text-xs text-steel">
        {current?.error ? "Daftar klasifikasi gagal dimuat. Ubah kata pencarian untuk mencoba lagi."
          : !current ? "Memuat daftar klasifikasi…"
          : selected ? `${selected.code} — ${selected.title} (hlm. ${selected.source_page}).`
          : matches.length === 0 ? "Tidak ada klasifikasi yang cocok."
          : !required && !value && !search ? "Arsip lama ini belum memiliki klasifikasi."
          : `${matches.length} hasil. Persempit pencarian untuk menemukan rincian kode.`}
      </p>
    </div>
  );
}

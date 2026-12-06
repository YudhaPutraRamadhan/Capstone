"use client";

import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { ArrowUpRight, Newspaper, Pencil, Plus, Trash2 } from "lucide-react";
import ModalDialog from "@/components/ModalDialog";
import PageHeader from "@/components/dashboard/PageHeader";
import { isProjectNewsUrl, NEWS_LIMITS, type ProjectNews } from "@/lib/project-news-fields";

type Action = { kind: "edit"; item: ProjectNews | null } | { kind: "delete"; item: ProjectNews };

const labelClass = "grid min-w-0 gap-1.5 text-sm font-semibold text-ink-deep";
const fieldClass = "dash-field font-normal";
const errorClass = "rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900";

export default function NewsManager({ initialNews }: { initialNews: ProjectNews[] }) {
  const [news, setNews] = useState(initialNews);
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const addButton = useRef<HTMLButtonElement>(null);
  const actionButton = useRef<HTMLButtonElement>(null);
  const titleInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (action?.kind === "edit") titleInput.current?.focus();
  }, [action]);

  function open(next: Action, event: MouseEvent<HTMLButtonElement>) {
    actionButton.current = event.currentTarget;
    setError("");
    setNotice("");
    setAction(next);
  }

  function close(focusAdd = false) {
    const ref = focusAdd ? addButton : actionButton;
    setAction(null);
    setError("");
    requestAnimationFrame(() => ref.current?.focus());
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || busy) return;
    const { item, kind } = action;
    const fields = new FormData(event.currentTarget);
    const payload = kind === "delete" ? { version: item.version } : {
      title: fields.get("title"),
      summary: fields.get("summary"),
      source: fields.get("source"),
      url: fields.get("url"),
      published: fields.get("publication") === "published",
      version: item?.version,
    };

    setBusy(true);
    setError("");
    try {
      const response = await fetch(item ? `/api/project-news/${item.id}` : "/api/project-news", {
        method: kind === "delete" ? "DELETE" : item ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Perubahan belum tersimpan. Silakan coba lagi.");

      if (kind === "delete") {
        setNews((current) => current.filter(({ id }) => id !== item.id));
        setNotice("Warta berhasil dihapus.");
      } else {
        const saved = data.news as ProjectNews;
        setNews((current) => item ? current.map((entry) => entry.id === saved.id ? saved : entry) : [saved, ...current]);
        setNotice(saved.published ? "Warta tersimpan dan tampil di beranda." : "Warta tersimpan sebagai draf.");
      }
      close(kind === "delete");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Perubahan belum tersimpan. Silakan coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kelola Warta Proyek"
        icon={Newspaper}
        description="Kelola ringkasan dan tautan berita yang tampil di beranda publik."
        actions={<>
          <a href="/#berita-proyek" target="_blank" rel="noopener noreferrer" className="dash-button">
            Lihat di beranda <ArrowUpRight aria-hidden="true" className="size-4" />
          </a>
          <button ref={addButton} type="button" disabled={!!action} className="dash-primary"
            onClick={(event) => open({ kind: "edit", item: null }, event)}>
            <Plus aria-hidden="true" className="size-4" /> Tambah warta
          </button>
        </>}
      />

      <div role="status" className={notice ? undefined : "sr-only"}>
        {notice && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">{notice}</p>}
      </div>

      {action?.kind === "edit" && (
        <section className="dash-panel space-y-4 p-4 sm:p-5" aria-labelledby="warta-form-title">
          <h2 id="warta-form-title" className="text-lg font-semibold text-ink-deep">{action.item ? "Ubah warta" : "Tambah warta"}</h2>
          <form className="space-y-4" onSubmit={submit}>
            {error && <p role="alert" className={errorClass}>{error}</p>}
            <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
              <label className={`${labelClass} sm:col-span-2`}>
                Judul
                <input ref={titleInput} name="title" required maxLength={NEWS_LIMITS.title} className={fieldClass} defaultValue={action.item?.title} />
              </label>
              <label className={`${labelClass} sm:col-span-2`}>
                Ringkasan
                <textarea name="summary" required maxLength={NEWS_LIMITS.summary} rows={3} className={fieldClass} defaultValue={action.item?.summary} />
              </label>
              <label className={labelClass}>
                Nama sumber
                <input name="source" required maxLength={NEWS_LIMITS.source} className={fieldClass} defaultValue={action.item?.source} />
              </label>
              <label className={labelClass}>
                Tautan sumber
                <input name="url" type="url" required maxLength={NEWS_LIMITS.url} className={fieldClass}
                  placeholder="https://…" defaultValue={action.item?.url} />
              </label>
              <label className={labelClass}>
                Status publikasi
                <select name="publication" className={fieldClass} defaultValue={action.item?.published ? "published" : "draft"}>
                  <option value="draft">Draf</option>
                  <option value="published">Terbit di beranda</option>
                </select>
              </label>
            </fieldset>
            <div className="flex flex-wrap justify-end gap-2 border-t border-hairline-soft pt-4">
              <button type="button" className="dash-button" disabled={busy} onClick={() => close()}>Batal</button>
              <button type="submit" className="dash-primary" disabled={busy}>{busy ? "Menyimpan…" : "Simpan warta"}</button>
            </div>
          </form>
        </section>
      )}

      <section className="dash-panel" aria-labelledby="daftar-warta-title">
        <div className="flex items-baseline justify-between gap-3 border-b border-hairline-soft px-4 py-3 sm:px-5">
          <h2 id="daftar-warta-title" className="font-semibold text-ink-deep">Daftar warta</h2>
          <span className="text-sm tabular-nums text-steel">{news.length} warta</span>
        </div>
        {news.length === 0 ? (
          <p className="px-4 py-8 text-sm text-steel sm:px-5">Belum ada warta. Gunakan tombol Tambah warta untuk membuat entri pertama.</p>
        ) : (
          <ul className="divide-y divide-hairline-soft">
            {news.map((item) => (
              <li key={item.id} className="grid min-w-0 gap-3 px-4 py-4 sm:px-5 md:grid-cols-[minmax(0,1fr)_6rem_auto] md:items-center md:gap-5">
                <div className="min-w-0">
                  <h3 className="wrap-anywhere text-sm font-semibold text-ink-deep">{item.title}</h3>
                  {isProjectNewsUrl(item.url) ? (
                    <a href={item.url} target="_blank" rel="noopener noreferrer"
                      className="mt-1 inline-flex max-w-full items-center gap-1 text-sm text-cobalt-deep underline-offset-2 hover:underline">
                      <span className="wrap-anywhere">{item.source}</span><ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0" />
                    </a>
                  ) : <p className="mt-1 text-sm text-steel">{item.source}</p>}
                </div>
                <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${item.published ? "bg-emerald-50 text-emerald-900" : "bg-surface-soft text-charcoal"}`}>
                  {item.published ? "Terbit" : "Draf"}
                </span>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="dash-button" disabled={!!action}
                    aria-label={`Ubah warta ${item.title}`} onClick={(event) => open({ kind: "edit", item }, event)}>
                    <Pencil aria-hidden="true" className="size-4" /> Ubah
                  </button>
                  <button type="button" className="dash-button" disabled={!!action}
                    aria-label={`Hapus warta ${item.title}`} onClick={(event) => open({ kind: "delete", item }, event)}>
                    <Trash2 aria-hidden="true" className="size-4" /> Hapus
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {action?.kind === "delete" && (
        <ModalDialog labelledBy="warta-delete-title" describedBy="warta-delete-description" busy={busy}
          className="dashboard-workspace max-w-md overflow-y-auto rounded-xl bg-canvas p-5 backdrop:overflow-hidden backdrop:overscroll-contain sm:p-6"
          onDismiss={() => close()}>
          <h2 id="warta-delete-title" className="text-lg font-semibold text-ink-deep">Hapus warta?</h2>
          <p id="warta-delete-description" className="mt-2 wrap-anywhere text-sm leading-relaxed text-steel">
            Warta <strong className="text-ink-deep">{action.item.title}</strong> akan dihapus permanen dari daftar.
          </p>
          {error && <p role="alert" className={`mt-4 ${errorClass}`}>{error}</p>}
          <form onSubmit={submit} className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" data-dialog-autofocus className="dash-button" disabled={busy} onClick={() => close()}>Batal</button>
            <button type="submit" disabled={busy}
              className="inline-flex min-h-[2.625rem] items-center justify-center rounded-lg bg-red-700 px-3.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-55">
              {busy ? "Menghapus…" : "Hapus warta"}
            </button>
          </form>
        </ModalDialog>
      )}
    </div>
  );
}

import { ArchiveAccessError } from "@/lib/archive-access";
import { writeActorActivity } from "@/lib/audit";
import { getSession, isSuperAdmin } from "@/lib/auth";
import { query, queryOne, withTransaction } from "@/lib/db";
import type { ProjectNewsCoverChange } from "@/lib/project-news-cover";
import { isProjectNewsUrl, NEWS_LIMITS, type ProjectNews, type ProjectNewsFields } from "@/lib/project-news-fields";
import type { SessionUser } from "@/types";

function coverColumns(isPublic: boolean) {
  const prefix = isPublic ? "/api/public/project-news/" : "/api/project-news/";
  return `CASE WHEN cover_image IS NOT NULL THEN '${prefix}' || id || '/cover?v=' || version
               ELSE cover_asset END AS "coverUrl", cover_alt AS "coverAlt"`;
}

const NEWS_COLUMNS = `id, title, summary, source, url, published, version, ${coverColumns(false)}`;
type PublishedProjectNews = Pick<ProjectNews, "id" | "title" | "summary" | "source" | "url" | "coverUrl" | "coverAlt">;

export function listProjectNews() {
  return query<ProjectNews>(`SELECT ${NEWS_COLUMNS} FROM project_news ORDER BY id DESC`);
}

export async function listPublishedProjectNews() {
  const rows = await query<PublishedProjectNews>(
    `SELECT id, title, summary, source, url, ${coverColumns(true)} FROM project_news WHERE published ORDER BY id DESC`,
  );
  return rows.filter(({ url }) => isProjectNewsUrl(url));
}

export async function requireProjectNewsAdmin(): Promise<SessionUser> {
  const user = await getSession();
  if (!user) throw new ArchiveAccessError(401, "Silakan login terlebih dahulu.");
  if (!isSuperAdmin(user)) throw new ArchiveAccessError(403, "Hanya Super Admin yang dapat mengelola warta.");
  return user;
}

export function projectNewsError(error: unknown) {
  if (error instanceof ArchiveAccessError) return Response.json({ error: error.message }, { status: error.status });
  console.error("Project news error:", error);
  return Response.json({ error: "Warta tidak dapat diproses. Silakan coba lagi." }, { status: 500 });
}

function readField(value: unknown, field: keyof typeof NEWS_LIMITS, label: string): string {
  const text = typeof value === "string" ? value.trim() : "";
  const limit = NEWS_LIMITS[field];
  if (!text || text.length > limit || text.includes("\u0000")) {
    throw new ArchiveAccessError(400, `${label} wajib diisi dengan maksimal ${limit} karakter.`);
  }
  return text;
}

export function readProjectNewsInput(body: Record<string, unknown>): ProjectNewsFields {
  const title = readField(body.title, "title", "Judul");
  const summary = readField(body.summary, "summary", "Ringkasan");
  const source = readField(body.source, "source", "Nama sumber");
  const url = readField(body.url, "url", "Tautan sumber");
  if (!isProjectNewsUrl(url)) throw new ArchiveAccessError(400, "Masukkan tautan sumber HTTP atau HTTPS yang valid.");
  if (typeof body.published !== "boolean") throw new ArchiveAccessError(400, "Pilih status publikasi warta.");

  return { title, summary, source, url, published: body.published };
}

export function readProjectNewsId(id: string) {
  const newsId = /^\d+$/.test(id) ? Number(id) : NaN;
  if (!Number.isInteger(newsId) || newsId < 1 || newsId > 2147483647) {
    throw new ArchiveAccessError(400, "ID warta tidak valid.");
  }
  return newsId;
}

export function readProjectNewsRevision(id: string, version: unknown) {
  const newsId = readProjectNewsId(id);
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1 || version > 2147483647) {
    throw new ArchiveAccessError(400, "Versi warta tidak valid.");
  }
  return { id: newsId, version };
}

function requireCurrentNews<T>(row: T | undefined): T {
  if (!row) throw new ArchiveAccessError(409, "Warta sudah berubah atau dihapus. Muat ulang halaman sebelum mencoba lagi.");
  return row;
}

export async function readProjectNewsCover(id: number, isPublic: boolean) {
  const cover = await queryOne<{ cover_image: Buffer }>(
    `SELECT cover_image FROM project_news
     WHERE id = $1 AND cover_image IS NOT NULL AND (NOT $2::boolean OR published)`,
    [id, isPublic],
  );
  if (!cover) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(Uint8Array.from(cover.cover_image), {
    headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" },
  });
}

export async function createProjectNews(actor: SessionUser, news: ProjectNewsFields, cover: ProjectNewsCoverChange) {
  return withTransaction(async (client) => {
    const { rows: [created] } = await client.query<ProjectNews>(
      `INSERT INTO project_news (title, summary, source, url, published, cover_image, cover_alt)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${NEWS_COLUMNS}`,
      [news.title, news.summary, news.source, news.url, news.published, cover.image ?? null, cover.image ? cover.alt ?? "" : ""],
    );
    await writeActorActivity(client, actor, {
      action: "CREATE_PROJECT_NEWS", entityType: "PROJECT_NEWS", entityId: created.id,
      description: news.published ? "Membuat dan menerbitkan warta proyek." : "Menyimpan draf warta proyek.",
    });
    return created;
  });
}

export async function updateProjectNews(
  actor: SessionUser, id: number, version: number, news: ProjectNewsFields, cover: ProjectNewsCoverChange,
) {
  return withTransaction(async (client) => {
    const { rows: [row] } = await client.query<ProjectNews>(
      `UPDATE project_news SET title = $3, summary = $4, source = $5, url = $6,
                              published = $7, version = version + 1,
                              cover_image = CASE WHEN $8 THEN $9::bytea ELSE cover_image END,
                              cover_asset = CASE WHEN $8 THEN NULL ELSE cover_asset END,
                              cover_alt = CASE WHEN $8 THEN COALESCE($10, '')
                                               ELSE COALESCE($10, cover_alt) END
       WHERE id = $1 AND version = $2 RETURNING ${NEWS_COLUMNS}`,
      [id, version, news.title, news.summary, news.source, news.url, news.published,
        cover.image !== undefined, cover.image ?? null, cover.alt ?? null],
    );
    const updated = requireCurrentNews(row);
    await writeActorActivity(client, actor, {
      action: "UPDATE_PROJECT_NEWS", entityType: "PROJECT_NEWS", entityId: id,
      description: news.published ? "Memperbarui warta proyek dengan status terbit." : "Memperbarui warta proyek dengan status draf.",
    });
    return updated;
  });
}

export async function deleteProjectNews(actor: SessionUser, id: number, version: number) {
  await withTransaction(async (client) => {
    const { rows: [deleted] } = await client.query(
      "DELETE FROM project_news WHERE id = $1 AND version = $2 RETURNING id", [id, version],
    );
    requireCurrentNews(deleted);
    await writeActorActivity(client, actor, {
      action: "DELETE_PROJECT_NEWS", entityType: "PROJECT_NEWS", entityId: id, description: "Menghapus warta proyek.",
    });
  });
}

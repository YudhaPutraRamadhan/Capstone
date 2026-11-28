import { lstat } from "node:fs/promises";
import { extname, join } from "node:path";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { ARCHIVE_FILE_FIELDS, canArchive, type ArchiveFileField } from "@/lib/archive-authorization";
import { attachmentFilename } from "@/lib/attachment-access";
import { queryOne } from "@/lib/db";
import { getUploadDirectory } from "@/lib/upload-storage";
import { getAllowedExtensionsForDocType } from "@/lib/utils";

type DocumentStatus = "found" | "recorded" | "unrecorded";
export type PublicDocumentStatuses = Record<ArchiveFileField, DocumentStatus>;

async function documentStatus(directory: string, field: ArchiveFileField, reference: string | null): Promise<DocumentStatus> {
  if (!reference?.trim()) return "unrecorded";
  const filename = attachmentFilename(reference);
  if (!filename || !getAllowedExtensionsForDocType(field.slice(5)).includes(extname(filename).toLowerCase())) {
    return "recorded";
  }

  // Only count regular files in uploads. Do not follow symlinks or read contents.
  const stats = await lstat(/* turbopackIgnore: true */ join(directory, filename)).catch(() => null);
  return stats?.isFile() && stats.size > 0 ? "found" : "recorded";
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = { "Cache-Control": "no-store" };
  try {
    if (!canArchive(await getSession(), "view", undefined, "public")) {
      return NextResponse.json({ error: "Akses katalog ditolak." }, { status: 403, headers });
    }
    const { id } = await params;
    const projectId = Number(id);
    if (!/^\d+$/.test(id) || projectId < 1 || projectId > 2_147_483_647) {
      return NextResponse.json({ error: "Arsip tidak ditemukan." }, { status: 404, headers });
    }
    const project = await queryOne<Record<ArchiveFileField, string | null>>(
      `SELECT ${ARCHIVE_FILE_FIELDS.join(", ")}
       FROM project_data p JOIN divisions d ON d.id = p.division_id
       WHERE p.id = $1 AND p.is_deleted = FALSE`,
      [projectId],
    );
    if (!project) {
      return NextResponse.json({ error: "Arsip tidak ditemukan." }, { status: 404, headers });
    }

    const directory = getUploadDirectory();
    const entries = await Promise.all(ARCHIVE_FILE_FIELDS.map(async (field) =>
      [field, await documentStatus(directory, field, project[field])] as const,
    ));
    return NextResponse.json({ documents: Object.fromEntries(entries) as PublicDocumentStatuses }, { headers });
  } catch (error) {
    console.error("Gagal memeriksa lampiran katalog publik:", error);
    return NextResponse.json({ error: "Status dokumen tidak dapat diperiksa." }, { status: 500, headers });
  }
}

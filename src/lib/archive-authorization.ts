import type { SessionUser, ProjectDataWithDivision } from "@/types";

export type ArchiveActor = Pick<SessionUser, "id" | "role_id" | "division_id"> | null | undefined;
export type ArchiveAction = "view" | "edit" | "download" | "export" | "delete" | "restore" | "create" | "upload";
export type ArchiveTarget = { division_id: number | null; is_deleted?: boolean };
export type ArchiveScope = "internal" | "public";

// view/export for guests and external accounts refer ONLY to the public catalogue.
export const ARCHIVE_ACCESS_MATRIX = {
  guest:       { view: true, edit: false, download: false, export: true, delete: false, restore: false, create: false, upload: false },
  external:    { view: true, edit: false, download: false, export: true, delete: false, restore: false, create: false, upload: false },
  staffOwn:    { view: true, edit: true,  download: true,  export: true, delete: false, restore: false, create: true,  upload: true },
  staffOther:  { view: true, edit: false, download: false, export: true, delete: false, restore: false, create: false, upload: true },
  superAdmin:  { view: true, edit: true,  download: true,  export: true, delete: true,  restore: true,  create: true,  upload: true },
} as const;

export function isArchiveAdministrator(actor: ArchiveActor): boolean {
  return !!actor && Number.isSafeInteger(actor.id) && actor.id > 0 && actor.role_id === 1;
}

export function isArchiveStaff(actor: ArchiveActor): boolean {
  return isArchiveAdministrator(actor) || (!!actor && Number.isSafeInteger(actor.id) && actor.id > 0 && actor.role_id === 2
    && Number.isSafeInteger(actor.division_id) && (actor.division_id ?? 0) > 0);
}

export function canArchive(
  actor: ArchiveActor, action: ArchiveAction, target?: ArchiveTarget, scope: ArchiveScope = "internal",
): boolean {
  if (scope === "public") {
    const category = actor?.role_id === 3 ? "external" : "guest";
    return (action === "view" || action === "export") && !target?.is_deleted && ARCHIVE_ACCESS_MATRIX[category][action];
  }
  if (!isArchiveStaff(actor)) return false;
  const administrator = isArchiveAdministrator(actor);
  if (target?.is_deleted) {
    // Trash is frozen: restore first before editing. Only administrators can
    // inspect/export/download or permanently remove a trashed archive.
    return administrator && ["view", "export", "download", "delete", "restore"].includes(action);
  }
  if (["edit", "download", "delete", "restore"].includes(action) && !target) return false;
  const category = administrator ? "superAdmin" : !target || actor?.division_id === target.division_id ? "staffOwn" : "staffOther";
  return ARCHIVE_ACCESS_MATRIX[category][action];
}

export const ARCHIVE_FILE_FIELDS = ["file_spk", "file_spmk", "file_ba", "file_spektek", "file_rab", "file_asb_drawing"] as const;
export type ArchiveFileField = typeof ARCHIVE_FILE_FIELDS[number];
export type ArchiveFilePresence = {
  [Field in ArchiveFileField as Field extends `file_${infer Suffix}` ? `has_${Suffix}` : never]?: boolean;
};

export function hasArchiveFile(project: ArchiveFilePresence & Partial<Record<ArchiveFileField, string | null>>, field: ArchiveFileField): boolean {
  return project[`has_${field.slice(5)}` as keyof ArchiveFilePresence] ?? Boolean(project[field]);
}

const METADATA_FIELDS = ["id", "version", "updated_at", "kode_arsip", "kode_klasifikasi_arsip", "tahun", "division_id", "program", "kegiatan", "sub_kegiatan", "lokasi", "nilai_proyek",
  "nama_proyek", "deskripsi_singkat", "uploaded_at", "uploaded_by", "is_deleted", "deleted_at", "deleted_by",
  "division_name", "division_code", "uploader_name", "deleted_by_name"] as const;

/** Whitelist internal metadata; retain document presence without disclosing another division's filenames. */
export function archiveDto(actor: ArchiveActor, project: ProjectDataWithDivision): ProjectDataWithDivision & ArchiveFilePresence {
  if (!canArchive(actor, "view", project)) throw new Error("Unauthorized archive projection");
  const result = Object.fromEntries(METADATA_FIELDS.filter((key) => key in project).map((key) => [key, project[key]]));
  for (const field of ARCHIVE_FILE_FIELDS) {
    result[`has_${field.slice(5)}`] = Boolean(project[field]);
    result[field] = canArchive(actor, "download", project) ? project[field] : null;
  }
  return result as unknown as ProjectDataWithDivision & ArchiveFilePresence;
}

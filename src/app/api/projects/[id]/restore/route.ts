import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { NextResponse } from "next/server";
import { logActivity } from "@/lib/audit";
import { getSession } from "@/lib/auth";
import { ArchiveAccessError, requireArchiveAccess, withArchiveWrite } from "@/lib/archive-access";
import { canArchive } from "@/lib/archive-authorization";
import type { ProjectData } from "@/types";
import { ArchiveVersionError, requireArchiveVersion, assertArchiveVersion } from "@/lib/archive-version";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: Request,
  context: RouteContext
) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const user = await getSession();
    requireArchiveAccess(user, "view");
    if (!canArchive(user, "restore", { division_id: null, is_deleted: true })) throw new ArchiveAccessError(403, "Hanya Super Admin yang berhak memulihkan arsip.");

    const { id } = await context.params;
    const projectId = parseInt(id, 10);

    if (isNaN(projectId)) {
      return NextResponse.json(
        { error: "ID proyek tidak valid" },
        { status: 400 }
      );
    }

    const json = await readJsonBody(request, { allowEmpty: true });
    if (!json.ok) return json.response;
    const expectedVersion = requireArchiveVersion(json.body);
    const existingProject = await withArchiveWrite(async (client) => {
      const project = (await client.query<ProjectData>(
        "SELECT * FROM project_data WHERE id = $1 FOR UPDATE", [projectId])).rows[0];
      if (!project) throw new ArchiveAccessError(404, "Data proyek tidak ditemukan.");
      requireArchiveAccess(user, "restore", project);
      assertArchiveVersion(expectedVersion, project);
      if (project.is_deleted) await client.query("UPDATE project_data SET is_deleted = FALSE, deleted_at = NULL, deleted_by = NULL WHERE id = $1 AND version = $2", [projectId, expectedVersion]);
      return project;
    });

    if (!existingProject.is_deleted) {
      return NextResponse.json(
        { message: "Proyek ini sudah berstatus aktif (tidak terhapus)" },
        { status: 200 }
      );
    }

    await logActivity({
      userId: user.id,
      userName: user.name,
      userRole: user.role_name,
      divisionName: user.division_name,
      action: "RESTORE_PROJECT",
      entityType: "PROJECT",
      entityId: projectId,
      description: `Memulihkan arsip proyek '${existingProject.nama_proyek}' (ID #${projectId}) dari kotak sampah`,
    });

    return NextResponse.json({
      message: `Arsip proyek '${existingProject.nama_proyek}' berhasil dipulihkan ke daftar aktif`,
    });
  } catch (error) {
    if (error instanceof ArchiveVersionError) return NextResponse.json(error.toJSON(), { status: error.status, headers: { "Cache-Control": "no-store" } });
    if (error instanceof ArchiveAccessError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Restore project error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memulihkan data proyek" },
      { status: 500 }
    );
  }
}

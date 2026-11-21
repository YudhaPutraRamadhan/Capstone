import { checkMutationOrigin } from "@/lib/csrf";
import { NextResponse } from "next/server";
import { execute, queryOne } from "@/lib/db";
import { logActivity } from "@/lib/audit";
import { getSession, canDeleteProject } from "@/lib/auth";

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
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    // Hanya Super Admin yang berhak memulihkan arsip
    if (!canDeleteProject(user)) {
      return NextResponse.json(
        { error: "Hanya Super Admin yang berhak memulihkan data arsip proyek" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const projectId = parseInt(id, 10);

    if (isNaN(projectId)) {
      return NextResponse.json(
        { error: "ID proyek tidak valid" },
        { status: 400 }
      );
    }

    const existingProject = await queryOne<{ id: number; nama_proyek: string; is_deleted: boolean }>(
      "SELECT id, nama_proyek, is_deleted FROM project_data WHERE id = $1",
      [projectId]
    );

    if (!existingProject) {
      return NextResponse.json(
        { error: "Data proyek tidak ditemukan" },
        { status: 404 }
      );
    }

    if (!existingProject.is_deleted) {
      return NextResponse.json(
        { message: "Proyek ini sudah berstatus aktif (tidak terhapus)" },
        { status: 200 }
      );
    }

    await execute(
      "UPDATE project_data SET is_deleted = FALSE, deleted_at = NULL, deleted_by = NULL WHERE id = $1",
      [projectId]
    );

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
    console.error("Restore project error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memulihkan data proyek" },
      { status: 500 }
    );
  }
}

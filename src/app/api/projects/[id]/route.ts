import { checkMutationOrigin } from "@/lib/csrf";
import { logActivity } from "@/lib/audit";
import { NextResponse } from "next/server";
import { queryOne, execute, getPgPool } from "@/lib/db";
import { processAttachmentCleanup } from "@/lib/archive-cleanup.mjs";
import { getUploadDirectory } from "@/lib/upload-storage";
import { getSession, canEditProject, canDeleteProject, isSuperAdmin } from "@/lib/auth";
import type { ProjectData, ProjectDataWithDivision } from "@/types";
import { validateKodeArsip, validateProjectText, validateNilaiProyek } from "@/lib/utils";
import { ARCHIVE_CODE_CONFLICT, isArchiveCodeConflict } from "@/lib/archive-code";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function cleanRetiredAttachments() {
  await processAttachmentCleanup(getPgPool(), getUploadDirectory()).catch((error) => {
    console.error("Antrean pembersihan lampiran akan dicoba kembali:", error);
  });
}

export async function GET(
  request: Request,
  context: RouteContext
) {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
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

    const queryStr = `
      SELECT 
        p.*,
        d.division_name,
        d.code AS division_code,
        COALESCE(u.name, 'Sistem') AS uploader_name
      FROM project_data p
      JOIN divisions d ON p.division_id = d.id
      LEFT JOIN users u ON p.uploaded_by = u.id
      WHERE p.id = $1
    `;

    const project = await queryOne<ProjectDataWithDivision>(queryStr, [projectId]);

    if (!project || (project.is_deleted && user.role_id !== 1)) {
      return NextResponse.json(
        { error: "Data proyek tidak ditemukan atau telah dihapus" },
        { status: 404 }
      );
    }

    return NextResponse.json(project);
  } catch (error) {
    console.error("Get project detail error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengambil detail proyek" },
      { status: 500 }
    );
  }
}

export async function PUT(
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

    const { id } = await context.params;
    const projectId = parseInt(id, 10);

    if (isNaN(projectId)) {
      return NextResponse.json(
        { error: "ID proyek tidak valid" },
        { status: 400 }
      );
    }

    const existingProject = await queryOne<ProjectData>(
      "SELECT * FROM project_data WHERE id = $1",
      [projectId]
    );

    if (!existingProject) {
      return NextResponse.json(
        { error: "Data proyek tidak ditemukan" },
        { status: 404 }
      );
    }

    // RBAC: only Super Admin or users belonging to this project's division can edit
    if (!canEditProject(user, existingProject.division_id)) {
      return NextResponse.json(
        { error: "Anda tidak memiliki wewenang untuk mengubah data proyek divisi ini" },
        { status: 403 }
      );
    }

    const body = await request.json();

    let finalDivisionId = existingProject.division_id;
    if (isSuperAdmin(user) && body.division_id) {
      const parsedDiv = parseInt(body.division_id, 10);
      if (!isNaN(parsedDiv)) {
        const divCheck = await queryOne("SELECT id FROM divisions WHERE id = $1", [parsedDiv]);
        if (divCheck) {
          finalDivisionId = parsedDiv;
        }
      }
    }

    const kodeArsip = body.kode_arsip !== undefined ? String(body.kode_arsip).trim().toUpperCase() : existingProject.kode_arsip;
    const namaProyek = body.nama_proyek !== undefined ? String(body.nama_proyek).trim() : existingProject.nama_proyek;
    const tahunNum = body.tahun !== undefined ? parseInt(body.tahun, 10) : existingProject.tahun;

    if (!namaProyek) {
      return NextResponse.json(
        { error: "Nama proyek tidak boleh kosong" },
        { status: 400 }
      );
    }

    if (!kodeArsip) {
      return NextResponse.json(
        { error: "Kode arsip tidak boleh kosong" },
        { status: 400 }
      );
    }

    if (isNaN(tahunNum) || tahunNum < 2000 || tahunNum > 2030) {
      return NextResponse.json(
        { error: "Tahun proyek tidak valid" },
        { status: 400 }
      );
    }

    const program = body.program !== undefined ? String(body.program).trim() : existingProject.program;
    const kegiatan = body.kegiatan !== undefined ? String(body.kegiatan).trim() : existingProject.kegiatan;
    const subKegiatan = body.sub_kegiatan !== undefined ? String(body.sub_kegiatan).trim() : existingProject.sub_kegiatan;
    const lokasi = body.lokasi !== undefined ? String(body.lokasi).trim() : existingProject.lokasi;
    const nilaiProyek = body.nilai_proyek !== undefined ? (Number(body.nilai_proyek) || 0) : existingProject.nilai_proyek;
    const deskripsiSingkat = body.deskripsi_singkat !== undefined ? String(body.deskripsi_singkat).trim() : existingProject.deskripsi_singkat;

    const kodeCheck = validateKodeArsip(kodeArsip);
    if (!kodeCheck.valid) {
      return NextResponse.json({ error: kodeCheck.message }, { status: 400 });
    }

    const namaCheck = validateProjectText("Nama Proyek", namaProyek, 8, true, 2);
    if (!namaCheck.valid) {
      return NextResponse.json({ error: namaCheck.message }, { status: 400 });
    }

    const lokasiCheck = validateProjectText("Lokasi", lokasi, 4, true, 1);
    if (!lokasiCheck.valid) {
      return NextResponse.json({ error: lokasiCheck.message }, { status: 400 });
    }

    const programCheck = validateProjectText("Program", program, 6, true, 2);
    if (!programCheck.valid) {
      return NextResponse.json({ error: programCheck.message }, { status: 400 });
    }

    const kegiatanCheck = validateProjectText("Kegiatan", kegiatan, 6, true, 2);
    if (!kegiatanCheck.valid) {
      return NextResponse.json({ error: kegiatanCheck.message }, { status: 400 });
    }

    if (subKegiatan) {
      const subKegCheck = validateProjectText("Sub Kegiatan", subKegiatan, 3, false, 1);
      if (!subKegCheck.valid) {
        return NextResponse.json({ error: subKegCheck.message }, { status: 400 });
      }
    }

    if (deskripsiSingkat) {
      const deskCheck = validateProjectText("Deskripsi Singkat", deskripsiSingkat, 5, false, 2);
      if (!deskCheck.valid) {
        return NextResponse.json({ error: deskCheck.message }, { status: 400 });
      }
    }

    const nilaiCheck = validateNilaiProyek(nilaiProyek);
    if (!nilaiCheck.valid) {
      return NextResponse.json({ error: nilaiCheck.message }, { status: 400 });
    }

    const fileSpk = body.file_spk !== undefined ? (body.file_spk || null) : existingProject.file_spk;
    const fileSpmk = body.file_spmk !== undefined ? (body.file_spmk || null) : existingProject.file_spmk;
    const fileBa = body.file_ba !== undefined ? (body.file_ba || null) : existingProject.file_ba;
    const fileSpektek = body.file_spektek !== undefined ? (body.file_spektek || null) : existingProject.file_spektek;
    const fileRab = body.file_rab !== undefined ? (body.file_rab || null) : existingProject.file_rab;
    const fileAsbDrawing = body.file_asb_drawing !== undefined ? (body.file_asb_drawing || null) : existingProject.file_asb_drawing;

    await execute(
      `
      UPDATE project_data SET
        kode_arsip = $1,
        tahun = $2,
        division_id = $3,
        program = $4,
        kegiatan = $5,
        sub_kegiatan = $6,
        lokasi = $7,
        nilai_proyek = $8,
        nama_proyek = $9,
        deskripsi_singkat = $10,
        file_spk = $11,
        file_spmk = $12,
        file_ba = $13,
        file_spektek = $14,
        file_rab = $15,
        file_asb_drawing = $16
      WHERE id = $17
      `,
      [
        kodeArsip,
        tahunNum,
        finalDivisionId,
        program,
        kegiatan,
        subKegiatan,
        lokasi,
        nilaiProyek,
        namaProyek,
        deskripsiSingkat,
        fileSpk,
        fileSpmk,
        fileBa,
        fileSpektek,
        fileRab,
        fileAsbDrawing,
        projectId,
      ]
    );

    await cleanRetiredAttachments();
    const updatedProject = await queryOne<ProjectDataWithDivision>(
      `
      SELECT 
        p.*,
        d.division_name,
        d.code AS division_code,
        COALESCE(u.name, 'Sistem') AS uploader_name
      FROM project_data p
      JOIN divisions d ON p.division_id = d.id
      LEFT JOIN users u ON p.uploaded_by = u.id
      WHERE p.id = $1
      `,
      [projectId]
    );

    if (updatedProject) {
      await logActivity({
        userId: user.id,
        userName: user.name,
        userRole: user.role_name,
        divisionName: user.division_name,
        action: "UPDATE_PROJECT",
        entityType: "PROJECT",
        entityId: projectId,
        description: `Memperbarui data arsip '${updatedProject.nama_proyek}' (${updatedProject.kode_arsip})`,
      });
    }

    return NextResponse.json({
      message: "Data proyek berhasil diperbarui",
      project: updatedProject,
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P0002") {
      return NextResponse.json({ error: "Lampiran telah dihapus. Unggah kembali berkas tersebut." }, { status: 409 });
    }
    if (isArchiveCodeConflict(error)) {
      return NextResponse.json({ error: ARCHIVE_CODE_CONFLICT }, { status: 409 });
    }
    console.error("Update project error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memperbarui data proyek" },
      { status: 500 }
    );
  }
}

export async function DELETE(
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

    // RBAC: Only Super Admin can delete projects
    if (!canDeleteProject(user)) {
      return NextResponse.json(
        { error: "Hanya Super Admin yang berhak menghapus data proyek" },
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

    const isPermanent = new URL(request.url).searchParams.get("permanent") === "true";
    let reasonText = "";
    try {
      const body = await request.clone().json().catch(() => ({}));
      if (body && body.reason) reasonText = String(body.reason).trim();
    } catch {
      // Body opsional
    }

    const existingProject = await queryOne("SELECT id FROM project_data WHERE id = $1", [
      projectId,
    ]);

    if (!existingProject) {
      return NextResponse.json(
        { error: "Data proyek tidak ditemukan" },
        { status: 404 }
      );
    }

    if (isPermanent) {
      await execute("DELETE FROM project_data WHERE id = $1", [projectId]);
      await cleanRetiredAttachments();
      await logActivity({
        userId: user.id,
        userName: user.name,
        userRole: user.role_name,
        divisionName: user.division_name,
        action: "PERMANENT_DELETE_PROJECT",
        entityType: "PROJECT",
        entityId: projectId,
        description: `Menghapus arsip proyek ID #${projectId} secara permanen dari basis data`,
      });
      return NextResponse.json({
        message: "Data proyek berhasil dihapus secara permanen dari sistem",
      });
    }

    await execute(
      "UPDATE project_data SET is_deleted = TRUE, deleted_at = CURRENT_TIMESTAMP, deleted_by = $1 WHERE id = $2",
      [user.id, projectId]
    );

    await logActivity({
      userId: user.id,
      userName: user.name,
      userRole: user.role_name,
      divisionName: user.division_name,
      action: "DELETE_PROJECT",
      entityType: "PROJECT",
      entityId: projectId,
      description: `Memindahkan arsip proyek ID #${projectId} ke kotak sampah (soft delete)${reasonText ? `. Alasan: ${reasonText}` : ""}`,
    });

    return NextResponse.json({
      message: "Data proyek berhasil dipindahkan ke kotak sampah (soft delete)",
    });
  } catch (error) {
    console.error("Delete project error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat menghapus data proyek" },
      { status: 500 }
    );
  }
}

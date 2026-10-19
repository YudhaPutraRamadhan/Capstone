import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSession, canEditProject, canDeleteProject, isSuperAdmin } from "@/lib/auth";
import type { ProjectData, ProjectDataWithDivision } from "@/types";

interface RouteContext {
  params: Promise<{ id: string }>;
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

    const db = getDb();
    const query = `
      SELECT 
        p.*,
        d.division_name,
        d.code AS division_code,
        COALESCE(u.name, 'Sistem') AS uploader_name
      FROM project_data p
      JOIN divisions d ON p.division_id = d.id
      LEFT JOIN users u ON p.uploaded_by = u.id
      WHERE p.id = ?
    `;

    const project = db.prepare(query).get(projectId) as ProjectDataWithDivision | undefined;

    if (!project) {
      return NextResponse.json(
        { error: "Data proyek tidak ditemukan" },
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

    const db = getDb();
    const existingProject = db
      .prepare("SELECT * FROM project_data WHERE id = ?")
      .get(projectId) as ProjectData | undefined;

    if (!existingProject) {
      return NextResponse.json(
        { error: "Data proyek tidak ditemukan" },
        { status: 404 }
      );
    }

    // RBAC check: only Super Admin or users belonging to this project's division can edit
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
        const divCheck = db.prepare("SELECT id FROM divisions WHERE id = ?").get(parsedDiv);
        if (divCheck) {
          finalDivisionId = parsedDiv;
        }
      }
    }

    const kodeArsip = body.kode_arsip !== undefined ? String(body.kode_arsip).trim() : existingProject.kode_arsip;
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

    if (isNaN(tahunNum) || tahunNum < 1900 || tahunNum > 2100) {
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

    const fileSpk = body.file_spk !== undefined ? (body.file_spk || null) : existingProject.file_spk;
    const fileSpmk = body.file_spmk !== undefined ? (body.file_spmk || null) : existingProject.file_spmk;
    const fileBa = body.file_ba !== undefined ? (body.file_ba || null) : existingProject.file_ba;
    const fileSpektek = body.file_spektek !== undefined ? (body.file_spektek || null) : existingProject.file_spektek;
    const fileRab = body.file_rab !== undefined ? (body.file_rab || null) : existingProject.file_rab;
    const fileAsbDrawing = body.file_asb_drawing !== undefined ? (body.file_asb_drawing || null) : existingProject.file_asb_drawing;

    const updateStmt = db.prepare(`
      UPDATE project_data SET
        kode_arsip = ?,
        tahun = ?,
        division_id = ?,
        program = ?,
        kegiatan = ?,
        sub_kegiatan = ?,
        lokasi = ?,
        nilai_proyek = ?,
        nama_proyek = ?,
        deskripsi_singkat = ?,
        file_spk = ?,
        file_spmk = ?,
        file_ba = ?,
        file_spektek = ?,
        file_rab = ?,
        file_asb_drawing = ?
      WHERE id = ?
    `);

    updateStmt.run(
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
      projectId
    );

    const updatedProject = db.prepare(`
      SELECT 
        p.*,
        d.division_name,
        d.code AS division_code,
        COALESCE(u.name, 'Sistem') AS uploader_name
      FROM project_data p
      JOIN divisions d ON p.division_id = d.id
      LEFT JOIN users u ON p.uploaded_by = u.id
      WHERE p.id = ?
    `).get(projectId) as ProjectDataWithDivision;

    return NextResponse.json({
      message: "Data proyek berhasil diperbarui",
      project: updatedProject,
    });
  } catch (error) {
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

    const db = getDb();
    const existingProject = db
      .prepare("SELECT id FROM project_data WHERE id = ?")
      .get(projectId);

    if (!existingProject) {
      return NextResponse.json(
        { error: "Data proyek tidak ditemukan" },
        { status: 404 }
      );
    }

    db.prepare("DELETE FROM project_data WHERE id = ?").run(projectId);

    return NextResponse.json({
      message: "Data proyek berhasil dihapus",
    });
  } catch (error) {
    console.error("Delete project error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat menghapus data proyek" },
      { status: 500 }
    );
  }
}

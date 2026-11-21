import { checkMutationOrigin } from "@/lib/csrf";
import { NextResponse } from "next/server";
import { queryOne, execute } from "@/lib/db";
import { getSession, isSuperAdmin } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const user = await getSession();
    if (!user || !isSuperAdmin(user)) {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini hanya untuk Super Admin" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const feedbackId = parseInt(id, 10);
    if (isNaN(feedbackId)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });
    }

    const body = await request.json();
    const { status } = body;

    if (!["baru", "dibaca", "ditindaklanjuti"].includes(status)) {
      return NextResponse.json({ error: "Status tidak valid" }, { status: 400 });
    }

    await execute(
      `
      UPDATE feedbacks 
      SET status = $1, reviewed_by = $2, reviewed_at = NOW() 
      WHERE id = $3
      `,
      [status, user.id, feedbackId]
    );

    const updated = await queryOne("SELECT * FROM feedbacks WHERE id = $1", [feedbackId]);

    return NextResponse.json({
      message: "Status aspirasi berhasil diperbarui",
      feedback: updated,
    });
  } catch (error) {
    console.error("Update feedback error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memperbarui aspirasi." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const user = await getSession();
    if (!user || !isSuperAdmin(user)) {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini hanya untuk Super Admin" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const feedbackId = parseInt(id, 10);
    if (isNaN(feedbackId)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });
    }

    await execute("DELETE FROM feedbacks WHERE id = $1", [feedbackId]);

    return NextResponse.json({ message: "Aspirasi berhasil dihapus" });
  } catch (error) {
    console.error("Delete feedback error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menghapus aspirasi." },
      { status: 500 }
    );
  }
}

import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";
import { writeActorActivity } from "@/lib/audit";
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

    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const { body } = json;
    const { status } = body;

    if (!["baru", "dibaca", "ditindaklanjuti"].includes(status)) {
      return NextResponse.json({ error: "Status tidak valid" }, { status: 400 });
    }

    const updated = await withTransaction(async (client) => {
      const { rows: [feedback] } = await client.query(
        `UPDATE feedbacks SET status = $1, reviewed_by = $2, reviewed_at = NOW()
          WHERE id = $3 RETURNING *`,
        [status, user.id, feedbackId],
      );
      if (!feedback) return null;
      await writeActorActivity(client, user, {
        action: "UPDATE_FEEDBACK", entityType: "FEEDBACK", entityId: feedbackId,
        description: `Menetapkan status aspirasi menjadi ${status}.`,
      });
      return feedback;
    });
    if (!updated) {
      return NextResponse.json({ error: "Aspirasi tidak ditemukan" }, { status: 404 });
    }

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

    await withTransaction(async (client) => {
      const result = await client.query("DELETE FROM feedbacks WHERE id = $1", [feedbackId]);
      if (result.rowCount) {
        await writeActorActivity(client, user, {
          action: "DELETE_FEEDBACK", entityType: "FEEDBACK", entityId: feedbackId,
          description: "Menghapus aspirasi.",
        });
      }
    });

    return NextResponse.json({ message: "Aspirasi berhasil dihapus" });
  } catch (error) {
    console.error("Delete feedback error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menghapus aspirasi." },
      { status: 500 }
    );
  }
}

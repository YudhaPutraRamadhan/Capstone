import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { NextResponse } from "next/server";
import { getSession, isSuperAdmin } from "@/lib/auth";
import { deleteUser, getUserPublicById, updateUser } from "@/lib/userService";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * Memastikan hanya Super Admin yang boleh mengakses endpoint pengguna.
 */
async function authorize(): Promise<
  { ok: true; user: NonNullable<Awaited<ReturnType<typeof getSession>>> } | { ok: false; response: NextResponse }
> {
  const user = await getSession();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      ),
    };
  }

  if (!isSuperAdmin(user)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Akses ditolak. Fitur ini hanya untuk Super Admin" },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user };
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const auth = await authorize();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const userId = parseInt(id, 10);
    if (isNaN(userId)) {
      return NextResponse.json(
        { error: "ID pengguna tidak valid" },
        { status: 400 }
      );
    }

    const user = await getUserPublicById(userId);
    if (!user) {
      return NextResponse.json(
        { error: "Pengguna tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error("Get user error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengambil data pengguna" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const auth = await authorize();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const userId = parseInt(id, 10);
    if (isNaN(userId)) {
      return NextResponse.json(
        { error: "ID pengguna tidak valid" },
        { status: 400 }
      );
    }

    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const { body } = json;
    const result = await updateUser(auth.user, userId, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      message: "Data pengguna berhasil diperbarui",
      user: result.data,
    });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memperbarui data pengguna" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const auth = await authorize();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const userId = parseInt(id, 10);
    if (isNaN(userId)) {
      return NextResponse.json(
        { error: "ID pengguna tidak valid" },
        { status: 400 }
      );
    }

    const result = await deleteUser(auth.user, userId);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      message: "Akun pengguna berhasil dihapus",
      id: result.data.id,
    });
  } catch (error) {
    console.error("Delete user error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat menghapus pengguna" },
      { status: 500 }
    );
  }
}

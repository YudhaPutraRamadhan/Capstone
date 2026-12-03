import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { NextResponse } from "next/server";
import { queryOne, withTransaction } from "@/lib/db";
import { writeActorActivity } from "@/lib/audit";
import { getSession, isSuperAdmin } from "@/lib/auth";
import { hashPassword, newPasswordError } from "@/lib/password";
import { validatePersonName, validateUsername } from "@/lib/utils";
import {
  ALLOCATED_USER_LIMIT,
  countUsers,
  getUserPublicById,
  listUsersPublic,
  updateUser,
} from "@/lib/userService";

export async function GET() {
  try {
    const currentUser = await getSession();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    if (!isSuperAdmin(currentUser)) {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini hanya untuk Super Admin" },
        { status: 403 }
      );
    }

    const users = await listUsersPublic();
    return NextResponse.json(users);
  } catch (error) {
    console.error("Get users error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengambil data pengguna" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const currentUser = await getSession();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    if (!isSuperAdmin(currentUser)) {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini hanya untuk Super Admin" },
        { status: 403 }
      );
    }

    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const { body } = json;
    const { name, username, password, role_id, division_id, identity_type } = body;

    const nameCheck = validatePersonName("Nama lengkap", name, 3, true);
    if (!nameCheck.valid) {
      return NextResponse.json({ error: nameCheck.message }, { status: 400 });
    }

    const identityType = identity_type ? String(identity_type).trim().toUpperCase() : "NIP";
    if (!["NIP", "NIK"].includes(identityType)) {
      return NextResponse.json({ error: "Tipe identitas tidak valid" }, { status: 400 });
    }

    const usernameCheck = validateUsername(username);
    if (!usernameCheck.valid) {
      return NextResponse.json({ error: usernameCheck.message }, { status: 400 });
    }

    // Validasi panjang NIP/NIK bila username berupa angka
    if (/^\d+$/.test(String(username).trim())) {
      const len = String(username).trim().length;
      if (identityType === "NIP" && len > 18) {
        return NextResponse.json(
          { error: "NIP maksimal 18 digit" },
          { status: 400 }
        );
      }
      if (identityType === "NIK" && len !== 16) {
        return NextResponse.json(
          { error: "NIK harus 16 digit" },
          { status: 400 }
        );
      }
    }

    if (!password || typeof password !== "string" || !password.trim()) {
      return NextResponse.json(
        { error: "Password wajib diisi" },
        { status: 400 }
      );
    }

    const passwordError = newPasswordError(password.trim());
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    const roleIdNum = parseInt(role_id, 10);
    if (isNaN(roleIdNum)) {
      return NextResponse.json(
        { error: "Role pengguna wajib dipilih" },
        { status: 400 }
      );
    }

    const roleCheck = await queryOne("SELECT id FROM roles WHERE id = $1", [roleIdNum]);
    if (!roleCheck) {
      return NextResponse.json(
        { error: "Role tidak valid" },
        { status: 400 }
      );
    }

    const existingUser = await queryOne(
      "SELECT id FROM users WHERE username = $1",
      [username.trim()]
    );

    if (existingUser) {
      return NextResponse.json(
        { error: "Username sudah digunakan, silakan gunakan username lain" },
        { status: 400 }
      );
    }

    let finalDivisionId: number | null = null;
    if (division_id !== undefined && division_id !== null && division_id !== "") {
      const divNum = parseInt(division_id, 10);
      if (!isNaN(divNum)) {
        const divCheck = await queryOne("SELECT id FROM divisions WHERE id = $1", [
          divNum,
        ]);
        if (!divCheck) {
          return NextResponse.json(
            { error: "Divisi yang dipilih tidak valid" },
            { status: 400 }
          );
        }
        finalDivisionId = divNum;
      }
    }

    // User Biasa (role_id = 2) harus selalu terikat pada satu divisi.
    if (roleIdNum === 2 && !finalDivisionId) {
      return NextResponse.json(
        { error: "User Biasa wajib diasosiasikan dengan salah satu Divisi / Unit Kerja" },
        { status: 400 }
      );
    }

    const totalUsers = await countUsers();

    // Kata sandi disimpan sebagai hash bcrypt.
    const hashedPassword = await hashPassword(password.trim());

    const newUser = await withTransaction(async (client) => {
      const { rows: [created] } = await client.query<{ id: number }>(
        `INSERT INTO users (name, username, password, identity_type, role_id, division_id, must_change_password)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE)
         RETURNING id`,
        [name.trim(), username.trim(), hashedPassword, identityType, roleIdNum, finalDivisionId],
      );
      await writeActorActivity(client, currentUser, {
        action: "CREATE_USER", entityType: "USER", entityId: created.id,
        description: `Membuat akun pengguna. Peran ${roleIdNum}, bidang ${finalDivisionId ?? "-"}.`,
      });
      return getUserPublicById(created.id, client);
    });

    return NextResponse.json(
      {
        message: "Pengguna berhasil ditambahkan",
        user: newUser,
        ...(totalUsers + 1 > ALLOCATED_USER_LIMIT
          ? {
              warning: `Jumlah pengguna aktif (${totalUsers + 1}) melampaui alokasi ${ALLOCATED_USER_LIMIT} akun yang ditetapkan DPUPKP.`,
            }
          : {}),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create user error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat menambahkan pengguna" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const currentUser = await getSession();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    if (!isSuperAdmin(currentUser)) {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini hanya untuk Super Admin" },
        { status: 403 }
      );
    }

    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const { body } = json;
    const targetId = parseInt(body.id, 10);
    if (isNaN(targetId)) {
      return NextResponse.json(
        { error: "ID pengguna tidak valid" },
        { status: 400 }
      );
    }

    if (body.identity_type !== undefined) {
      const it = String(body.identity_type).trim().toUpperCase();
      if (!["NIP", "NIK"].includes(it)) {
        return NextResponse.json({ error: "Tipe identitas tidak valid" }, { status: 400 });
      }
      if (body.username && /^\d+$/.test(String(body.username).trim())) {
        const len = String(body.username).trim().length;
        if (it === "NIP" && len > 18) {
          return NextResponse.json({ error: "NIP maksimal 18 digit" }, { status: 400 });
        }
        if (it === "NIK" && len !== 16) {
          return NextResponse.json({ error: "NIK harus 16 digit" }, { status: 400 });
        }
      }
    }

    const result = await updateUser(currentUser, targetId, body);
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

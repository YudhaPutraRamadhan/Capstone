import { describe, expect, test } from "@jest/globals";
import { isArchiveCodeConflict } from "@/lib/archive-code";
import { ArchiveVersionError, assertArchiveVersion, requireArchiveVersion } from "@/lib/archive-version";

describe("versi arsip", () => {
  const current = { version: 3, updated_at: "2026-01-15T00:00:00Z" };

  test.each([1, 3, 2_147_483_647])("menerima versi bilangan bulat %i", (version) => {
    expect(requireArchiveVersion({ version })).toBe(version);
  });

  test("mewajibkan versi snapshot sebelum perubahan dapat disimpan", () => {
    expect(() => requireArchiveVersion({})).toThrow(expect.objectContaining({
      status: 428, code: "ARCHIVE_VERSION_REQUIRED",
    }));
  });

  test.each([null, [], "invalid", { version: null }, { version: "3" }, { version: 0 }, { version: 1.5 }, { version: 2_147_483_648 }].map((body) => [body] as const))(
    "menolak payload atau versi yang tidak valid (%j)", (body) => {
      expect(() => requireArchiveVersion(body)).toThrow(expect.objectContaining({
        status: 400, code: "ARCHIVE_VERSION_INVALID",
      }));
    },
  );

  test("mengizinkan perubahan saat versi formulir masih sama", () => {
    expect(() => assertArchiveVersion(3, current)).not.toThrow();
  });

  test("mengembalikan konflik 409 beserta versi dan waktu terbaru", () => {
    let conflict: unknown;
    try {
      assertArchiveVersion(2, current);
    } catch (error) {
      conflict = error;
    }

    expect(conflict).toBeInstanceOf(ArchiveVersionError);
    expect(conflict).toHaveProperty("status", 409);
    expect((conflict as ArchiveVersionError).toJSON()).toMatchObject({
      code: "ARCHIVE_VERSION_CONFLICT", currentVersion: 3, updatedAt: current.updated_at,
    });
  });
});

describe("konflik kode arsip", () => {
  test.each(["project_data_kode_arsip_key", "project_data_kode_arsip_normalized_key"])(
    "mengenali pelanggaran unik pada constraint %s", (constraint) => {
      expect(isArchiveCodeConflict({ code: "23505", constraint })).toBe(true);
    },
  );

  test.each([null, { code: "23505" }, { code: "23505", constraint: "users_username_key" }, { code: "23503", constraint: "project_data_kode_arsip_key" }])(
    "membedakan error lain dari konflik kode arsip (%j)", (error) => {
      expect(isArchiveCodeConflict(error)).toBe(false);
    },
  );
});

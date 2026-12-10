import { describe, expect, test } from "@jest/globals";
import { archiveDto, canArchive, type ArchiveAction, type ArchiveActor, type ArchiveScope, type ArchiveTarget } from "@/lib/archive-authorization";
import type { ProjectDataWithDivision } from "@/types";

const admin = { id: 1, role_id: 1, division_id: null };
const staff = { id: 2, role_id: 2, division_id: 4 };
const external = { id: 3, role_id: 3, division_id: null };
const own = { division_id: 4 };
const other = { division_id: 5 };
const trash = { ...own, is_deleted: true };

const actions = ["view", "edit", "download", "export", "delete", "restore", "create", "upload"] as const;

interface AccessCase {
  label: string;
  actor: ArchiveActor;
  target?: ArchiveTarget;
  scope?: ArchiveScope;
  allowed: ArchiveAction[];
}

describe("matriks otorisasi arsip", () => {
  const cases: AccessCase[] = [
    { label: "UT-16 Super Admin pada arsip aktif lintas bidang", actor: admin, target: other, allowed: ["view", "edit", "download", "export", "delete", "restore", "create", "upload"] },
    { label: "UT-17 staf pada arsip aktif bidang sendiri", actor: staff, target: own, allowed: ["view", "edit", "download", "export", "create", "upload"] },
    { label: "UT-18 staf pada arsip aktif bidang lain", actor: staff, target: other, allowed: ["view", "export", "upload"] },
    { label: "UT-19 tamu pada katalog publik", actor: null, target: own, scope: "public", allowed: ["view", "export"] },
    { label: "UT-20 pengguna eksternal pada katalog publik", actor: external, target: own, scope: "public", allowed: ["view", "export"] },
    { label: "UT-21 tamu pada arsip internal", actor: null, target: own, allowed: [] },
    { label: "UT-22 pengguna eksternal pada arsip internal", actor: external, target: own, allowed: [] },
    { label: "UT-23 Super Admin pada kotak sampah", actor: admin, target: trash, allowed: ["view", "download", "export", "delete", "restore"] },
    { label: "UT-24 staf pada kotak sampah bidang sendiri", actor: staff, target: trash, allowed: [] },
    { label: "UT-25 tamu pada arsip terhapus di katalog publik", actor: null, target: trash, scope: "public", allowed: [] },
    { label: "UT-26 staf tanpa bidang", actor: { ...staff, division_id: null }, target: own, allowed: [] },
    { label: "role tidak dikenal", actor: { ...staff, role_id: 99 }, target: own, allowed: [] },
    { label: "ID Super Admin tidak valid", actor: { ...admin, id: 0 }, target: own, allowed: [] },
    { label: "operasi koleksi Super Admin tanpa arsip target", actor: admin, allowed: ["view", "export", "create", "upload"] },
  ];

  test.each(cases)("$label", ({ actor, target, scope, allowed }) => {
    expect(actions.filter((action) => canArchive(actor, action, target, scope))).toEqual(allowed);
  });
});

describe("proyeksi metadata arsip", () => {
  const project = {
    id: 42, version: 3, updated_at: "2026-01-15T00:00:00Z", kode_klasifikasi_arsip: "600.1.8", tahun: 2026,
    division_id: 4, division_name: "Bina Marga", division_code: "BM", program: "Penyelenggaraan jalan",
    kegiatan: "Perbaikan jalan", sub_kegiatan: "Perawatan berkala", lokasi: "Yogyakarta",
    nilai_proyek: 100_000, nama_proyek: "Perawatan jalan uji", deskripsi_singkat: "Fixture arsip",
    file_spk: "/docs/contoh-spk.pdf", file_spmk: null, file_ba: null, file_spektek: null,
    file_rab: null, file_asb_drawing: null, uploaded_at: "2026-01-14T00:00:00Z",
    uploaded_by: 2, uploader_name: "Staf Uji", uploadReceipt: "bukti-fixture",
    kode_arsip: "BM-42",
  } satisfies ProjectDataWithDivision & { uploadReceipt: string; kode_arsip: string };

  test("staf lintas bidang hanya melihat metadata dan indikator lampiran", () => {
    const result = archiveDto({ ...staff, division_id: 5 }, project);

    expect(result).toMatchObject({
      kode_klasifikasi_arsip: "600.1.8", file_spk: null, file_spmk: null, has_spk: true, has_spmk: false,
    });
    expect(result).not.toHaveProperty("uploadReceipt");
    expect(result).not.toHaveProperty("kode_arsip");
  });

  test("staf bidang sendiri melihat tautan lampiran yang boleh diunduh", () => {
    expect(archiveDto(staff, project)).toMatchObject({ file_spk: "/docs/contoh-spk.pdf", has_spk: true });
  });

  test("proyeksi internal ditolak untuk akun eksternal", () => {
    expect(() => archiveDto(external, project)).toThrow("Unauthorized archive projection");
  });
});

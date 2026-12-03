import { beforeEach, expect, jest, test } from "@jest/globals";
import { issueUploadReceipt, readUploadReceipt } from "@/lib/upload-receipt";

const staff = { id: 2, role_id: 2, division_id: 4 };
const filename = "arsip-fixture.pdf";
const now = Date.parse("2026-01-15T09:15:00Z");

beforeEach(() => {
  jest.replaceProperty(process, "env", { ...process.env, SESSION_SECRET: "jest-upload-fixture-only-not-for-deployment" });
  jest.spyOn(Date, "now").mockReturnValue(now);
});

test("bukti unggahan berlaku untuk pengunggah, bidang, dan berkas yang sama", () => {
  const receipt = issueUploadReceipt(staff, filename);

  expect(readUploadReceipt(receipt, staff, filename)).toEqual({
    filename, uploaderId: 2, divisionId: 4, expiresAt: now + 86_400_000,
  });
});

test("bukti tidak berlaku untuk akun lain, bidang baru, atau berkas berbeda", () => {
  const receipt = issueUploadReceipt(staff, filename);

  expect(readUploadReceipt(receipt, { ...staff, id: 3 }, filename)).toBeNull();
  expect(readUploadReceipt(receipt, { ...staff, division_id: 5 }, filename)).toBeNull();
  expect(readUploadReceipt(receipt, staff, "arsip-lain.pdf")).toBeNull();
});

test("bukti kedaluwarsa tepat setelah 24 jam", () => {
  const receipt = issueUploadReceipt(staff, filename);

  jest.mocked(Date.now).mockReturnValue(now + 86_400_000);
  expect(readUploadReceipt(receipt, staff, filename)).toBeNull();
});

test("pengguna eksternal tidak dapat menerbitkan atau memakai bukti", () => {
  const external = { id: 3, role_id: 3, division_id: null };

  expect(() => issueUploadReceipt(external, filename)).toThrow("Unauthorized upload receipt");
  expect(readUploadReceipt(issueUploadReceipt(staff, filename), external, filename)).toBeNull();
});

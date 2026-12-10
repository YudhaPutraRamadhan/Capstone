import { expect, type APIResponse, type Page } from "@playwright/test";
import { createHmac, randomBytes } from "node:crypto";
import { join } from "node:path";

export const accounts = { admin: "superadmin", staff: "bidang_binamarga" } as const;
export type Account = keyof typeof accounts;

export function authState(account: Account) {
  return join(process.env.E2E_FIXTURE_DIR!, `${account}.json`);
}

export function fixturePassword(account: Account) {
  const passwords = JSON.parse(process.env.SEED_PASSWORDS_JSON!) as Record<string, string>;
  return passwords[accounts[account]];
}

export function personalPassword(account: Account) {
  return createHmac("sha256", fixturePassword(account)).update("playwright-fixture").digest("base64url");
}

export async function loginForm(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Nama pengguna", { exact: true }).fill(username);
  await page.getByLabel("Kata sandi", { exact: true }).fill(password);
  const response = page.waitForResponse((reply) => new URL(reply.url()).pathname === "/api/auth/login"
    && reply.request().method() === "POST");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  return response;
}

export async function json<T>(response: Pick<APIResponse, "url" | "status" | "json">, status = 200): Promise<T> {
  expect(response.status(), `${response.url()} status`).toBe(status);
  return response.json();
}

export const origin = () => ({ Origin: process.env.E2E_BASE_URL! });

export function archiveInput(divisi: number, name = "Pemeliharaan Jalan Percontohan") {
  return {
    kode_arsip: `FT-${randomBytes(3).toString("hex").toUpperCase()}`,
    kode_klasifikasi_arsip: "600.1.8",
    tahun: 2026,
    division_id: divisi,
    nama_proyek: name,
    lokasi: "Jalan Taman Yogyakarta",
    nilai_proyek: 15_000_000,
    program: "Program Pemeliharaan Jalan",
    kegiatan: "Penyelenggaraan Jalan Kota",
    sub_kegiatan: "Perawatan Jalan Berkala",
    deskripsi_singkat: "Arsip untuk pengujian fungsional.",
  };
}

import { expect, test } from "@playwright/test";
import { accounts, authState, fixturePassword, loginForm, personalPassword } from "./fixtures";

test("FT-01 login pertama Super Admin dan perubahan kata sandi", async ({ page }) => {
  await loginForm(page, accounts.admin, fixturePassword("admin"));
  await expect(page).toHaveURL(/\/ganti-password$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/ganti-password$/);
  await page.getByLabel("Kata sandi sementara", { exact: true }).fill(fixturePassword("admin"));
  await page.getByLabel("Kata sandi baru", { exact: true }).fill(personalPassword("admin"));
  await page.getByLabel("Konfirmasi kata sandi baru", { exact: true }).fill(personalPassword("admin"));
  await page.getByRole("button", { name: "Simpan kata sandi" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("link", { name: "Kelola Pengguna" })).toBeVisible();
  await page.context().storageState({ path: authState("admin") });
});

test("FT-02 login pertama staf dan perubahan kata sandi", async ({ page }) => {
  await loginForm(page, accounts.staff, fixturePassword("staff"));
  await expect(page).toHaveURL(/\/ganti-password$/);
  await page.getByLabel("Kata sandi sementara", { exact: true }).fill(fixturePassword("staff"));
  await page.getByLabel("Kata sandi baru", { exact: true }).fill(personalPassword("staff"));
  await page.getByLabel("Konfirmasi kata sandi baru", { exact: true }).fill(personalPassword("staff"));
  await page.getByRole("button", { name: "Simpan kata sandi" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText(/Arsip pekerjaan · Bidang Bina Marga/)).toBeVisible();
  await page.context().storageState({ path: authState("staff") });
});

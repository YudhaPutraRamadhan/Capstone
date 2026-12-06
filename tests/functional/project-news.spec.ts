import { expect, request as playwrightRequest, test } from "@playwright/test";
import { randomBytes } from "node:crypto";
import type { ProjectNews } from "@/lib/project-news-fields";
import { authState, json, origin } from "./fixtures";

test.use({ storageState: authState("admin") });

function newsInput() {
  return {
    title: `Warta uji ${randomBytes(3).toString("hex")}`,
    summary: "Ringkasan pelaksanaan pekerjaan untuk pengujian katalog.",
    source: "Portal Uji",
    url: "https://example.com/warta-uji",
    published: false,
  };
}

test("Super Admin menambah, menerbitkan, dan menghapus warta dari dashboard", async ({ page, context }, testInfo) => {
  const entry = newsInput();
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Kelola Warta Proyek" }).click();
  await expect(page.getByRole("heading", { name: "Kelola Warta Proyek" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Pemeliharaan Berkala Jalan Gedongkuning/ })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("warta-desktop.png") });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("heading", { name: "Kelola Warta Proyek" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(390);
  await page.getByRole("button", { name: "Tambah warta" }).click();
  await expect(page.getByLabel("Judul", { exact: true })).toBeFocused();
  await page.getByLabel("Judul", { exact: true }).fill(entry.title);
  await page.getByLabel("Ringkasan").fill(entry.summary);
  await page.getByLabel("Nama sumber").fill(entry.source);
  await page.getByLabel("Tautan sumber").fill(entry.url);
  await page.screenshot({ path: testInfo.outputPath("warta-mobile.png") });
  await page.getByRole("button", { name: "Simpan warta" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Warta tersimpan sebagai draf." })).toBeVisible();

  const landing = await context.newPage();
  try {
    const published = landing.locator("#berita-proyek").getByRole("link", { name: new RegExp(entry.title) });
    await landing.goto("/");
    await expect(published).toHaveCount(0);

    await page.getByRole("button", { name: `Ubah warta ${entry.title}` }).click();
    await page.getByLabel("Status publikasi").selectOption("published");
    await page.getByRole("button", { name: "Simpan warta" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Warta tersimpan dan tampil di beranda." })).toBeVisible();
    await landing.reload();
    await expect(published).toHaveAttribute("href", entry.url);

    await page.getByRole("button", { name: `Hapus warta ${entry.title}` }).click();
    const dialog = page.getByRole("dialog", { name: "Hapus warta?" });
    await expect(dialog.getByRole("button", { name: "Batal" })).toBeFocused();
    await dialog.getByRole("button", { name: "Hapus warta" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Warta berhasil dihapus." })).toBeVisible();
    await landing.reload();
    await expect(published).toHaveCount(0);
  } finally {
    await landing.close();
  }
});

test("API warta membatasi akses, memvalidasi tautan, dan mendeteksi perubahan yang mendahului", async ({ request, baseURL }) => {
  const anonymous = await playwrightRequest.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  const staff = await playwrightRequest.newContext({ baseURL, storageState: authState("staff") });
  const endpoint = "/api/project-news";
  const headers = origin();
  const data = newsInput();
  try {
    expect((await anonymous.get(endpoint)).status()).toBe(401);
    expect((await staff.get(endpoint)).status()).toBe(403);
    expect((await staff.post(endpoint, { headers, data })).status()).toBe(403);
    expect((await request.post(endpoint, { headers, data: { ...data, url: "file:///warta-uji" } })).status()).toBe(400);
    const { news } = await json<{ news: ProjectNews }>(await request.post(endpoint, { headers, data }), 201);
    const itemURL = `${endpoint}/${news.id}`;
    expect((await staff.put(itemURL, { headers, data: { ...data, version: news.version } })).status()).toBe(403);
    expect((await staff.delete(itemURL, { headers, data: { version: news.version } })).status()).toBe(403);
    const updated = await json<{ news: ProjectNews }>(
      await request.put(itemURL, { headers, data: { ...data, published: true, version: news.version } }),
    );
    expect(updated.news.version).toBe(news.version + 1);
    expect((await request.delete(itemURL, { headers, data: { version: news.version } })).status()).toBe(409);
    expect((await request.delete(itemURL, { headers, data: { version: updated.news.version } })).status()).toBe(200);
  } finally {
    await Promise.all([anonymous.dispose(), staff.dispose()]);
  }
});

import { expect, request as playwrightRequest, test } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";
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

test("Super Admin mengunggah, menerbitkan, mengganti, dan menghapus foto sampul", async ({ page, context }, testInfo) => {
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
  const cover = "Foto pemeliharaan jalan untuk warta uji";
  const coverInput = page.getByLabel("Foto sampul", { exact: true });
  await coverInput.setInputFiles("public/landing/jalan_gedongkuning.jpg");
  await expect(page.getByRole("img", { name: "Pratinjau foto sampul" })).toBeVisible();
  await page.getByLabel("Deskripsi foto").fill(cover);
  await page.getByLabel("Deskripsi foto").scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("warta-form-mobile.png") });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByLabel("Deskripsi foto").scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("warta-form-desktop.png") });
  await page.getByRole("button", { name: "Simpan warta" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Warta tersimpan sebagai draf." })).toBeVisible();

  const landing = await context.newPage();
  try {
    const section = landing.locator("#berita-proyek");
    const published = section.getByRole("link", { name: new RegExp(entry.title) });
    await landing.goto("/");
    await expect(published).toHaveCount(0);
    await section.scrollIntoViewIfNeeded();
    await expect(section.getByRole("img", { name: "Jalan Gedongkuning di Yogyakarta" })).toBeVisible();

    await page.getByRole("button", { name: `Ubah warta ${entry.title}` }).click();
    const preview = page.getByRole("img", { name: "Pratinjau foto sampul" });
    await expect(preview).toHaveAttribute("src", /^\/api\/project-news\/\d+\/cover\?v=1$/);
    await page.getByLabel("Status publikasi").selectOption("published");
    await page.getByRole("button", { name: "Simpan warta" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Warta tersimpan dan tampil di beranda." })).toBeVisible();
    await landing.reload();
    await expect(published).toHaveAttribute("href", entry.url);
    const uploaded = published.getByRole("img", { name: cover });
    await uploaded.scrollIntoViewIfNeeded();
    await expect.poll(() => uploaded.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await section.screenshot({ path: testInfo.outputPath("warta-beranda-desktop.png") });
    await landing.setViewportSize({ width: 390, height: 844 });
    expect(await landing.evaluate(() => document.documentElement.scrollWidth)).toEqual(390);
    await section.screenshot({ path: testInfo.outputPath("warta-beranda-mobile.png") });

    await page.getByRole("button", { name: `Ubah warta ${entry.title}` }).click();
    const replacement = "Foto kawasan embung untuk warta uji";
    await coverInput.setInputFiles("public/landing/embung_giwangan.jpg");
    await page.getByLabel("Deskripsi foto").fill(replacement);
    await page.getByRole("button", { name: "Simpan warta" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Warta tersimpan dan tampil di beranda." })).toBeVisible();
    await landing.reload();
    await expect(published.getByRole("img", { name: replacement })).toBeVisible();

    await page.getByRole("button", { name: `Ubah warta ${entry.title}` }).click();
    await page.getByRole("button", { name: "Hapus foto sampul" }).click();
    await expect(preview).toHaveCount(0);
    await page.getByRole("button", { name: "Simpan warta" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Warta tersimpan dan tampil di beranda." })).toBeVisible();
    await landing.reload();
    await expect(published).toHaveAttribute("href", entry.url);
    await expect(published.locator("img")).toHaveCount(0);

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

test("API foto sampul memeriksa format, ukuran, dan status publikasi", async ({ request, baseURL }) => {
  const anonymous = await playwrightRequest.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  const endpoint = "/api/project-news";
  const headers = origin();
  const data = newsInput();
  try {
    const invalid = await request.post(endpoint, { headers, multipart: {
      data: JSON.stringify(data),
      cover: { name: "catatan.txt", mimeType: "text/plain", buffer: Buffer.from("Catatan proyek") },
    } });
    expect(invalid.status()).toBe(415);
    const oversize = await request.post(endpoint, { headers, multipart: {
      data: JSON.stringify(data),
      cover: { name: "foto.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(4 * 1024 * 1024 + 1) },
    } });
    expect(oversize.status()).toBe(413);

    const { news } = await json<{ news: ProjectNews }>(await request.post(endpoint, {
      headers,
      multipart: { data: JSON.stringify(data), cover: createReadStream("public/landing/jalan_gedongkuning.jpg") },
    }), 201);
    const privateCover = `${endpoint}/${news.id}/cover`;
    const publicCover = `/api/public/project-news/${news.id}/cover`;
    const preview = await request.get(privateCover);
    expect(preview.status()).toBe(200);
    expect(preview.headers()["content-type"]).toBe("image/webp");
    expect(preview.headers()["cache-control"]).toContain("no-store");
    expect((await anonymous.get(privateCover)).status()).toBe(401);
    expect((await anonymous.get(publicCover)).status()).toBe(404);

    const published = await json<{ news: ProjectNews }>(await request.put(`${endpoint}/${news.id}`, {
      headers, data: { ...data, published: true, version: news.version },
    }));
    expect((await anonymous.get(publicCover)).status()).toBe(200);
    const draft = await json<{ news: ProjectNews }>(await request.put(`${endpoint}/${news.id}`, {
      headers, data: { ...data, version: published.news.version },
    }));
    expect((await anonymous.get(publicCover)).status()).toBe(404);
    expect((await request.delete(`${endpoint}/${news.id}`, { headers, data: { version: draft.news.version } })).status()).toBe(200);
  } finally {
    await anonymous.dispose();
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

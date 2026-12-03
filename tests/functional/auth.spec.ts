import { expect, test } from "@playwright/test";
import { once } from "node:events";
import { request as httpRequest, type IncomingMessage } from "node:http";
import { accounts, authState, loginForm, origin, personalPassword } from "./fixtures";

const mismatch = /Nama pengguna atau kata sandi tidak cocok/;

test("FT-03 dan FT-04 menampilkan pesan yang sama untuk dua jenis login gagal", async ({ page }) => {
  const alert = page.getByRole("main").getByRole("alert");
  expect((await loginForm(page, accounts.admin, "password-fixture-salah")).status()).toBe(401);
  await expect(alert).toHaveText(mismatch);
  expect((await loginForm(page, "akun_uji_tidak_terdaftar", "password-fixture-salah")).status()).toBe(401);
  await expect(alert).toHaveText(mismatch);
  await expect(page).toHaveURL(/\/login$/);
});

test("FT-05 meminta isian login di UI dan menolak payload kosong di API", async ({ page, request }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  const username = page.getByLabel("Nama pengguna", { exact: true });
  await expect(username).toBeFocused();
  expect(await username.evaluate((field: HTMLInputElement) => field.validity.valueMissing)).toBe(true);
  await expect(page).toHaveURL(/\/login$/);
  const response = await request.post("/api/auth/login", { headers: origin(), data: { username: "", password: "" } });
  expect(response.status()).toBe(400);
});

test("API login menerima JSON tepat pada batas dan menolak kelebihan byte sebelum validasi field", async ({ request }) => {
  const base = JSON.stringify({ username: "", password: "" });
  const bodyAtLimit = base.padEnd(64 * 1024, " ");
  const headers = { ...origin(), "Content-Type": "application/json" };
  const atLimit = await request.post("/api/auth/login", { headers, data: bodyAtLimit });
  expect(atLimit.status()).toBe(400);
  expect(await atLimit.json()).toEqual({ error: "Username dan password wajib diisi" });

  const overLimit = await request.post("/api/auth/login", { headers, data: `${bodyAtLimit} ` });
  expect(overLimit.status()).toBe(413);
  expect((await overLimit.json()).error).toContain("64 KiB");
});

test("API login mengirim 413 untuk badan chunked sebelum pengiriman selesai", async ({ baseURL }) => {
  const request = httpRequest(new URL("/api/auth/login", baseURL), {
    method: "POST",
    headers: { ...origin(), "Content-Type": "application/json" },
    signal: AbortSignal.timeout(5_000),
  });
  try {
    const pending = once(request, "response") as Promise<[IncomingMessage]>;
    request.write("{}".padEnd(64 * 1024, " "));
    request.write(" ");
    const [response] = await pending;
    expect(response.statusCode).toBe(413);
    expect(response.headers.connection).toBe("close");
    const chunks = [];
    for await (const chunk of response) chunks.push(chunk);
    expect(JSON.parse(Buffer.concat(chunks).toString()).error).toContain("64 KiB");
  } finally {
    request.destroy();
  }
});

test("FT-06 menerima alias admin dan membuka dashboard", async ({ page }) => {
  await loginForm(page, "admin", personalPassword("admin"));
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

test("FT-07 dan FT-08 logout mencabut sesi ini dan mempertahankan sesi lain", async ({ page, browser, baseURL }) => {
  expect((await loginForm(page, accounts.admin, personalPassword("admin"))).status()).toBe(200);
  await expect(page).toHaveURL(/\/dashboard$/);
  const sameSession = await browser.newContext({ baseURL, storageState: await page.context().storageState() });
  const independentSession = await browser.newContext({ baseURL, storageState: authState("admin") });
  try {
    expect((await sameSession.request.get("/api/auth/me")).status()).toBe(200);
    const logout = page.getByRole("button", { name: "Keluar dari Akun" });
    await page.route("**/api/auth/logout", (route) => route.fulfill({ status: 503 }));
    await logout.click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(/Sesi belum berhasil diakhiri/);
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.unroute("**/api/auth/logout");
    await logout.click();
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
    expect((await page.context().cookies()).map(({ name }) => name)).not.toContain("dpupkp_session");
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
    expect((await sameSession.request.get("/api/auth/me")).status()).toBe(401);
    expect((await independentSession.request.get("/api/auth/me")).status()).toBe(200);
  } finally {
    await sameSession.close();
    await independentSession.close();
  }
});

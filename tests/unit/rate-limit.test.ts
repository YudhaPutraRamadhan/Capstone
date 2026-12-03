import { beforeEach, expect, jest, test } from "@jest/globals";
import { execute, queryOne } from "@/lib/db";
import { beginLoginAttempt, resetLoginAttempts } from "@/lib/rateLimit";

const store = jest.mocked(queryOne);
const write = jest.mocked(execute);
const key = "staf-fixture|192.0.2.10";

beforeEach(() => {
  write.mockResolvedValue({ rowCount: 0 });
});

test("UT-27 memberikan token reservasi saat PostgreSQL mengizinkan percobaan", async () => {
  store.mockResolvedValueOnce({ attempts: 1, retry_ms: 0 });

  const result = await beginLoginAttempt(key);

  expect(result).toEqual({ allowed: true, token: expect.stringMatching(/^[a-f0-9-]{36}$/), retryAfterMs: 0 });
  expect(store).toHaveBeenCalledTimes(1);
  expect(store).toHaveBeenCalledWith(expect.any(String), [expect.stringMatching(/^[a-f0-9]{64}$/), result.token]);
});

test("UT-28 meneruskan waktu tunggu yang dikembalikan pada percobaan kelima", async () => {
  store.mockResolvedValueOnce({ attempts: 5, retry_ms: 600_000 });

  await expect(beginLoginAttempt(key)).resolves.toMatchObject({ allowed: true, retryAfterMs: 600_000 });
});

test("UT-29 menolak reservasi yang diblokir dan mengembalikan waktu tunggu", async () => {
  store.mockResolvedValueOnce(null).mockResolvedValueOnce({ retry_ms: 42_000 });

  await expect(beginLoginAttempt(key)).resolves.toEqual({ allowed: false, token: "", retryAfterMs: 42_000 });
});

test.each([null, { retry_ms: 50 }])("tetap menolak dengan waktu tunggu minimal jika hasil DB %j", async (row) => {
  store.mockResolvedValueOnce(null).mockResolvedValueOnce(row);

  await expect(beginLoginAttempt(key)).resolves.toEqual({ allowed: false, token: "", retryAfterMs: 1000 });
});

test("UT-30 mengirim hash kunci dan token reservasi saat mereset percobaan", async () => {
  store.mockResolvedValueOnce({ attempts: 1, retry_ms: 0 });
  const { token } = await beginLoginAttempt(key);
  const reservationParameters = store.mock.calls[0]?.[1];

  await resetLoginAttempts(key, token);

  expect(write).toHaveBeenLastCalledWith(
    expect.stringContaining("key_hash = $1 AND attempt_token = $2"),
    reservationParameters,
  );
});

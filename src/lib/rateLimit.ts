/**
 * Pembatas laju (rate limiter) sederhana berbasis memori.
 *
 * Bertujuan mencegah percobaan *brute force* kata sandi dan percobaan
 * login otomatis (credential stuffing).
 *
 * CATATAN: implementasi ini menyimpan penghitung di memori proses, sehingga
 * akan kembali ke awal ketika server di-restart dan tidak terdistribusi
 * lintas instance. Untuk deployment multi-instance, ganti dengan penyimpanan
 * bersama (Redis / basis data).
 */

interface AttemptRecord {
  /** Waktu percobaan terakhir yang gagal (epoch milidetik). */
  lastFailure: number;
  /** Jumlah kegagalan beruntun. */
  failures: number;
  /** Waktu sampai permintaan berikutnya diizinkan (epoch milidetik). */
  blockedUntil: number;
}

const MAX_ATTEMPTS = 5;
/** Jeda antar percobaan yang meningkat secara eksponensial. */
const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 15 * 60 * 1_000;
/** Durasi pemblokiran setelah melewati batas percobaan. */
const BLOCK_DURATION_MS = 10 * 60 * 1_000;

const attempts = new Map<string, AttemptRecord>();

/** Membersihkan entri yang sudah kedaluwarsa agar map tidak tumbuh terus. */
function prune(now: number): void {
  for (const [key, record] of attempts) {
    if (now - record.lastFailure > BLOCK_DURATION_MS * 2) {
      attempts.delete(key);
    }
  }
}

/**
 * Memeriksa apakah percobaan login untuk sebuah kunci saat ini diizinkan.
 *
 * Mengembalikan sisa waktu blokir dalam milidetik, atau `0` bila diizinkan.
 */
export function getBlockRemainingMs(key: string): number {
  const now = Date.now();
  const record = attempts.get(key);
  if (!record) return 0;

  if (record.blockedUntil > now) {
    return record.blockedUntil - now;
  }
  return 0;
}

/**
 * Mencatat percobaan login yang gagal.
 *
 * @returns jeda (dalam milidetik) sebelum percobaan berikutnya diizinkan.
 */
export function registerFailedLogin(key: string): number {
  const now = Date.now();
  prune(now);

  const record = attempts.get(key) ?? {
    lastFailure: now,
    failures: 0,
    blockedUntil: 0,
  };

  // Jika sebelumnya sudah diblokir dan blokirnya masih aktif, perpanjang.
  if (record.blockedUntil > now) {
    record.blockedUntil = now + BLOCK_DURATION_MS;
    attempts.set(key, record);
    return record.blockedUntil - now;
  }

  record.failures += 1;
  record.lastFailure = now;

  if (record.failures >= MAX_ATTEMPTS) {
    record.blockedUntil = now + BLOCK_DURATION_MS;
    attempts.set(key, record);
    return record.blockedUntil - now;
  }

  // Jeda eksponensial: 1s, 2s, 4s, 8s ...
  const delay = Math.min(BASE_DELAY_MS * 2 ** (record.failures - 1), MAX_DELAY_MS);
  attempts.set(key, record);
  return delay;
}

/**
 * Menghapus riwayat kegagalan setelah login berhasil.
 */
export function resetLoginAttempts(key: string): void {
  attempts.delete(key);
}

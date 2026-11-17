import { Pool, QueryResult, QueryResultRow } from "pg";

let pool: Pool | null = null;

/**
 * Mengembalikan instance Connection Pool PostgreSQL.
 *
 * Menggunakan singleton berbasis globalThis agar tidak membuka koneksi
 * berulang kali saat proses Hot Module Replacement (HMR) pada mode development.
 */
export function getPgPool(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        "DATABASE_URL belum disetel. Masukkan connection string PostgreSQL."
      );
    }

    const globalObj = globalThis as unknown as { _pgPool?: Pool };
    if (globalObj._pgPool) {
      pool = globalObj._pgPool;
    } else {
      const url = new URL(connectionString);
      const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
      const explicitTls = ["sslmode", "ssl", "sslcert", "sslkey", "sslrootcert"]
        .some((key) => url.searchParams.has(key));
      pool = new Pool({
        connectionString,
        ssl: explicitTls ? undefined : !loopback,
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      });

      pool.on("error", (err) => {
        console.error("[PostgreSQL Pool Error]:", err);
      });

      if (process.env.NODE_ENV !== "production") {
        globalObj._pgPool = pool;
      }
    }
  }
  return pool;
}

/**
 * Menjalankan kueri SQL dan mengembalikan seluruh baris hasil sebagai array.
 */
export async function query<T extends QueryResultRow = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  const p = getPgPool();
  const res: QueryResult<T> = await p.query<T>(text, params);
  return res.rows;
}

/**
 * Menjalankan kueri SQL dan mengembalikan tepat 1 baris hasil (atau null bila tidak ada).
 */
export async function queryOne<T extends QueryResultRow = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

/**
 * Menjalankan perintah SQL (INSERT, UPDATE, DELETE) dan mengembalikan jumlah baris yang terpengaruh.
 */
export async function execute(
  text: string,
  params?: unknown[]
): Promise<{ rowCount: number }> {
  const p = getPgPool();
  const res = await p.query(text, params);
  return { rowCount: res.rowCount ?? 0 };
}

import pg from "pg";

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function run() {
  try {
    console.log("1. Creating guest_books table in Supabase...");
    await pool.query(`
      CREATE TABLE IF NOT EXISTS guest_books (
        id SERIAL PRIMARY KEY,
        nama VARCHAR(150) NOT NULL,
        alamat TEXT NOT NULL,
        no_telp VARCHAR(50) NOT NULL,
        keperluan TEXT,
        ip_address VARCHAR(50),
        user_agent TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_guest_books_created_at ON guest_books(created_at);
      ALTER TABLE guest_books ENABLE ROW LEVEL SECURITY;
    `);
    console.log("   [OK] Tabel guest_books berhasil dibuat dengan RLS!");

    console.log("2. Mereset site_access_logs ke 0...");
    await pool.query("TRUNCATE TABLE site_access_logs RESTART IDENTITY;");
    const countLogs = await pool.query("SELECT COUNT(*) FROM site_access_logs;");
    console.log("   [OK] site_access_logs berhasil di-reset. Total data:", countLogs.rows[0].count);

    console.log("3. Memeriksa tabel guest_books...");
    const countGuest = await pool.query("SELECT COUNT(*) FROM guest_books;");
    console.log("   [OK] Total data guest_books saat ini:", countGuest.rows[0].count);

  } catch (err) {
    console.error("Migration error:", err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

run();

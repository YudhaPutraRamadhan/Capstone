import pg from 'pg';

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const tables = [
  'roles',
  'divisions',
  'users',
  'project_data',
  'feedbacks',
  'site_access_logs'
];

async function fixRLS() {
  console.log("=== Mengaktifkan Row Level Security (RLS) di Supabase ===");
  try {
    for (const table of tables) {
      await pool.query(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
      console.log(`[OK] RLS diaktifkan untuk tabel: ${table}`);
    }

    // Periksa kembali status tabel
    const res = await pool.query(`
      SELECT tablename, rowsecurity 
      FROM pg_tables 
      WHERE schemaname = 'public'
      ORDER BY tablename;
    `);
    console.log("\nStatus RLS Terkini:");
    console.table(res.rows);

    // Tes kueri aplikasi: apakah user postgres masih bisa baca data dengan normal?
    const testUsers = await pool.query(`SELECT count(*) FROM users;`);
    console.log(`\n[Verifikasi] Akses aplikasi (user postgres) membaca tabel users: ${testUsers.rows[0].count} baris ditemukan (Bypass RLS berfungsi normal).`);
    
  } catch (err) {
    console.error("Gagal mengaktifkan RLS:", err);
  } finally {
    await pool.end();
  }
}

fixRLS();

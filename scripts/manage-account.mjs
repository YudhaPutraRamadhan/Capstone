import bcrypt from "bcryptjs";
import pg from "pg";
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_BYTES, isRetiredDemoPassword } from "../src/lib/password-policy.mjs";

const [action, username, displayName] = process.argv.slice(2);
const cleanUsername = username?.trim();
if (
  !["bootstrap", "reset"].includes(action) || !cleanUsername ||
  (action === "bootstrap" && !displayName?.trim())
) {
  throw new Error('Gunakan "npm run db:account -- bootstrap <username> <nama>" atau "npm run db:account -- reset <username>".');
}
if (
  action === "bootstrap" &&
  (!/^[a-z0-9_]{3,30}$/.test(cleanUsername) || ["admin", "bina_marga"].includes(cleanUsername))
) {
  throw new Error("Gunakan username dengan 3–30 huruf kecil, angka, atau garis bawah. Pilih username selain alias admin dan bina_marga.");
}

const temporaryPassword = process.env.ACCOUNT_TEMP_PASSWORD;
const connectionString = process.env.MIGRATION_DATABASE_URL;
if (!connectionString) throw new Error("Tetapkan MIGRATION_DATABASE_URL.");
if (!temporaryPassword || temporaryPassword.trim().length < MIN_PASSWORD_LENGTH || bcrypt.truncates(temporaryPassword)) {
  throw new Error(`Tetapkan ACCOUNT_TEMP_PASSWORD acak dengan minimal ${MIN_PASSWORD_LENGTH} karakter dan maksimal ${MAX_PASSWORD_BYTES} byte.`);
}
if (isRetiredDemoPassword(temporaryPassword)) {
  throw new Error("Kata sandi demo lama sudah tidak berlaku. Gunakan kata sandi sementara baru.");
}

const client = new pg.Client({ connectionString });
const hashedPassword = await bcrypt.hash(temporaryPassword, 10);
try {
  await client.connect();
  await client.query("BEGIN");

  if (action === "bootstrap") {
    await client.query("LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE");
    const { rowCount } = await client.query(
      `INSERT INTO users (name, username, password, role_id, must_change_password)
       SELECT $1, $2, $3, 1, TRUE
       WHERE NOT EXISTS (SELECT 1 FROM users WHERE role_id = 1)`,
      [displayName.trim(), cleanUsername, hashedPassword],
    );
    if (!rowCount) throw new Error("Database sudah memiliki Super Admin. Gunakan reset untuk akun yang ada.");
  } else {
    const { rowCount } = await client.query(
      `UPDATE users
          SET password = $1, must_change_password = TRUE, password_version = password_version + 1
        WHERE username = $2`,
      [hashedPassword, cleanUsername],
    );
    if (!rowCount) throw new Error("Akun tidak ditemukan.");
  }

  await client.query("COMMIT");
  console.log("Kata sandi sementara siap. Pengguna harus menggantinya saat masuk.");
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}

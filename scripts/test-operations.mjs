import assert from "node:assert/strict";
import { Client } from "pg";
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { mkdtemp, writeFile, readFile, readdir, rm, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { setTimeout as delay } from "node:timers/promises";
import { createStructuredLogger } from "../src/lib/structured-log.cjs";
import { runRetention } from "./lib/operational-retention.mjs";
import { packageRelease, verifyRelease, smokeTest } from "./lib/release-artifact.mjs";
import { loginFixture, cookieFrom, apiFetch } from "./test-auth-helpers.mjs";

const base = process.env.BASE_URL || "http://localhost:3000";
const ownerUrl = new URL(process.env.MIGRATION_DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(ownerUrl.hostname));
assert.equal(ownerUrl.pathname, "/dpupkp_test", "Operations tests need the disposable fixture database.");
assert.ok(process.env.RETENTION_DATABASE_URL, "Set RETENTION_DATABASE_URL to the restricted maintenance role.");
const db = new Client({ connectionString: ownerUrl.toString() }); await db.connect();
const directory = await mkdtemp(join(tmpdir(), "dpupkp-ops-test-"));
const Cookie = cookieFrom(await loginFixture(base));
const guestIds = []; const auditIds = []; const receiptIds = []; let app;
const retention = { MODE: "preview", APPROVAL_REFERENCE: "", ARCHIVE_DIR: join(directory, "audit"),
  UPLOAD_DIR: process.env.UPLOAD_DIR, LOG_DIR: join(directory, "retention-logs"), BATCH_SIZE: 100 };
const mutate = (path, method, body, cookie = Cookie) => apiFetch(base + path, {
  method, headers: { Cookie: cookie, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
});

async function stop() {
  if (app && app.exitCode === null && app.signalCode === null) { const exited = once(app, "exit"); app.kill(); await exited; }
}
try {
  const guest = await mutate("/api/public/guest-book", "POST", { nama: "Tamu Uji", domisili: "Tidak dicatat", keperluan: "Melihat katalog", no_telp: "081234567899" });
  assert.equal(guest.status, 200);
  assert.deepEqual(Object.keys(await guest.json()).sort(), ["message", "ok"]);
  const guestCookie = guest.headers.getSetCookie().find((value) => value.startsWith("dpupkp_guest_session="));
  assert.match(guestCookie, /HttpOnly/); assert.match(guestCookie, /Secure/);
  assert.ok(!guestCookie.includes("Tamu") && !guestCookie.includes("081234"));
  const newGuest = (await db.query("SELECT * FROM guest_books WHERE nama = 'Tamu Uji' ORDER BY id DESC LIMIT 1")).rows[0];
  guestIds.push(newGuest.id);
  assert.equal(newGuest.no_telp, ""); assert.equal(newGuest.ip_address, null); assert.equal(newGuest.user_agent, null);
  const flag = guestCookie.split(";")[0];
  assert.equal((await (await fetch(base + "/api/public/guest-session", { headers: { Cookie: flag } })).json()).active, true);
  assert.equal((await (await fetch(base + "/api/public/guest-session", { headers: { Cookie: "dpupkp_guest_session=legacy_identity" } })).json()).active, false);
  assert.equal((await mutate("/api/public/guest-session", "DELETE", undefined, flag)).status, 200);
  const staffCookie = cookieFrom(await loginFixture(base, "bidang_binamarga"));
  assert.equal((await fetch(base + "/api/guest-books", { headers: { Cookie: staffCookie } })).status, 403);
  assert.equal((await fetch(base + "/api/operations", { headers: { Cookie: staffCookie } })).status, 403);
  const operations = await fetch(base + "/api/operations", { headers: { Cookie } });
  assert.equal(operations.status, 200);
  assert.ok(!JSON.stringify(await operations.json()).includes(process.env.UPLOAD_DIR));
  assert.equal((await (await fetch(base + "/api/public/stats")).json()).pengunjung_unik_tahunan, null);
  console.log("[PASS] Guest minimization, opaque HttpOnly cookie, protected PII/operations and truthful aggregate metrics.");

  // Legacy fixtures are inserted with the old contact fields before enforcing
  // the new trigger again. This affects ONLY the disposable test transaction.
  await db.query("BEGIN");
  await db.query("ALTER TABLE guest_books DISABLE TRIGGER guest_minimization");
  const oldGuests = (await db.query(`INSERT INTO guest_books(nama, alamat, no_telp, ip_address, user_agent, created_at, retention_hold)
    VALUES ('Legacy Private', 'Exact private address', '081122334455', '198.51.100.1', 'private-agent', now()-interval '400 days', false),
           ('Held Private', 'Held address', '089999999999', '198.51.100.2', 'held-agent', now()-interval '400 days', true) RETURNING id`)).rows;
  guestIds.push(...oldGuests.map((row) => row.id));
  await db.query("ALTER TABLE guest_books ENABLE TRIGGER guest_minimization"); await db.query("COMMIT");
  const logs = (await db.query(`INSERT INTO activity_logs(user_name,user_role,action,entity_type,description,ip_address,created_at,retention_hold)
    VALUES ('Legacy Private','Tamu','GUEST_ACCESS','GUEST_BOOK','081122334455 Exact private address','198.51.100.1',now()-interval '400 days',false),
           ('Staff','Admin','LOGIN','AUTH','Administrative action','198.51.100.2',now()-interval '400 days',false),
           ('Held Staff','Admin','LOGIN','AUTH','Held evidence','198.51.100.3',now()-interval '400 days',true) RETURNING id`)).rows;
  auditIds.push(...logs.map((row) => row.id));
  const preview = await runRetention(retention, process.env.RETENTION_DATABASE_URL);
  assert.ok(preview.auditEligible >= 2); assert.ok(preview.guestEligible >= 1);
  const cliConfig = join(directory, "retention-preview.json");
  await writeFile(cliConfig, JSON.stringify({ ...retention, MAX_BATCHES: 2 }));
  const cliPreview = spawnSync(process.execPath, ["scripts/run-retention.mjs", cliConfig], { windowsHide: true, encoding: "utf8" });
  assert.equal(cliPreview.status, 0);
  const cliReport = JSON.parse(cliPreview.stdout.trim().split("\n").at(-1));
  assert.equal(cliReport.batches, 1); assert.equal(cliReport.archived, 0);
  assert.equal((await db.query("SELECT nama FROM guest_books WHERE id=$1", [oldGuests[0].id])).rows[0].nama, "Legacy Private");
  await assert.rejects(runRetention({ ...retention, MODE: "apply" }, process.env.RETENTION_DATABASE_URL), /persetujuan/);
  const applied = await runRetention({ ...retention, MODE: "apply", APPROVAL_REFERENCE: "TEST-ONLY-DRAFT-REFERENCE" }, process.env.RETENTION_DATABASE_URL);
  assert.ok(applied.archived >= 2); assert.ok(applied.anonymized >= 1);
  const anonymized = (await db.query("SELECT * FROM guest_books WHERE id=$1", [oldGuests[0].id])).rows[0];
  assert.equal(anonymized.no_telp, ""); assert.ok(anonymized.anonymized_at); assert.equal(anonymized.ip_address, null);
  assert.equal((await db.query("SELECT nama FROM guest_books WHERE id=$1", [oldGuests[1].id])).rows[0].nama, "Held Private");
  assert.equal((await db.query("SELECT count(*)::int AS n FROM activity_logs WHERE id=$1", [logs[2].id])).rows[0].n, 1);
  const restricted = new Client({ connectionString: process.env.RETENTION_DATABASE_URL }); await restricted.connect();
  try {
    await assert.rejects(restricted.query("SELECT * FROM users LIMIT 1"), { code: "42501" });
    assert.equal((await restricted.query("DELETE FROM activity_logs WHERE id=$1", [logs[2].id])).rowCount, 0);
    await assert.rejects(restricted.query("UPDATE guest_books SET retention_hold=false WHERE id=$1", [oldGuests[1].id]), { code: "42501" });
  } finally { await restricted.end(); }
  const receipt = (await db.query("SELECT * FROM audit_archive_receipts WHERE first_id <= $1 AND last_id >= $1", [logs[0].id])).rows[0];
  receiptIds.push(receipt.id);
  const archivePath = join(retention.ARCHIVE_DIR, receipt.folder);
  const archiveText = gunzipSync(await readFile(join(archivePath, "audit.jsonl.gz"))).toString();
  assert.ok(!archiveText.includes("081122334455") && !archiveText.includes("Legacy Private") && !archiveText.includes("198.51.100"));
  await db.query("UPDATE audit_archive_receipts SET archived_at = now()-interval '3000 days', retention_hold=true WHERE id=$1", [receipt.id]);
  const purgeConfig = { ...retention, MODE: "apply", APPROVAL_REFERENCE: "TEST-ONLY-DRAFT-REFERENCE", PURGE_ARCHIVES: true };
  await runRetention(purgeConfig, process.env.RETENTION_DATABASE_URL);
  await readFile(join(archivePath, "audit.jsonl.gz"));
  // Simulate a crash after committing the purge marker and deleting one file.
  await db.query("UPDATE audit_archive_receipts SET retention_hold=false, purge_started_at=now() WHERE id=$1", [receipt.id]);
  await unlink(join(archivePath, "audit.jsonl.gz"));
  await runRetention(purgeConfig, process.env.RETENTION_DATABASE_URL);
  assert.ok((await db.query("SELECT purged_at FROM audit_archive_receipts WHERE id=$1", [receipt.id])).rows[0].purged_at);
  const badDestination = join(directory, "archive-is-a-file"); await writeFile(badDestination, "fixture");
  const failureGuest = (await db.query("INSERT INTO guest_books(nama,alamat,no_telp,created_at) VALUES('Preserved Name','Tidak dicatat','',now()-interval '400 days') RETURNING id")).rows[0];
  guestIds.push(failureGuest.id);
  const failureAudit = (await db.query("INSERT INTO activity_logs(user_name,user_role,action,entity_type,description,created_at) VALUES('Fixture','Admin','LOGIN','AUTH','Retain on failure',now()-interval '400 days') RETURNING id")).rows[0];
  auditIds.push(failureAudit.id);
  await assert.rejects(runRetention({ ...purgeConfig, PURGE_ARCHIVES:false, ARCHIVE_DIR:badDestination }, process.env.RETENTION_DATABASE_URL));
  assert.equal((await db.query("SELECT nama FROM guest_books WHERE id=$1", [failureGuest.id])).rows[0].nama, "Preserved Name");
  assert.equal((await db.query("SELECT count(*)::int AS n FROM activity_logs WHERE id=$1", [failureAudit.id])).rows[0].n, 1);
  console.log("[PASS] Preview/approval gate, restricted maintenance role, archive verification, anonymization, legal holds and resumable purge.");

  const logRoot = join(directory, "structured");
  const logger = createStructuredLogger({ directory: logRoot, maxBytes: 1024, files: 2 });
  for (let i=0;i<60;i++) logger.record("info", "fixture_event", { count: i, password: "MUST_NOT_APPEAR", headers: { cookie: "MUST_NOT_APPEAR" } });
  const logFiles = await readdir(logRoot); assert.ok(logFiles.length <= 3);
  for (const file of logFiles) { const text = await readFile(join(logRoot,file), "utf8"); assert.ok(!text.includes("MUST_NOT_APPEAR")); for (const line of text.trim().split("\n")) JSON.parse(line); }
  const monitorConfig = join(directory, "monitor.json");
  const monitorLogs = join(directory, "monitor-logs");
  await writeFile(monitorConfig, JSON.stringify({ HEALTH_URL: base + "/api/health", LOG_DIR: monitorLogs, DISKS: [{ label: "missing", path: join(directory, "not-mounted") }] }));
  for (let i=0;i<3;i++) { const result = spawnSync(process.execPath,["scripts/monitor-host.mjs",monitorConfig],{ windowsHide:true, encoding:"utf8" }); assert.equal(result.status, i===2 ? 2 : 0); }
  assert.equal(JSON.parse(await readFile(join(monitorLogs,"status.json"),"utf8")).alert, true);
  console.log("[PASS] Redacted JSONL, bounded log rotation and persistent three-sample disk/RAM/health alert state.");

  const probe = createServer(); probe.listen(0,"127.0.0.1"); await once(probe,"listening"); const port=probe.address().port; await new Promise((resolve)=>probe.close(resolve));
  app=spawn(process.execPath,[".next/standalone/server.js"],{ windowsHide:true,stdio:"ignore",env:{...process.env,HOSTNAME:"127.0.0.1",PORT:String(port),LOG_DIR:join(directory,"child-logs"),ENABLE_DEMO_DOCUMENTS:"true"} });
  app.on("error",()=>{});
  for(let i=0;i<40;i++){try{if((await fetch(`http://127.0.0.1:${port}/api/health`)).status===200)break;}catch{} await delay(100);}
  const missing=await fetch(`http://127.0.0.1:${port}/docs/missing-${randomUUID()}.pdf`,{headers:{Cookie}});
  assert.equal(missing.status,404); assert.match(missing.headers.get("content-type"),/json/); await stop();
  assert.equal((await smokeTest(base)).status,"passed");
  const releaseRoot=join(directory,"release");
  const built=await packageRelease(releaseRoot,{development:true});
  await verifyRelease(releaseRoot,{allowDevelopment:true,expected:built.manifestSha256});
  await assert.rejects(verifyRelease(releaseRoot),/development/);
  const entry=join(releaseRoot,"server.js"); const original=await readFile(entry); await writeFile(entry,"tampered");
  await assert.rejects(verifyRelease(releaseRoot,{allowDevelopment:true}),/checksum/); await writeFile(entry,original);
  await writeFile(join(releaseRoot,".env.local"),"SECRET=fixture"); await assert.rejects(verifyRelease(releaseRoot,{allowDevelopment:true}),/secret/); await unlink(join(releaseRoot,".env.local"));
  const runtimeEnv=join(directory,"runtime.env"); const migrationEnv=join(directory,"migration.env");
  const serviceFile=join(directory,"pg_service.conf"); const passFile=join(directory,"pgpass.conf"); const backupFile=join(directory,"backup.json");
  const pass=(value)=>value.replaceAll("\\","\\\\").replaceAll(":","\\:");
  await writeFile(runtimeEnv,`APP_ENV=staging\nAPP_ORIGIN=${base}\nDATABASE_URL=${process.env.DATABASE_URL}\nUPLOAD_DIR=${process.env.UPLOAD_DIR}\n`);
  await writeFile(migrationEnv,`MIGRATION_DATABASE_URL=${ownerUrl}\n`);
  await writeFile(serviceFile,`[fixture]\nhost=${ownerUrl.hostname}\nport=${ownerUrl.port}\ndbname=dpupkp_test\nuser=${decodeURIComponent(ownerUrl.username)}\nsslmode=disable\n`);
  await writeFile(passFile,[ownerUrl.hostname,ownerUrl.port,"*",decodeURIComponent(ownerUrl.username),decodeURIComponent(ownerUrl.password)].map(pass).join(":")+"\n",{mode:0o600});
  await writeFile(backupFile,JSON.stringify({UPLOAD_DIR:process.env.UPLOAD_DIR,PG_BIN:process.env.PG_BIN || "/usr/bin",PGSERVICE:"fixture",PGSERVICEFILE:serviceFile,PGPASSFILE:passFile}));
  const preflight=(origin=base)=>spawnSync(process.execPath,["scripts/release-preflight.mjs",runtimeEnv,migrationEnv,backupFile,"staging",origin],{windowsHide:true,encoding:"utf8"});
  assert.equal(preflight().status,0);
  assert.equal(preflight("https://different.internal").status,1,"Smoke must probe the deployed application origin.");
  const wrongDatabase=new URL(ownerUrl); wrongDatabase.pathname="/postgres";
  await writeFile(migrationEnv,`MIGRATION_DATABASE_URL=${wrongDatabase}\n`);
  assert.equal(preflight().status,1,"Different migration database must block a release.");
  console.log("[PASS] Missing files stay 404 even with retired demo flag; smoke, portable package, checksum tamper and production-promotion guards.");
} finally {
  await stop();
  await db.query("DELETE FROM audit_archive_receipts WHERE id = ANY($1::uuid[])",[receiptIds]);
  await db.query("DELETE FROM activity_logs WHERE id = ANY($1::int[])",[auditIds]);
  await db.query("DELETE FROM guest_books WHERE id = ANY($1::int[])",[guestIds]);
  await db.end();
  const target=resolve(directory); assert.equal(dirname(target).toLowerCase(),resolve(tmpdir()).toLowerCase()); assert.ok(basename(target).startsWith("dpupkp-ops-test-"));
  await rm(target,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}

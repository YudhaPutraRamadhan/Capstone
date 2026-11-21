/* eslint-disable @typescript-eslint/no-require-imports -- Synchronous CJS bootstrap runs before the generated Next server. */
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const key = Symbol.for('dpupkp.structured.logger');
const allowed = new Set(['route', 'method', 'status', 'durationMs', 'count', 'errorCode', 'requestId', 'stage', 'reason']);

function createStructuredLogger(options = {}) {
  const directory = options.directory || '';
  if (directory && !path.isAbsolute(directory)) throw new Error('LOG_DIR harus absolut.');
  const maxBytes = Number(options.maxBytes || 10485760);
  const files = Number(options.files || 14);
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1024 || !Number.isSafeInteger(files) || files < 1 || files > 60) throw new Error('Rotasi log tidak valid.');
  const state = { written: 0, writeErrors: 0 };
  function record(level, event, fields = {}) {
    const clean = {};
    for (const [name, value] of Object.entries(fields)) {
      if (!allowed.has(name)) continue;
      if (typeof value === 'number' && Number.isFinite(value)) clean[name] = value;
      else if (typeof value === 'string' && /^[A-Za-z0-9_./[\] :\-]{0,150}$/.test(value)) clean[name] = value;
    }
    const release = /^[a-f0-9]{7,40}$/.test(process.env.RELEASE_ID || '') ? process.env.RELEASE_ID : 'unversioned';
    const line = JSON.stringify({ at: new Date().toISOString(), level: ['info','warn','error'].includes(level) ? level : 'info',
      event: /^[a-z][a-z0-9_.]{0,80}$/.test(event) ? event : 'invalid_event', release, ...clean }) + '\n';
    try {
      if (!directory) process.stdout.write(line);
      else {
        fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
        const current = path.join(directory, 'app.jsonl');
        const checked = (file) => {
          try { const stat = fs.lstatSync(file); if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Unsafe log path'); return stat; }
          catch (error) { if (error.code === 'ENOENT') return null; throw error; }
        };
        const stat = checked(current);
        if (stat && stat.size + Buffer.byteLength(line) > maxBytes) {
          const oldest = path.join(directory, `app.${files}.jsonl`);
          if (checked(oldest)) fs.unlinkSync(oldest);
          for (let i = files - 1; i > 0; i--) {
            const old = path.join(directory, `app.${i}.jsonl`);
            if (checked(old)) fs.renameSync(old, path.join(directory, `app.${i + 1}.jsonl`));
          }
          fs.renameSync(current, path.join(directory, 'app.1.jsonl'));
        }
        fs.appendFileSync(current, line, { mode: 0o600 });
      }
      state.written++;
    } catch {
      state.writeErrors++;
      process.stderr.write('{"level":"error","event":"structured_log_write_failed"}\n');
    }
  }
  return { record, state };
}

function logger() {
  globalThis[key] ||= { logger: createStructuredLogger({ directory: process.env.LOG_DIR,
    maxBytes: process.env.LOG_MAX_BYTES, files: process.env.LOG_FILES }), installed: false };
  return globalThis[key];
}
function logEvent(level, event, fields = {}) { logger().logger.record(level, event, fields); }
function logState() { return { ...logger().logger.state }; }
function installConsoleLogger() {
  const current = logger();
  if (current.installed) return;
  current.installed = true;
  for (const method of ['log', 'info', 'warn', 'error', 'debug']) {
    console[method] = (...values) => {
      // Arbitrary messages, Error.message/stack, SQL detail and objects may carry
      // PII or secrets. Keep only a bounded driver code; never serialize them.
      const code = values.find((value) => value instanceof Error && /^[A-Z0-9_]{2,32}$/.test(value.code || ''))?.code;
      logEvent(method === 'error' ? 'error' : method === 'warn' ? 'warn' : 'info', `console_${method}`, code ? { errorCode: code } : {});
    };
  }
  logEvent('info', 'application_started', { requestId: randomUUID() });
}
module.exports = { createStructuredLogger, logEvent, logState, installConsoleLogger };

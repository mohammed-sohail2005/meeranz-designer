// Storage. Uses the libSQL client, which talks to either:
//  – a local SQLite file (default: data/meeranz.db) when running on your own computer, or
//  – a Turso database when TURSO_DATABASE_URL is set (needed on Vercel, whose disk is wiped between requests).
// Both are SQLite, so the same SQL works everywhere.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const dataDir = process.env.DATA_DIR || path.join(root, 'data');
export const uploadDir = path.join(dataDir, 'uploads', 'fabrics');

const remoteUrl = (process.env.TURSO_DATABASE_URL || '').trim();
export const usingLocalDisk = !remoteUrl || remoteUrl.startsWith('file:');

// Set-up problems are reported to the browser instead of crashing, so the owner can see what to fix.
// On Vercel a local file database would silently lose every order, so it is refused.
function configProblem() {
  if (!process.env.VERCEL) return null;
  if (!remoteUrl) return 'The database is not set up: add TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel → Project → Settings → Environment Variables, then redeploy.';
  if (remoteUrl.startsWith('file:')) return null;
  if (!/^(libsql|https|wss?):\/\//.test(remoteUrl)) return 'TURSO_DATABASE_URL looks wrong: it should start with libsql:// (copy it from the Turso dashboard), then redeploy.';
  if (!process.env.TURSO_AUTH_TOKEN) return 'TURSO_AUTH_TOKEN is missing: create a token for the database in Turso, add it in Vercel → Settings → Environment Variables, then redeploy.';
  return null;
}
const problem = configProblem();

// Off Vercel, fabric photos are saved in data/uploads (unless Vercel Blob is configured).
if (!process.env.VERCEL) mkdirSync(uploadDir, { recursive: true });

// Online databases use the pure-JavaScript client (works on Vercel); a local file needs the full client.
const clientPromise = problem ? null : (async () => {
  if (remoteUrl && !usingLocalDisk) {
    const { createClient } = await import('@libsql/client/web');
    return createClient({ url: remoteUrl, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  const { createClient } = await import('@libsql/client');
  return createClient({ url: remoteUrl || pathToFileURL(path.join(dataDir, 'meeranz.db')).href });
})();
const getClient = async () => {
  if (problem) throw Object.assign(new Error(problem), { expose: true });
  return clientPromise;
};

// ---------- query helpers ----------
// Rows come back as plain objects; args are either positional (?, ?) or one object of named values (:name).

const toArgs = (args) => (args.length === 1 && args[0] && typeof args[0] === 'object' && !Array.isArray(args[0]) ? args[0] : args);
const plain = (rs) => rs.rows.map((row) => Object.fromEntries(rs.columns.map((c, i) => [c, row[i]])));

function wrap(exec) {
  return {
    async all(sql, ...args) { return plain(await exec({ sql, args: toArgs(args) })); },
    async get(sql, ...args) { return (await this.all(sql, ...args))[0]; },
    async run(sql, ...args) {
      const rs = await exec({ sql, args: toArgs(args) });
      return { changes: rs.rowsAffected, lastInsertRowid: rs.lastInsertRowid == null ? null : Number(rs.lastInsertRowid) };
    },
  };
}

export const db = wrap(async (stmt) => (await getClient()).execute(stmt));

// Runs fn(q) inside one write transaction: everything is saved together or not at all.
export async function tx(fn) {
  const t = await (await getClient()).transaction('write');
  try {
    const result = await fn(wrap((stmt) => t.execute(stmt)));
    await t.commit();
    return result;
  } catch (err) {
    await t.rollback().catch(() => {});
    throw err;
  } finally {
    t.close();
  }
}

export async function getSetting(key) {
  return (await db.get('SELECT value FROM settings WHERE key = ?', key))?.value ?? null;
}

export async function setSetting(key, value) {
  await db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
}

// ---------- schema ----------

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, created_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

-- A visit groups the people who came to the shop together (e.g. brothers, cousins, uncle).
-- Each person still gets an order of their own, with their own delivery destination.
CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY,
  label TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  order_no TEXT NOT NULL UNIQUE,
  visit_id INTEGER REFERENCES visits(id),
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  delivery_mode TEXT NOT NULL CHECK (delivery_mode IN ('pickup', 'delivery')),
  address_later INTEGER NOT NULL DEFAULT 0,
  recipient_name TEXT,
  recipient_phone TEXT,
  address_line TEXT,
  area TEXT,
  city TEXT,
  pincode TEXT,
  landmark TEXT,
  address_confirmed INTEGER NOT NULL DEFAULT 0,
  address_confirmed_at TEXT,
  due_date TEXT,
  status TEXT NOT NULL DEFAULT 'booked',
  total_amount REAL NOT NULL DEFAULT 0,
  advance_paid REAL NOT NULL DEFAULT 0,
  courier TEXT,
  tracking_no TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  garment_type TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  fabric_code TEXT,
  fabric_desc TEXT,
  fabric_color TEXT,
  fabric_meters REAL,
  fit TEXT,
  style_notes TEXT,
  measurements TEXT NOT NULL DEFAULT '{}',
  price REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS status_history (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);

-- Fabric library: a photo of each fabric bolt so customers pick the actual material.
CREATE TABLE IF NOT EXISTS fabrics (
  id INTEGER PRIMARY KEY,
  code TEXT,
  name TEXT NOT NULL,
  material TEXT,
  color TEXT,
  price_per_meter REAL NOT NULL DEFAULT 0,
  image TEXT NOT NULL,
  is_sample INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_history_order ON status_history(order_id);
`;

// Columns added after the first release. Existing databases are upgraded in place.
const ADDED_COLUMNS = [
  ['orders', 'age', 'INTEGER'],
  ['order_items', 'fabric_id', 'INTEGER REFERENCES fabrics(id)'],
  ['order_items', 'fabric_image', 'TEXT'],
  ['order_items', 'stitching_charge', 'REAL'], // per piece
  ['order_items', 'fabric_rate', 'REAL'], // ₹ per metre at the time of booking
];

async function migrate() {
  const client = await getClient();
  if (usingLocalDisk) await client.executeMultiple('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  try {
    await client.executeMultiple(SCHEMA);
  } catch (err) {
    // Typical cause on Vercel: wrong or expired TURSO_AUTH_TOKEN, or a URL for a database that was deleted.
    if (!usingLocalDisk) throw Object.assign(new Error(`Could not connect to the Turso database (${err.code || err.message}). Check TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel, then redeploy.`), { expose: true });
    throw err;
  }
  for (const [table, column, definition] of ADDED_COLUMNS) {
    const cols = await db.all(`PRAGMA table_info(${table})`);
    if (!cols.some((c) => c.name === column)) await client.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

// Every request waits for this once; later requests reuse the finished promise.
export const ready = migrate();
ready.catch(() => {}); // reported to the browser by each request, not as a crash

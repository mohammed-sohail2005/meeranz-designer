// SQLite storage using Node's built-in driver (Node 22.5+). The database file lives in ./data.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const dataDir = process.env.DATA_DIR || path.join(root, 'data');
export const uploadDir = path.join(dataDir, 'uploads', 'fabrics');
mkdirSync(uploadDir, { recursive: true });

export const db = new DatabaseSync(path.join(dataDir, 'meeranz.db'));

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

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
`);

// Columns added after the first release. Existing databases are upgraded in place.
function addColumn(table, column, definition) {
  const exists = db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
  if (!exists) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
addColumn('orders', 'age', 'INTEGER');
addColumn('order_items', 'fabric_id', 'INTEGER REFERENCES fabrics(id)');
addColumn('order_items', 'fabric_image', 'TEXT');
addColumn('order_items', 'stitching_charge', 'REAL'); // per piece
addColumn('order_items', 'fabric_rate', 'REAL');      // ₹ per metre at the time of booking

export function tx(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getSetting(key) {
  return db.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value ?? null;
}

export function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, value);
}

// Meeranz Design – order & delivery tracker: JSON API and (when running locally) the website files.
// Exports one request handler used by both server.js (your computer) and api/index.js (Vercel).
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { db, tx, getSetting, setSetting, dataDir, uploadDir, usingLocalDisk, ready } from './db.js';
import { SHOP, GARMENTS, FITS, STATUSES, STATUS_KEYS, CLOSED, FABRIC_MATERIALS, FABRIC_METRES, STITCHING_DEFAULTS, SAMPLE_FABRICS, statusLabel } from './constants.js';

const PUBLIC_DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'public');

// ---------- helpers ----------

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const bad = (msg) => new HttpError(400, msg);
const now = () => new Date().toISOString();
const str = (v) => (v == null ? '' : String(v).trim());
const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : 0; };

// Indian mobile numbers: keep the last 10 digits.
function normPhone(v) {
  const digits = str(v).replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function send(res, status, body, headers = {}) {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(data);
}

async function readJson(req, limit = 1_000_000) {
  // On Vercel the platform has already read and parsed the body into req.body.
  if (process.env.VERCEL) {
    let b;
    try { b = req.body; } catch { throw bad('Invalid JSON'); }
    if (b == null || b === '') return {};
    if (Buffer.isBuffer(b)) b = b.toString('utf8');
    if (typeof b === 'string') { try { return JSON.parse(b); } catch { throw bad('Invalid JSON'); } }
    return b;
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'Request too large – use a smaller photo.');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw bad('Invalid JSON'); }
}

// Behind Vercel's proxy the real visitor address is in x-forwarded-for.
const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';

// Simple protection against someone guessing order numbers on the public tracking page.
const attempts = new Map();
function throttle(key, limit, windowMs) {
  const t = Date.now();
  const list = (attempts.get(key) || []).filter((x) => t - x < windowMs);
  if (list.length >= limit) throw new HttpError(429, 'Too many attempts. Please wait a few minutes and try again.');
  list.push(t);
  attempts.set(key, list);
}

// ---------- fabric photos ----------

// Accepts a data: URL from the browser (already resized there), checks it really is an image, stores it:
// in Vercel Blob when BLOB_READ_WRITE_TOKEN is set, otherwise in the local data folder.
async function saveImage(dataUrl) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw bad('Add a photo of the fabric (JPG, PNG or WebP).');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 4_000_000) throw bad('Photo is too large (max 4 MB).');
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const valid = ext === 'jpg' ? buf[0] === 0xff && buf[1] === 0xd8
    : ext === 'png' ? buf.subarray(1, 4).toString() === 'PNG'
      : buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP';
  if (!valid) throw bad('That file is not a valid image.');
  const name = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import('@vercel/blob');
    const blob = await put(`fabrics/${name}`, buf, { access: 'public', contentType: `image/${m[1]}`, addRandomSuffix: false });
    return blob.url;
  }
  if (process.env.VERCEL) throw new HttpError(500, 'Photo storage is not set up. In Vercel, create a Blob store and connect it to this project.');
  await writeFile(path.join(uploadDir, name), buf);
  return `/uploads/fabrics/${name}`;
}

function cleanFabric(body) {
  const name = str(body.name).slice(0, 100);
  if (!name) throw bad('Give the fabric a name, e.g. "Navy Italian wool".');
  return {
    code: str(body.code).slice(0, 40),
    name,
    material: str(body.material).slice(0, 60),
    color: str(body.color).slice(0, 60),
    price_per_meter: num(body.price_per_meter),
  };
}

// First start: schema ready, then add the sample fabrics once.
const setup = ready.then(async () => {
  await tx(async (q) => {
    if (await q.get("SELECT 1 FROM settings WHERE key = 'fabrics_seeded'")) return;
    for (const f of SAMPLE_FABRICS) {
      await q.run(`INSERT INTO fabrics (code, name, material, color, price_per_meter, image, is_sample, created_at)
        VALUES (:code, :name, :material, :color, :price_per_meter, :image, 1, :created_at)`, { ...f, created_at: now() });
    }
    await q.run("INSERT INTO settings (key, value) VALUES ('fabrics_seeded', '1')");
  });
});
setup.catch(() => {}); // a set-up problem is reported on each request instead of crashing the function

// ---------- validation ----------

function cleanAge(v, label, required) {
  if (v === '' || v == null) {
    if (required) throw bad(`${label}: enter the age.`);
    return null;
  }
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 120) throw bad(`${label}: age must be a whole number between 0 and 120.`);
  return n;
}

async function cleanItems(items) {
  if (!Array.isArray(items) || !items.length) throw bad('Add at least one garment.');
  const out = [];
  for (const [i, it] of items.entries()) {
    const type = str(it.garment_type);
    if (!GARMENTS[type]) throw bad(`Garment ${i + 1}: choose a garment type.`);
    const measurements = {};
    for (const [key] of GARMENTS[type].fields) {
      const v = str(it.measurements?.[key]);
      if (v) measurements[key] = v.slice(0, 60);
    }
    // A fabric from the library is copied onto the order, so later edits to the library don't change old orders.
    let fabric = null;
    if (it.fabric_id) {
      fabric = await db.get('SELECT * FROM fabrics WHERE id = ?', Number(it.fabric_id));
      if (!fabric) throw bad(`Garment ${i + 1}: the chosen fabric no longer exists. Pick another one.`);
    }
    const qty = Math.max(1, Math.floor(num(it.qty)) || 1);
    const metres = it.fabric_meters === '' || it.fabric_meters == null ? null : num(it.fabric_meters);
    // Garment cost = stitching charge × qty + fabric metres × rate. The rate is the one shown when booking
    // (library price, or the rate already on the order when editing). Customer's own fabric costs nothing.
    const fabricRate = fabric ? (it.fabric_rate === '' || it.fabric_rate == null ? fabric.price_per_meter : num(it.fabric_rate)) : 0;
    const stitching = it.stitching_charge === '' || it.stitching_charge == null ? null : num(it.stitching_charge);
    const price = stitching == null
      ? num(it.price) // older clients: a single price for the line
      : Math.round(stitching * qty + (metres || 0) * fabricRate);
    out.push({
      garment_type: type,
      qty,
      stitching_charge: stitching,
      fabric_rate: fabric ? fabricRate : null,
      fabric_id: fabric?.id ?? null,
      fabric_image: fabric?.image ?? null,
      fabric_code: fabric ? (fabric.code || '') : str(it.fabric_code).slice(0, 60),
      fabric_desc: fabric ? [fabric.name, fabric.material].filter(Boolean).join(' · ') : str(it.fabric_desc).slice(0, 200),
      fabric_color: fabric ? (fabric.color || '') : str(it.fabric_color).slice(0, 60),
      fabric_meters: metres,
      fit: str(it.fit).slice(0, 60),
      style_notes: str(it.style_notes).slice(0, 1000),
      measurements: JSON.stringify(measurements),
      price, // total for this line (all pieces)
    });
  }
  return out;
}

// Delivery details are the heart of the app: every order must say, at booking time,
// exactly where it goes. "Address later" is allowed but is flagged and blocks dispatch.
function cleanDelivery(p, label) {
  const mode = str(p.delivery_mode);
  if (mode !== 'pickup' && mode !== 'delivery') {
    throw bad(`${label}: choose "Collect from store" or "Home delivery".`);
  }
  const d = {
    delivery_mode: mode, address_later: 0, recipient_name: '', recipient_phone: '',
    address_line: '', area: '', city: '', pincode: '', landmark: '', address_confirmed: 0,
  };
  if (mode === 'pickup') return d;

  d.recipient_name = str(p.recipient_name).slice(0, 100);
  d.recipient_phone = normPhone(p.recipient_phone);
  d.address_line = str(p.address_line).slice(0, 300);
  d.area = str(p.area).slice(0, 100);
  d.city = str(p.city).slice(0, 100);
  d.pincode = str(p.pincode).replace(/\D/g, '');
  d.landmark = str(p.landmark).slice(0, 200);

  const hasAddress = d.address_line || d.city || d.pincode;
  if (p.address_later && !hasAddress) {
    d.address_later = 1;
    return d;
  }
  if (!d.address_line) throw bad(`${label}: enter the delivery address (door no., street).`);
  if (!d.city) throw bad(`${label}: enter the city / town.`);
  if (!/^\d{6}$/.test(d.pincode)) throw bad(`${label}: enter a 6-digit pincode.`);
  if (d.recipient_phone && d.recipient_phone.length !== 10) throw bad(`${label}: receiver phone must be 10 digits.`);
  d.address_confirmed = p.address_confirmed ? 1 : 0;
  return d;
}

async function upsertCustomer(q, name, phone) {
  const existing = await q.get('SELECT id FROM customers WHERE phone = ?', phone);
  if (existing) {
    await q.run('UPDATE customers SET name = ? WHERE id = ?', name, existing.id);
    return existing.id;
  }
  return (await q.run('INSERT INTO customers (name, phone, created_at) VALUES (?, ?, ?)', name, phone, now())).lastInsertRowid;
}

async function nextOrderNo(q) {
  const d = new Date();
  const prefix = `MZ${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const last = await q.get('SELECT order_no FROM orders WHERE order_no LIKE ? ORDER BY order_no DESC LIMIT 1', `${prefix}-%`);
  const seq = last ? Number(last.order_no.split('-')[1]) + 1 : 1;
  return `${prefix}-${String(seq).padStart(3, '0')}`;
}

const INSERT_ITEM = `INSERT INTO order_items
  (order_id, garment_type, qty, stitching_charge, fabric_rate, fabric_id, fabric_image, fabric_code, fabric_desc, fabric_color, fabric_meters, fit, style_notes, measurements, price)
  VALUES (:order_id, :garment_type, :qty, :stitching_charge, :fabric_rate, :fabric_id, :fabric_image, :fabric_code, :fabric_desc, :fabric_color, :fabric_meters, :fit, :style_notes, :measurements, :price)`;

async function addHistory(q, orderId, status, note) {
  await q.run('INSERT INTO status_history (order_id, status, note, created_at) VALUES (?, ?, ?, ?)',
    orderId, status, str(note).slice(0, 500) || null, now());
}

// ---------- read models ----------

function addressComplete(o) {
  return o.delivery_mode === 'delivery' && !!(o.address_line && o.city && /^\d{6}$/.test(o.pincode || ''));
}

// Problems the owner must fix before this order can leave the shop.
function warningsFor(o) {
  const w = [];
  if (CLOSED.includes(o.status)) return w;
  if (o.delivery_mode === 'delivery' && !addressComplete(o)) w.push({ code: 'address_missing', text: 'Delivery address not collected yet' });
  else if (o.delivery_mode === 'delivery' && !o.address_confirmed && o.status !== 'dispatched') w.push({ code: 'address_unconfirmed', text: 'Address not confirmed with customer' });
  const today = new Date().toISOString().slice(0, 10);
  if (o.due_date && o.due_date < today && !['ready', 'dispatched'].includes(o.status)) w.push({ code: 'overdue', text: `Overdue (due ${o.due_date})` });
  return w;
}

async function itemsFor(orderIds) {
  if (!orderIds.length) return new Map();
  const rows = await db.all(`SELECT * FROM order_items WHERE order_id IN (${orderIds.map(() => '?').join(',')}) ORDER BY id`, ...orderIds);
  const map = new Map();
  for (const r of rows) {
    r.measurements = JSON.parse(r.measurements || '{}');
    r.garment_label = GARMENTS[r.garment_type]?.label ?? r.garment_type;
    if (!map.has(r.order_id)) map.set(r.order_id, []);
    map.get(r.order_id).push(r);
  }
  return map;
}

const ORDER_SELECT = `SELECT o.*, c.name AS customer_name, c.phone AS customer_phone, v.label AS visit_label
  FROM orders o JOIN customers c ON c.id = o.customer_id LEFT JOIN visits v ON v.id = o.visit_id`;

async function decorate(rows) {
  const items = await itemsFor(rows.map((r) => r.id));
  return rows.map((o) => ({
    ...o,
    address_confirmed: !!o.address_confirmed,
    address_later: !!o.address_later,
    status_label: statusLabel(o.status, o.delivery_mode),
    items: items.get(o.id) || [],
    balance: Math.max(0, (o.total_amount || 0) - (o.advance_paid || 0)),
    warnings: warningsFor(o),
  }));
}

async function getOrder(id) {
  const row = await db.get(`${ORDER_SELECT} WHERE o.id = ?`, id);
  if (!row) throw new HttpError(404, 'Order not found');
  const [order] = await decorate([row]);
  order.history = (await db.all('SELECT status, note, created_at FROM status_history WHERE order_id = ? ORDER BY id', id))
    .map((h) => ({ ...h, status_label: statusLabel(h.status, order.delivery_mode) }));
  order.visit_orders = order.visit_id
    ? await decorate(await db.all(`${ORDER_SELECT} WHERE o.visit_id = ? ORDER BY o.id`, order.visit_id))
    : [];
  return order;
}

// ---------- API handlers ----------

const routes = [];
const route = (method, pattern, handler, { open = false, bodyLimit } = {}) => routes.push({ method, pattern, handler, open, bodyLimit });

// Stitching charges per garment: the owner's saved prices on top of the defaults.
async function stitchingPrices() {
  let saved = {};
  try { saved = JSON.parse((await getSetting('stitching_prices')) || '{}'); } catch { /* ignore a damaged setting */ }
  return Object.fromEntries(Object.keys(GARMENTS).map((k) => [k, saved[k] ?? STITCHING_DEFAULTS[k] ?? 0]));
}

route('GET', /^\/api\/meta$/, async () => ({
  shop: SHOP, garments: GARMENTS, fits: FITS, statuses: STATUSES, materials: FABRIC_MATERIALS, fabricMetres: FABRIC_METRES,
  stitching: await stitchingPrices(), stitchingDefaults: STITCHING_DEFAULTS,
}), { open: true });

route('PUT', /^\/api\/settings\/stitching$/, async ({ body }) => {
  const prices = {};
  for (const k of Object.keys(GARMENTS)) {
    const v = body[k];
    if (v === '' || v == null) continue; // blank = use the default
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 1_000_000) throw bad(`${GARMENTS[k].label}: enter a valid amount.`);
    prices[k] = Math.round(n);
  }
  await setSetting('stitching_prices', JSON.stringify(prices));
  return { stitching: await stitchingPrices() };
});

// ----- fabric library -----

route('GET', /^\/api\/fabrics$/, async ({ url }) => {
  const showArchived = url.searchParams.get('archived') === '1';
  const fabrics = await db.all(`SELECT f.*, (SELECT COUNT(*) FROM order_items i WHERE i.fabric_id = f.id) AS used
    FROM fabrics f WHERE archived = ? ORDER BY is_sample, CASE WHEN is_sample THEN id ELSE -id END`, showArchived ? 1 : 0);
  return { fabrics: fabrics.map((f) => ({ ...f, is_sample: !!f.is_sample, archived: !!f.archived })) };
});

route('POST', /^\/api\/fabrics$/, async ({ body }) => {
  const f = cleanFabric(body);
  const image = await saveImage(body.image_data);
  const { lastInsertRowid: id } = await db.run(`INSERT INTO fabrics (code, name, material, color, price_per_meter, image, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`, f.code, f.name, f.material, f.color, f.price_per_meter, image, now());
  return db.get('SELECT * FROM fabrics WHERE id = ?', id);
}, { bodyLimit: 8_000_000 });

route('PUT', /^\/api\/fabrics\/(\d+)$/, async ({ m, body }) => {
  const id = Number(m[1]);
  const existing = await db.get('SELECT * FROM fabrics WHERE id = ?', id);
  if (!existing) throw new HttpError(404, 'Fabric not found');
  const f = cleanFabric(body);
  const image = body.image_data ? await saveImage(body.image_data) : existing.image;
  await db.run(`UPDATE fabrics SET code = ?, name = ?, material = ?, color = ?, price_per_meter = ?, image = ?,
    is_sample = CASE WHEN ? THEN 0 ELSE is_sample END, archived = ? WHERE id = ?`,
  f.code, f.name, f.material, f.color, f.price_per_meter, image, body.image_data ? 1 : 0, body.archived ? 1 : 0, id);
  return db.get('SELECT * FROM fabrics WHERE id = ?', id);
}, { bodyLimit: 8_000_000 });

// ----- customers & orders -----

// Look up a returning customer and their latest measurements for each garment type.
route('GET', /^\/api\/customers\/lookup$/, async ({ url }) => {
  const phone = normPhone(url.searchParams.get('phone'));
  if (phone.length !== 10) return { customer: null };
  const customer = await db.get('SELECT * FROM customers WHERE phone = ?', phone);
  if (!customer) return { customer: null };
  const rows = await db.all(`SELECT i.garment_type, i.measurements, i.fit, o.created_at FROM order_items i
    JOIN orders o ON o.id = i.order_id WHERE o.customer_id = ? ORDER BY o.id DESC, i.id DESC`, customer.id);
  const lastMeasurements = {};
  for (const r of rows) {
    if (!lastMeasurements[r.garment_type]) {
      lastMeasurements[r.garment_type] = { measurements: JSON.parse(r.measurements), fit: r.fit, date: r.created_at };
    }
  }
  const orderCount = (await db.get('SELECT COUNT(*) AS n FROM orders WHERE customer_id = ?', customer.id)).n;
  const last = await db.get('SELECT age, created_at FROM orders WHERE customer_id = ? AND age IS NOT NULL ORDER BY id DESC LIMIT 1', customer.id);
  // Age was recorded at an earlier booking: add the years that have passed since.
  const age = last ? last.age + Math.floor((Date.now() - Date.parse(last.created_at)) / (365.25 * 864e5)) : null;
  return { customer, lastMeasurements, orderCount, age };
});

// Book a visit: one or more people, each with their own garments and their own delivery.
route('POST', /^\/api\/visits$/, async ({ body }) => {
  const people = Array.isArray(body.people) ? body.people : [];
  if (!people.length) throw bad('Add at least one person.');
  const cleaned = [];
  for (const [i, p] of people.entries()) {
    const label = `Person ${i + 1}${str(p.name) ? ` (${str(p.name)})` : ''}`;
    const name = str(p.name).slice(0, 100);
    const phone = normPhone(p.phone);
    if (!name) throw bad(`Person ${i + 1}: enter the name.`);
    if (phone.length !== 10) throw bad(`${label}: enter a 10-digit phone number.`);
    const dueDate = str(p.due_date);
    if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) throw bad(`${label}: invalid due date.`);
    cleaned.push({
      name, phone, due_date: dueDate || null,
      age: cleanAge(p.age, label, true),
      delivery: cleanDelivery(p, label),
      items: await cleanItems(p.items),
      total_amount: num(p.total_amount), advance_paid: num(p.advance_paid),
      notes: str(p.notes).slice(0, 1000),
    });
  }

  return tx(async (q) => {
    const t = now();
    const { lastInsertRowid: visitId } = await q.run('INSERT INTO visits (label, created_at) VALUES (?, ?)', str(body.label).slice(0, 100) || null, t);
    const created = [];
    for (const p of cleaned) {
      const customerId = await upsertCustomer(q, p.name, p.phone);
      const orderNo = await nextOrderNo(q);
      const total = p.total_amount || p.items.reduce((s, it) => s + it.price, 0);
      const d = p.delivery;
      const { lastInsertRowid: orderId } = await q.run(`INSERT INTO orders
        (order_no, visit_id, customer_id, age, delivery_mode, address_later, recipient_name, recipient_phone, address_line, area, city, pincode, landmark,
         address_confirmed, address_confirmed_at, due_date, status, total_amount, advance_paid, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'booked', ?, ?, ?, ?, ?)`,
      orderNo, visitId, customerId, p.age, d.delivery_mode, d.address_later, d.recipient_name, d.recipient_phone, d.address_line, d.area, d.city,
      d.pincode, d.landmark, d.address_confirmed, d.address_confirmed ? t : null, p.due_date, total, p.advance_paid, p.notes, t, t);
      for (const it of p.items) await q.run(INSERT_ITEM, { order_id: orderId, ...it });
      await addHistory(q, orderId, 'booked', d.delivery_mode === 'pickup' ? 'Customer will collect from store' : (d.address_later ? 'Home delivery – address to be collected' : `Home delivery to ${d.city} ${d.pincode}`));
      created.push({ id: orderId, order_no: orderNo, name: p.name });
    }
    return { visit_id: visitId, orders: created };
  });
});

route('GET', /^\/api\/visits\/(\d+)$/, async ({ m }) => {
  const visit = await db.get('SELECT * FROM visits WHERE id = ?', Number(m[1]));
  if (!visit) throw new HttpError(404, 'Visit not found');
  return { visit, orders: await decorate(await db.all(`${ORDER_SELECT} WHERE o.visit_id = ? ORDER BY o.id`, visit.id)) };
});

route('GET', /^\/api\/orders$/, async ({ url }) => {
  const where = [];
  const params = [];
  const status = url.searchParams.get('status');
  if (status === 'open' || status === 'attention') where.push(`o.status NOT IN ('completed','cancelled')`);
  else if (status && STATUS_KEYS.includes(status)) { where.push('o.status = ?'); params.push(status); }
  const q = str(url.searchParams.get('q'));
  if (q) {
    where.push('(c.name LIKE ? OR c.phone LIKE ? OR o.order_no LIKE ? OR o.city LIKE ? OR v.label LIKE ?)');
    const like = `%${q}%`;
    params.push(like, `%${q.replace(/\D/g, '') || q}%`, like, like, like);
  }
  const rows = await db.all(`${ORDER_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY o.id DESC LIMIT 500`, ...params);
  let orders = await decorate(rows);
  if (status === 'attention') orders = orders.filter((o) => o.warnings.length);
  return { orders };
});

route('GET', /^\/api\/orders\/(\d+)$/, ({ m }) => getOrder(Number(m[1])));

// Edit an order's delivery, dates, money, notes and garments.
route('PUT', /^\/api\/orders\/(\d+)$/, async ({ m, body }) => {
  const id = Number(m[1]);
  const current = await getOrder(id);
  if (CLOSED.includes(current.status)) throw bad('This order is closed and can no longer be edited.');
  const name = str(body.name).slice(0, 100) || current.customer_name;
  const phone = body.phone != null ? normPhone(body.phone) : current.customer_phone;
  if (phone.length !== 10) throw bad('Enter a 10-digit phone number.');
  const d = cleanDelivery(body, 'Delivery');
  if (current.status === 'dispatched' && (d.delivery_mode !== current.delivery_mode || d.pincode !== current.pincode || d.address_line !== current.address_line)) {
    throw bad('The parcel is already dispatched – the delivery address can no longer be changed here.');
  }
  // Changing the address means it must be confirmed with the customer again (unless they confirmed it now).
  const addressChanged = ['delivery_mode', 'address_line', 'area', 'city', 'pincode', 'recipient_phone'].some((k) => str(d[k]) !== str(current[k]));
  const confirmed = addressComplete(d) && (body.address_confirmed ? 1 : (addressChanged ? 0 : (current.address_confirmed ? 1 : 0)));
  const items = await cleanItems(body.items);
  const dueDate = str(body.due_date);
  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) throw bad('Invalid due date.');
  const age = body.age === undefined ? current.age : cleanAge(body.age, 'Customer', false);

  await tx(async (q) => {
    const t = now();
    const customerId = await upsertCustomer(q, name, phone);
    await q.run(`UPDATE orders SET customer_id = ?, age = ?, delivery_mode = ?, address_later = ?, recipient_name = ?, recipient_phone = ?, address_line = ?,
      area = ?, city = ?, pincode = ?, landmark = ?, address_confirmed = ?, address_confirmed_at = ?, due_date = ?, total_amount = ?,
      advance_paid = ?, notes = ?, updated_at = ? WHERE id = ?`,
    customerId, age, d.delivery_mode, d.address_later, d.recipient_name, d.recipient_phone, d.address_line, d.area, d.city, d.pincode, d.landmark,
    confirmed ? 1 : 0, confirmed ? (current.address_confirmed && !addressChanged ? current.address_confirmed_at : t) : null,
    dueDate || null, num(body.total_amount) || items.reduce((s, it) => s + it.price, 0), num(body.advance_paid),
    str(body.notes).slice(0, 1000), t, id);
    await q.run('DELETE FROM order_items WHERE order_id = ?', id);
    for (const it of items) await q.run(INSERT_ITEM, { order_id: id, ...it });
    if (addressChanged) {
      await addHistory(q, id, current.status, d.delivery_mode === 'pickup' ? 'Changed to store pickup' : (d.address_later ? 'Changed to home delivery – address pending' : `Delivery address updated: ${d.city} ${d.pincode}`));
    }
  });
  return getOrder(id);
});

route('POST', /^\/api\/orders\/(\d+)\/confirm-address$/, async ({ m, body }) => {
  const id = Number(m[1]);
  const o = await getOrder(id);
  if (!addressComplete(o)) throw bad('Enter the full delivery address first.');
  await tx(async (q) => {
    await q.run('UPDATE orders SET address_confirmed = 1, address_confirmed_at = ?, address_later = 0, updated_at = ? WHERE id = ?', now(), now(), id);
    await addHistory(q, id, o.status, `Address confirmed with customer${str(body.how) ? ` (${str(body.how)})` : ''}`);
  });
  return getOrder(id);
});

route('POST', /^\/api\/orders\/(\d+)\/status$/, async ({ m, body }) => {
  const id = Number(m[1]);
  const o = await getOrder(id);
  const status = str(body.status);
  if (!STATUS_KEYS.includes(status)) throw bad('Unknown status.');
  if (status === o.status) throw bad('The order already has this status.');
  const extra = {};

  if (status === 'dispatched') {
    if (o.delivery_mode !== 'delivery') throw bad('This customer collects from the store – it cannot be dispatched. Mark it "Collected" instead.');
    if (!addressComplete(o)) throw bad('Cannot dispatch: the delivery address has not been collected.');
    if (!o.address_confirmed) throw bad('Cannot dispatch: confirm the address with the customer first.');
    // Physical check: the packer types the pincode written on the parcel label.
    if (str(body.pincode_check) !== o.pincode) throw bad(`Pincode does not match this order (${o.customer_name}). Check that you are holding the right parcel.`);
    extra.courier = str(body.courier).slice(0, 100) || null;
    extra.tracking_no = str(body.tracking_no).slice(0, 100) || null;
  }
  if (status === 'completed') {
    if (o.delivery_mode === 'pickup') {
      // Handover check: last 4 digits of the customer's phone.
      if (str(body.phone_check) !== o.customer_phone.slice(-4)) throw bad(`Phone digits do not match ${o.customer_name}'s number. Make sure you are handing over the right order.`);
    } else if (o.status !== 'dispatched') {
      throw bad('Dispatch the parcel before marking it delivered.');
    }
  }

  await tx(async (q) => {
    const sets = ['status = ?', 'updated_at = ?'];
    const vals = [status, now()];
    for (const [k, v] of Object.entries(extra)) { sets.push(`${k} = ?`); vals.push(v); }
    await q.run(`UPDATE orders SET ${sets.join(', ')} WHERE id = ?`, ...vals, id);
    let note = str(body.note);
    if (status === 'dispatched') note = [note, extra.courier && `Courier: ${extra.courier}`, extra.tracking_no && `Tracking: ${extra.tracking_no}`, `To ${o.city} ${o.pincode}`].filter(Boolean).join(' · ');
    await addHistory(q, id, status, note);
  });
  return getOrder(id);
});

route('GET', /^\/api\/dashboard$/, async () => {
  const open = await decorate(await db.all(`${ORDER_SELECT} WHERE o.status NOT IN ('completed','cancelled') ORDER BY o.due_date IS NULL, o.due_date, o.id`));
  const counts = Object.fromEntries(STATUS_KEYS.map((k) => [k, 0]));
  for (const r of await db.all('SELECT status, COUNT(*) AS n FROM orders GROUP BY status')) counts[r.status] = r.n;
  const soon = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  return {
    counts,
    attention: open.filter((o) => o.warnings.length),
    readyPickup: open.filter((o) => o.status === 'ready' && o.delivery_mode === 'pickup'),
    readyDispatch: open.filter((o) => o.status === 'ready' && o.delivery_mode === 'delivery'),
    dueSoon: open.filter((o) => o.due_date && o.due_date <= soon && !['ready', 'dispatched'].includes(o.status)),
  };
});

// Public: a customer checks their own order with order number + phone number.
route('GET', /^\/api\/track$/, async ({ url, req }) => {
  throttle(`track:${clientIp(req)}`, 30, 10 * 60e3);
  const orderNo = str(url.searchParams.get('order')).toUpperCase();
  const phone = normPhone(url.searchParams.get('phone'));
  const row = await db.get(`${ORDER_SELECT} WHERE o.order_no = ? AND c.phone = ?`, orderNo, phone);
  if (!row) throw new HttpError(404, 'No order found with this order number and phone number.');
  const o = await getOrder(row.id);
  return {
    order_no: o.order_no,
    name: o.customer_name.split(' ')[0],
    status: o.status,
    status_label: o.status_label,
    delivery_mode: o.delivery_mode,
    destination: o.delivery_mode === 'pickup'
      ? `Collect from store – ${SHOP.pickupAddress}`
      : (addressComplete(o) ? `Home delivery to ${[o.area, o.city].filter(Boolean).join(', ')} – ${o.pincode}` : 'Home delivery – the shop will contact you for your address'),
    address_confirmed: o.address_confirmed,
    due_date: o.due_date,
    courier: o.courier,
    tracking_no: o.tracking_no,
    balance: o.balance,
    items: o.items.map((i) => ({ garment: i.garment_label, qty: i.qty, fit: i.fit, fabric: i.fabric_desc, fabric_image: i.fabric_image })),
    history: o.history.filter((h, i, all) => i === 0 || h.status !== all[i - 1].status)
      .map((h) => ({ status: h.status, status_label: h.status_label, at: h.created_at })),
  };
}, { open: true });

// ---------- website files (local only; on Vercel the public/ folder is served directly) ----------

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
};
const UPLOAD_ROOT = path.join(dataDir, 'uploads');
const IMAGE_EXT = ['.jpg', '.png', '.webp'];

async function serveStatic(req, res, pathname) {
  let base = PUBLIC_DIR;
  let rel = pathname === '/' ? 'index.html' : pathname === '/track' ? 'track.html' : decodeURIComponent(pathname.slice(1));
  // Uploaded fabric photos live in the data folder, not in public/. Only image files are served from there.
  if (pathname.startsWith('/uploads/')) {
    if (!usingLocalDisk) { res.writeHead(404); return res.end(); }
    base = UPLOAD_ROOT;
    rel = decodeURIComponent(pathname.slice('/uploads/'.length));
    if (!IMAGE_EXT.includes(path.extname(rel).toLowerCase())) { res.writeHead(404); return res.end(); }
  }
  const file = path.normalize(path.join(base, rel));
  if (!file.startsWith(base + path.sep)) { res.writeHead(403); return res.end(); }
  try {
    const data = await readFile(file);
    const ext = path.extname(file).toLowerCase();
    const cache = base === UPLOAD_ROOT || ext === '.webp' || pathname.startsWith('/img/') ? 'public, max-age=604800' : 'no-cache';
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
}

// ---------- the request handler ----------

export async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (!url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
      return await serveStatic(req, res, url.pathname);
    }
    await setup;
    for (const r of routes) {
      const m = r.method === req.method && url.pathname.match(r.pattern);
      if (!m) continue;
      const body = ['POST', 'PUT'].includes(req.method) ? await readJson(req, r.bodyLimit) : {};
      const result = await r.handler({ req, res, url, m, body });
      return send(res, 200, result);
    }
    throw new HttpError(404, 'Not found');
  } catch (err) {
    const shown = err instanceof HttpError || err.expose; // our own messages, incl. set-up problems
    if (!(err instanceof HttpError)) console.error(err);
    send(res, err.status || 500, { error: shown ? err.message : 'Something went wrong on the server.' });
  }
}

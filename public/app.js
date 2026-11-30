// Owner app for Meeranz Design: bookings, fabrics, measurements, delivery destinations and order status.
const app = document.getElementById('app');
const shell = document.getElementById('shell');
const authEl = document.getElementById('auth');
let META = null;

// ---------- utilities ----------

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const fmtDay = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const fmtTime = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const fmtPhone = (p) => (p && p.length === 10 ? `${p.slice(0, 5)} ${p.slice(5)}` : p || '');
const bg = (url) => (url ? `style="background-image:url('${esc(url)}')"` : '');
const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

const ICON = {
  fabric: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6a2 2 0 0 1 2-2h12v13H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 0 2 2h12v-4"/><path d="M9 4v13M14 4v13"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>',
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l1 14H5z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
  store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18M9 20v-6h6v6"/></svg>',
  truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6h12v10H2zM14 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-1.6-.1a14 14 0 0 1-1.5-.6 11.6 11.6 0 0 1-4.4-3.9c-.5-.7-1.1-1.8-1.1-3s.6-1.8.9-2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.4.3.2.5.1.6 0l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.2z"/></svg>',
};

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith('/api/auth')) { renderLogin(); throw new Error('Please log in.'); }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.append(el);
  setTimeout(() => el.remove(), 2800);
}

function modal(html, { wide = false } = {}) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal ${wide ? 'wide' : ''}">${html}</div>`;
  back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('[data-close]')) back.remove(); });
  document.body.append(back);
  return back;
}
const modalHead = (title) => `<div class="modal-head"><h2>${title}</h2><button class="close" data-close aria-label="Close">✕</button></div>`;

// Shrink a photo in the browser before upload: phones take 4–12 MB pictures; 1000px is plenty for a swatch.
function resizeImage(file, max = 1000) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('Could not read that photo.'));
    img.src = URL.createObjectURL(file);
  });
}

const chip = (o) => `<span class="chip ${esc(o.status)}">${esc(o.status_label)}</span>`;
const flags = (o) => o.warnings.map((w) => `<span class="flag ${w.code === 'address_unconfirmed' ? 'warn' : ''}">${esc(w.text)}</span>`).join('');
const itemsSummary = (o) => o.items.map((i) => `${i.garment_label}${i.qty > 1 ? ` ×${i.qty}` : ''}`).join(', ');
const swatches = (o) => {
  const imgs = o.items.map((i) => i.fabric_image).filter(Boolean).slice(0, 3);
  return `<div class="swatch-stack">${imgs.length ? imgs.map((u) => `<span ${bg(u)}></span>`).join('') : `<span class="none">${esc(initials(o.customer_name))}</span>`}</div>`;
};
const ageText = (o) => (o.age != null ? `${o.age} yrs` : '');

function addressComplete(o) {
  return o.delivery_mode === 'delivery' && o.address_line && o.city && /^\d{6}$/.test(o.pincode || '');
}
function fullAddress(o) {
  return [o.address_line, o.area, o.landmark && `Near ${o.landmark}`, o.city && `${o.city} – ${o.pincode}`].filter(Boolean).join(', ');
}
function shortDest(o) {
  if (o.delivery_mode === 'pickup') return '<span class="small"><strong>Store pickup</strong></span>';
  if (!addressComplete(o)) return '<span class="flag">Address missing</span>';
  return `<span class="small"><strong>${esc(o.city)}</strong> <span class="muted">${esc(o.pincode)}</span></span>`;
}

function destBox(o) {
  if (o.delivery_mode === 'pickup') {
    return `<div class="dest pickup"><div class="kind">Collect from store</div><div class="addr">${esc(o.customer_name)} will collect at ${esc(META.shop.pickupShort)}</div>
      <div class="small muted">Hand over only after checking the last 4 digits of ${esc(fmtPhone(o.customer_phone))}.</div></div>`;
  }
  if (!addressComplete(o)) {
    return `<div class="dest missing"><div class="kind">Home delivery · address NOT collected</div>
      <div class="addr">Call or WhatsApp ${esc(o.customer_name)} on ${esc(fmtPhone(o.customer_phone))} and get the full address with pincode.</div></div>`;
  }
  return `<div class="dest delivery"><div class="kind">Home delivery to</div>
    <div class="addr"><strong>${esc(o.recipient_name || o.customer_name)}</strong> · ${esc(fmtPhone(o.recipient_phone || o.customer_phone))}<br>${esc(fullAddress(o))}</div>
    <div style="margin-top:8px">${o.address_confirmed
      ? '<span class="chip completed">Confirmed with customer</span>'
      : '<span class="flag warn">Not yet confirmed with customer</span>'}</div></div>`;
}

// ---------- WhatsApp messages (opens WhatsApp with the text ready; the owner presses send) ----------

const trackLink = (o) => `${location.origin}/track?o=${encodeURIComponent(o.order_no)}`;
const waUrl = (phone, text) => `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;

function messageFor(o, kind) {
  const first = o.customer_name.split(' ')[0];
  const items = itemsSummary(o);
  const shop = META.shop;
  const sign = `\n\n– ${shop.name}, ${shop.phone}`;
  if (kind === 'booking') {
    const dest = o.delivery_mode === 'pickup' ? `You will collect it from our store (${shop.pickupShort}, ${shop.hours}).`
      : addressComplete(o) ? `We will deliver it to: ${fullAddress(o)}.` : 'Please reply with your full delivery address and pincode.';
    const fabrics = o.items.filter((i) => i.fabric_desc).map((i) => `${i.garment_label}: ${i.fabric_desc}`).join('\n');
    const amount = o.total_amount ? `Total: ${money(o.total_amount)}${o.advance_paid ? ` · Advance paid: ${money(o.advance_paid)} · Balance: ${money(o.balance)}` : ''}\n` : '';
    return `Hello ${first}, thank you for choosing ${shop.name}!\n\nOrder no: ${o.order_no}\nItems: ${items}\n${fabrics ? `${fabrics}\n` : ''}${amount}${o.due_date ? `Expected ready: ${fmtDay(o.due_date)}\n` : ''}${dest}\n\nTrack your order: ${trackLink(o)}${sign}`;
  }
  if (kind === 'address') {
    if (!addressComplete(o)) return `Hello ${first}, your order ${o.order_no} (${items}) from ${shop.name} is in progress. Please reply with your full delivery address including door no., street, area, city and pincode.${sign}`;
    return `Hello ${first}, please confirm the delivery address for your order ${o.order_no} (${items}):\n\n${o.recipient_name || o.customer_name}, ${fmtPhone(o.recipient_phone || o.customer_phone)}\n${fullAddress(o)}\n\nReply YES if this is correct, or send the correct address.${sign}`;
  }
  let line = `Your order ${o.order_no} (${items}) is now: ${o.status_label}.`;
  if (o.status === 'ready' && o.delivery_mode === 'pickup') line = `Good news! Your order ${o.order_no} (${items}) is ready. Please collect it from our store at ${shop.pickupShort}, ${shop.hours}.`;
  if (o.status === 'ready' && o.delivery_mode === 'delivery') line = `Good news! Your order ${o.order_no} (${items}) is ready and will be dispatched to ${o.city} – ${o.pincode} soon.`;
  if (o.status === 'dispatched') line = `Your order ${o.order_no} (${items}) has been dispatched to ${o.city} – ${o.pincode}.${o.courier ? ` Courier: ${o.courier}.` : ''}${o.tracking_no ? ` Tracking no: ${o.tracking_no}.` : ''}`;
  if (o.status === 'completed') line = `Your order ${o.order_no} has been ${o.delivery_mode === 'pickup' ? 'collected' : 'delivered'}. Thank you for choosing ${shop.name}!`;
  const bal = o.balance > 0 && !['completed', 'cancelled'].includes(o.status) ? `\nBalance to pay: ${money(o.balance)}` : '';
  return `Hello ${first}, ${line}${bal}\n\nTrack: ${trackLink(o)}${sign}`;
}

const waButton = (o, kind, label) => `<a class="btn wa small" target="_blank" rel="noopener" href="${esc(waUrl(o.customer_phone, messageFor(o, kind)))}">${ICON.wa}${esc(label)}</a>`;

// ---------- auth ----------

async function renderLogin() {
  shell.classList.add('hidden');
  const { setup } = await fetch('/api/auth/status').then((r) => r.json());
  authEl.innerHTML = `<div class="auth">
    <div class="auth-art">
      <img class="logo" src="/img/logo.svg" alt="Meeranz Design">
      <div class="feature"><div class="fig"><span class="ring"></span><img src="/img/meeran.webp" alt="Meeranz Design bandhgala with tiger embroidery"></div></div>
      <div class="quote">Bespoke suits, sherwanis &amp; Indo-Western — every order tracked to the right door.</div>
    </div>
    <div class="auth-form"><div class="inner">
      <div class="eyebrow">Order desk</div>
      <h1>${setup ? 'Welcome back' : 'Set up your order desk'}</h1>
      <p class="muted">${setup ? 'Log in to manage bookings, fabrics and deliveries.' : 'Create the owner password. You will use it to log in on the shop computer and your phone.'}</p>
      <div id="err"></div>
      <form id="lf">
        <div class="field"><label>${setup ? 'Password' : 'New password (at least 6 characters)'}</label><input type="password" id="pw" autocomplete="${setup ? 'current-password' : 'new-password'}" required></div>
        ${setup ? '' : '<div class="field"><label>Type it again</label><input type="password" id="pw2" autocomplete="new-password" required></div>'}
        <button class="btn primary" style="width:100%;padding:13px">${setup ? 'Log in' : 'Create password & start'}</button>
      </form>
    </div></div>
  </div>`;
  document.getElementById('lf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pw = document.getElementById('pw').value;
    const err = document.getElementById('err');
    if (!setup && pw !== document.getElementById('pw2').value) { err.innerHTML = '<div class="alert error">The two passwords do not match.</div>'; return; }
    try {
      await api(setup ? '/api/auth/login' : '/api/auth/setup', { method: 'POST', body: { password: pw } });
      route();
    } catch (ex) { err.innerHTML = `<div class="alert error">${esc(ex.message)}</div>`; }
  });
}

document.querySelectorAll('[data-logout]').forEach((b) => b.addEventListener('click', async () => {
  await api('/api/auth/logout', { method: 'POST' });
  renderLogin();
}));

// ---------- dashboard ----------

function orderRow(o, extra = '') {
  return `<a class="order-row" href="#/order/${o.id}">
    ${swatches(o)}
    <div style="min-width:0"><strong>${esc(o.customer_name)}</strong> <span class="muted xs mono">${esc(o.order_no)}</span><br>
      <span class="small muted">${esc(itemsSummary(o))}</span>${extra ? `<div>${extra}</div>` : ''}</div>
    <div class="right">${chip(o)}${shortDest(o)}</div></a>`;
}

const STATUS_DOT = { booked: '#b9ad9b', cutting: '#2459a6', stitching: '#2459a6', trial: '#2459a6', ready: '#e59200', dispatched: '#6a3fb0' };

async function renderDashboard() {
  const d = await api('/api/dashboard');
  const open = ['booked', 'cutting', 'stitching', 'trial', 'ready', 'dispatched'];
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const inWork = open.reduce((s, k) => s + (d.counts[k] || 0), 0);
  const empty = (msg) => `<p class="empty">${esc(msg)}</p>`;
  app.innerHTML = `
    <section class="hero" ${bg('/img/atelier.jpg')}>
      <div class="hero-models"><span class="ring"></span><img src="/img/meeran.webp" alt=""></div>
      <div class="eyebrow" style="color:var(--amber)">${esc(new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }))}</div>
      <h1>${greet}, <span class="display">Meeranz</span></h1>
      <p>${inWork} order${inWork === 1 ? '' : 's'} in progress${d.attention.length ? ` · <strong style="color:#ffb4ae">${d.attention.length} need${d.attention.length === 1 ? 's' : ''} attention</strong>` : ' · everything is on track'}.</p>
      <div class="actions"><a class="btn amber" href="#/new">${ICON.plus}New booking</a><a class="btn ghost" href="#/orders">All orders</a></div>
    </section>
    <div class="stats">${open.map((k) => `<a class="stat" href="#/orders?status=${k}"><div class="n">${d.counts[k] || 0}</div>
      <div class="l"><span class="dot" style="background:${STATUS_DOT[k]}"></span>${esc(META.statuses.find((s) => s.key === k).label)}</div></a>`).join('')}</div>
    <div class="grid two">
      <section class="card"><div class="card-head"><h2>Needs attention</h2>${d.attention.length ? `<span class="chip plain" style="background:var(--danger-bg);color:var(--danger)">${d.attention.length}</span>` : ''}</div>
        <p class="small muted" style="margin-top:-6px">Missing or unconfirmed addresses and overdue orders. Fix these before anything is packed.</p>
        ${d.attention.length ? d.attention.map((o) => orderRow(o, flags(o))).join('') : empty('Nothing needs attention.')}
      </section>
      <section class="card"><div class="card-head"><h2>Ready to dispatch</h2></div>
        <p class="small muted" style="margin-top:-6px">Each parcel goes to its own address. Check the pincode on the label when dispatching.</p>
        ${d.readyDispatch.length ? d.readyDispatch.map((o) => orderRow(o)).join('') : empty('No parcels waiting.')}
      </section>
      <section class="card"><div class="card-head"><h2>Ready for store pickup</h2></div>
        ${d.readyPickup.length ? d.readyPickup.map((o) => orderRow(o, `<span class="xs muted">${esc(fmtPhone(o.customer_phone))}${o.balance ? ` · balance ${money(o.balance)}` : ''}</span>`)).join('') : empty('No orders waiting for pickup.')}
      </section>
      <section class="card"><div class="card-head"><h2>Due in the next 3 days</h2></div>
        ${d.dueSoon.length ? d.dueSoon.map((o) => orderRow(o, `<span class="xs">Due ${esc(fmtDay(o.due_date))}</span>`)).join('') : empty('Nothing due soon.')}
      </section>
    </div>`;
}

// ---------- order list ----------

async function renderOrders(params) {
  const status = params.get('status') || 'open';
  const q = params.get('q') || '';
  const { orders } = await api(`/api/orders?status=${encodeURIComponent(status === 'all' ? '' : status)}&q=${encodeURIComponent(q)}`);
  const filters = [['open', 'Open'], ['attention', 'Needs attention'], ...META.statuses.map((s) => [s.key, s.label]), ['all', 'All']];
  const link = (s) => `#/orders?status=${s}${q ? `&q=${encodeURIComponent(q)}` : ''}`;
  app.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Orders</div><h1>All orders</h1></div><a class="btn amber" href="#/new">${ICON.plus}New booking</a></div>
    <form id="sf" class="search">${ICON.search}<input id="q" type="search" placeholder="Search name, phone, order no., city or group…" value="${esc(q)}"></form>
    <div class="filters">${filters.map(([k, l]) => `<a href="${link(k)}" class="${k === status ? 'active' : ''}">${esc(l)}</a>`).join('')}</div>
    <div class="card table-card">
      ${orders.length ? orders.map((o) => orderRow(o, [
        o.age != null || o.visit_label ? `<span class="xs muted">${[ageText(o), o.visit_label && `Group: ${o.visit_label}`].filter(Boolean).map(esc).join(' · ')}</span>` : '',
        o.due_date ? `<span class="xs muted">${o.age != null || o.visit_label ? ' · ' : ''}Due ${esc(fmtDay(o.due_date))}</span>` : '',
        o.warnings.length ? `<div>${flags(o)}</div>` : '',
      ].join(''))).join('') : '<p class="empty" style="padding:16px 0">No orders found.</p>'}
    </div>`;
  document.getElementById('sf').addEventListener('submit', (e) => {
    e.preventDefault();
    location.hash = `#/orders?status=${status}&q=${encodeURIComponent(document.getElementById('q').value.trim())}`;
  });
}

// ---------- fabric library ----------

let FABRICS = [];
async function loadFabrics() {
  FABRICS = (await api('/api/fabrics')).fabrics;
  return FABRICS;
}

function fabricCard(f, { selected = false } = {}) {
  return `<button type="button" class="fabric-card ${selected ? 'selected' : ''}" data-fabric="${f.id}">
    <div class="ph" ${bg(f.image)}></div>
    ${f.is_sample ? '<span class="tag">Sample</span>' : ''}<span class="tick">✓</span>
    <div class="meta"><strong>${esc(f.name)}</strong><small>${esc([f.code, f.material, f.color].filter(Boolean).join(' · '))}</small>
      ${f.price_per_meter ? `<div class="price">${money(f.price_per_meter)}<span class="muted xs"> / metre</span></div>` : ''}</div>
  </button>`;
}

// Add or edit a fabric. Resolves with the saved fabric, or null if cancelled.
function fabricForm(existing = null) {
  return new Promise((resolve) => {
    const f = existing || {};
    let imageData = null;
    const opt = (v) => `<option ${f.material === v ? 'selected' : ''}>${esc(v)}</option>`;
    const m = modal(`${modalHead(existing ? 'Edit fabric' : 'Add a fabric')}
      <form id="ff">
        <label>Photo of the fabric *</label>
        <label class="photo-drop ${f.image ? 'has' : ''}" id="drop" ${bg(f.image)} style="margin-bottom:14px">
          <div>${ICON.camera}Tap to take a photo or choose one<br><span class="xs">Lay the fabric flat in good light</span></div>
          <input type="file" id="photo" accept="image/*" capture="environment" hidden>
        </label>
        <div class="row">
          <div class="field"><label>Name *</label><input id="fname" placeholder="e.g. Navy Italian wool" value="${esc(f.name)}" required></div>
          <div class="field"><label>Code / bolt no.</label><input id="fcode" value="${esc(f.code)}"></div>
        </div>
        <div class="row">
          <div class="field"><label>Material</label><select id="fmat"><option value="">—</option>${META.materials.map(opt).join('')}</select></div>
          <div class="field"><label>Colour</label><input id="fcolor" value="${esc(f.color)}"></div>
          <div class="field"><label>Price per metre (₹)</label><input id="fprice" type="number" min="0" value="${f.price_per_meter || ''}"></div>
        </div>
        ${existing ? `<label class="check"><input type="checkbox" id="farch" ${f.archived ? 'checked' : ''}> Out of stock – hide from the fabric picker</label>` : ''}
        <div id="ferr"></div>
        <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" id="fsave">Save fabric</button></div>
      </form>`);
    const drop = m.querySelector('#drop');
    m.querySelector('#photo').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        imageData = await resizeImage(file);
        drop.style.backgroundImage = `url('${imageData}')`;
        drop.classList.add('has');
      } catch (ex) { toast(ex.message); }
    });
    m.addEventListener('click', (e) => { if (e.target.closest('[data-close]') || e.target === m) resolve(null); });
    m.querySelector('#ff').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = m.querySelector('#fsave');
      if (!existing && !imageData) { m.querySelector('#ferr').innerHTML = '<div class="alert error">Add a photo of the fabric.</div>'; return; }
      btn.disabled = true;
      const body = {
        name: m.querySelector('#fname').value, code: m.querySelector('#fcode').value, material: m.querySelector('#fmat').value,
        color: m.querySelector('#fcolor').value, price_per_meter: m.querySelector('#fprice').value,
        archived: m.querySelector('#farch')?.checked || false, image_data: imageData || undefined,
      };
      try {
        const saved = await api(existing ? `/api/fabrics/${existing.id}` : '/api/fabrics', { method: existing ? 'PUT' : 'POST', body });
        m.remove();
        resolve(saved);
      } catch (ex) {
        m.querySelector('#ferr').innerHTML = `<div class="alert error">${esc(ex.message)}</div>`;
        btn.disabled = false;
      }
    });
  });
}

async function renderFabrics(params) {
  const archived = params.get('archived') === '1';
  const { fabrics } = await api(`/api/fabrics${archived ? '?archived=1' : ''}`);
  const samples = fabrics.filter((f) => f.is_sample).length;
  app.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Fabric library</div><h1>Fabrics</h1></div>
      <button class="btn amber" id="addf">${ICON.camera}Add fabric</button></div>
    <p class="muted" style="margin-top:-8px">Photograph each fabric once. When booking, the customer simply points at the fabric they want.</p>
    ${samples ? `<div class="alert warn">${samples} sample swatch${samples > 1 ? 'es are' : ' is'} here to get you started. Replace them with photos of your real stock (open one → add a photo), or mark them out of stock.</div>` : ''}
    <div class="filters"><a href="#/fabrics" class="${archived ? '' : 'active'}">In stock</a><a href="#/fabrics?archived=1" class="${archived ? 'active' : ''}">Out of stock</a></div>
    <div class="fabric-grid">
      ${archived ? '' : `<button type="button" class="fabric-card add" id="addf2">${ICON.plus}Add a fabric<span class="xs">Take a photo with your phone</span></button>`}
      ${fabrics.map((f) => fabricCard(f)).join('')}
    </div>
    ${fabrics.length || !archived ? '' : '<p class="empty">No fabrics are marked out of stock.</p>'}`;
  const add = async () => { if (await fabricForm()) { toast('Fabric added'); renderFabrics(params); } };
  document.getElementById('addf').onclick = add;
  document.getElementById('addf2')?.addEventListener('click', add);
  app.querySelectorAll('[data-fabric]').forEach((card) => card.addEventListener('click', async () => {
    const f = fabrics.find((x) => x.id === Number(card.dataset.fabric));
    if (await fabricForm(f)) { toast('Fabric saved'); renderFabrics(params); }
  }));
}

// ---------- stitching price list ----------

async function renderPrices() {
  const kinds = Object.entries(META.garments).filter(([k]) => k !== 'other');
  app.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Price list</div><h1>Stitching charges</h1></div></div>
    <p class="muted" style="margin-top:-8px;max-width:680px">The charge for stitching one piece. It fills in automatically when a garment is chosen in a booking,
      and the garment's cost becomes <strong>stitching + fabric metres × fabric price per metre</strong>. Fabric prices are set on the
      <a href="#/fabrics">Fabrics</a> page. Staff can still change the charge on a single order.</p>
    <form class="card" id="pf" style="max-width:720px">
      <div class="price-list">
        ${kinds.map(([k, g]) => `<label class="price-row"><span>${esc(g.label)}${META.fabricMetres[k] ? `<small class="muted">about ${esc(META.fabricMetres[k].metres)} m fabric</small>` : ''}</span>
          <span class="rupee"><input name="${k}" type="number" min="0" step="10" value="${esc(META.stitching[k] ?? '')}" placeholder="${esc(META.stitchingDefaults[k] ?? 0)}"></span></label>`).join('')}
      </div>
      <div id="perr"></div>
      <div class="actions" style="margin-top:16px"><button class="btn amber">Save prices</button>
        <button type="button" class="btn" id="preset">Reset to default prices</button></div>
    </form>`;
  const form = document.getElementById('pf');
  const save = async (body) => {
    try {
      const r = await api('/api/settings/stitching', { method: 'PUT', body });
      META.stitching = r.stitching;
      toast('Prices saved – new bookings will use them');
      renderPrices();
    } catch (ex) { document.getElementById('perr').innerHTML = `<div class="alert error">${esc(ex.message)}</div>`; }
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); save(Object.fromEntries(new FormData(form))); });
  document.getElementById('preset').onclick = () => { if (confirm('Go back to the default stitching charges?')) save({}); };
}

// Visual picker used from the booking form. Resolves with a fabric, {own:true}, or null.
async function pickFabric(currentId) {
  if (!FABRICS.length) await loadFabrics();
  return new Promise((resolve) => {
    let material = '';
    let q = '';
    const m = modal(`${modalHead('Choose the fabric')}
      <div class="row" style="grid-template-columns:2fr 1fr;margin-bottom:12px">
        <div class="search">${ICON.search}<input id="pq" type="search" placeholder="Search name, code or colour…"></div>
        <select id="pm"><option value="">All materials</option>${META.materials.map((x) => `<option>${esc(x)}</option>`).join('')}</select>
      </div>
      <div class="fabric-grid" id="pgrid"></div>`, { wide: true });
    const grid = m.querySelector('#pgrid');
    const draw = () => {
      const list = FABRICS.filter((f) => (!material || f.material === material)
        && (!q || [f.name, f.code, f.color, f.material].join(' ').toLowerCase().includes(q)));
      grid.innerHTML = `
        <button type="button" class="fabric-card add" data-new>${ICON.camera}New fabric<span class="xs">Photograph it now</span></button>
        <button type="button" class="fabric-card own" data-own>${ICON.bag}Customer's own fabric<span class="xs">They brought the material</span></button>
        ${list.map((f) => fabricCard(f, { selected: f.id === currentId })).join('')}`;
    };
    draw();
    m.querySelector('#pq').addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); draw(); });
    m.querySelector('#pm').addEventListener('change', (e) => { material = e.target.value; draw(); });
    m.addEventListener('click', async (e) => {
      if (e.target === m || e.target.closest('[data-close]')) return resolve(null);
      const card = e.target.closest('.fabric-card');
      if (!card) return;
      if (card.hasAttribute('data-own')) { m.remove(); return resolve({ own: true }); }
      if (card.hasAttribute('data-new')) {
        const saved = await fabricForm();
        if (saved) { await loadFabrics(); m.remove(); return resolve(FABRICS.find((f) => f.id === saved.id) || saved); }
        return;
      }
      m.remove();
      resolve(FABRICS.find((f) => f.id === Number(card.dataset.fabric)));
    });
  });
}

// ---------- booking form (one card per person) ----------

let uid = 0;

function fabricButtonHTML(sel) {
  if (sel?.id) {
    return `<button type="button" class="fabric-pick chosen" data-act="pick-fabric">
      <span class="sw" ${bg(sel.image)}></span>
      <span class="txt"><strong>${esc(sel.name)}</strong><small>${esc(sel.sub || '')}</small></span><span class="chg">Change</span></button>`;
  }
  if (sel?.own) {
    return `<button type="button" class="fabric-pick chosen" data-act="pick-fabric">
      <span class="sw">${ICON.bag}</span><span class="txt"><strong>Customer's own fabric</strong><small>Describe it below</small></span><span class="chg">Change</span></button>`;
  }
  return `<button type="button" class="fabric-pick" data-act="pick-fabric">
    <span class="sw">${ICON.fabric}</span><span class="txt"><strong>Choose fabric</strong><small>Tap to pick from the fabric photos</small></span><span class="chg">Choose</span></button>`;
}

function setFabric(itemEl, sel) {
  itemEl.querySelector('[data-i="fabric_id"]').value = sel?.id || '';
  // ₹ per metre of the chosen fabric (0 for the customer's own fabric or none chosen yet).
  itemEl.querySelector('[data-i="fabric_rate"]').value = sel?.id ? (sel.rate || 0) : '';
  itemEl.querySelector('[data-fabric-btn]').innerHTML = fabricButtonHTML(sel);
  itemEl.querySelector('[data-own]').classList.toggle('hidden', !sel?.own);
  if (!sel?.own) {
    itemEl.querySelector('[data-i="fabric_desc"]').value = '';
    itemEl.querySelector('[data-i="fabric_color"]').value = '';
  }
  updateCost(itemEl);
}

// ---------- prices ----------

const num0 = (v) => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 ? n : 0; };

// Cost of one garment line: stitching charge × qty + fabric metres × ₹/metre.
function lineCost(itemEl) {
  const g = (f) => itemEl.querySelector(`[data-i="${f}"]`).value;
  const qty = Math.max(1, parseInt(g('qty'), 10) || 1);
  const stitching = num0(g('stitching_charge'));
  const metres = num0(g('fabric_meters'));
  const rate = g('fabric_id') ? num0(g('fabric_rate')) : 0;
  const fabric = Math.round(metres * rate);
  return { qty, stitching, metres, rate, fabric, own: !g('fabric_id') && !!g('fabric_desc'), total: Math.round(stitching * qty) + fabric };
}

function updateCost(itemEl) {
  const out = itemEl.querySelector('[data-cost]');
  if (!out) return;
  const c = lineCost(itemEl);
  const fabricPart = itemEl.querySelector('[data-i="fabric_id"]').value
    ? (c.rate ? `Fabric ${c.metres} m × ${money(c.rate)} = ${money(c.fabric)}` : 'Fabric (no price set in the library)')
    : (c.own ? "Customer's own fabric ₹0" : 'Fabric not chosen yet');
  out.innerHTML = `<span>Stitching ${money(c.stitching)}${c.qty > 1 ? ` × ${c.qty}` : ''} + ${esc(fabricPart)}</span><strong>${money(c.total)}</strong>`;
  updatePersonTotal(itemEl.closest('[data-person]'));
}

function updatePersonTotal(person) {
  if (!person) return;
  const total = [...person.querySelectorAll('[data-item]')].reduce((s, it) => s + lineCost(it).total, 0);
  const totalEl = person.querySelector('[data-f="total_amount"]');
  totalEl.placeholder = money(total);
  const charged = num0(totalEl.value) || total;
  const advance = num0(person.querySelector('[data-f="advance_paid"]').value);
  person.querySelector('[data-person-total]').innerHTML = `
    <div><span>Garments total</span><strong>${money(total)}</strong></div>
    ${num0(totalEl.value) && num0(totalEl.value) !== total ? `<div><span>Charged (changed by hand)</span><strong>${money(charged)}</strong></div>` : ''}
    <div><span>Advance</span><strong>− ${money(advance)}</strong></div>
    <div class="bal"><span>Balance to pay</span><strong>${money(Math.max(0, charged - advance))}</strong></div>`;
}

// Fill the stitching charge from the price list when the garment type is chosen (unless typed by hand).
function applyStitchingDefault(itemEl) {
  const input = itemEl.querySelector('[data-i="stitching_charge"]');
  const type = itemEl.querySelector('[data-i="garment_type"]').value;
  if (input.dataset.auto !== '0') input.value = type ? (META.stitching[type] ?? '') : '';
}

const fabricSub = (f) => [f.code, f.material, f.color, f.price_per_meter ? `${money(f.price_per_meter)}/m` : ''].filter(Boolean).join(' · ');

function itemHTML(it = {}) {
  const g = META.garments;
  const opt = (v, l, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(l)}</option>`;
  return `<div class="item" data-item>
    <div class="item-head"><strong>Garment</strong><button type="button" class="btn link small" data-act="remove-item">Remove</button></div>
    <div class="row tight">
      <div class="field"><label>Type *</label><select data-i="garment_type"><option value="">Choose…</option>${Object.entries(g).map(([k, x]) => opt(k, x.label, it.garment_type === k)).join('')}</select></div>
      <div class="field"><label>Fit</label><select data-i="fit"><option value="">—</option>${META.fits.map((f) => opt(f, f, it.fit === f)).join('')}</select></div>
      <div class="field"><label>Qty</label><input data-i="qty" type="number" min="1" value="${esc(it.qty || 1)}"></div>
      <div class="field"><label>Stitching (₹ per piece)</label><input data-i="stitching_charge" type="number" min="0" step="1" placeholder="from price list"
        value="${esc(it.stitching_charge ?? '')}" data-auto="${it.stitching_charge != null ? '0' : '1'}"></div>
    </div>
    <label>Fabric</label>
    <div class="fabric-row">
      <div data-fabric-btn></div>
      <div><label>Metres</label><input data-i="fabric_meters" type="number" min="0" step="0.05" placeholder="auto" value="${esc(it.fabric_meters ?? '')}" data-auto="${it.fabric_meters ? '0' : '1'}">
        <div class="metres-hint" data-metres-hint></div></div>
    </div>
    <input type="hidden" data-i="fabric_id" value=""><input type="hidden" data-i="fabric_rate" value="">
    <div class="own-fabric hidden" data-own>
      <input data-i="fabric_desc" placeholder="Describe the customer's fabric (material, pattern)" value="${esc(it.fabric_id ? '' : it.fabric_desc)}">
      <input data-i="fabric_color" placeholder="Colour" value="${esc(it.fabric_id ? '' : it.fabric_color)}">
    </div>
    <div class="measure-grid" data-measures></div>
    <div class="field" style="margin:12px 0 0"><label>Style details (collar, cuffs, pockets, buttons, lining, embroidery…)</label><textarea data-i="style_notes" rows="2">${esc(it.style_notes)}</textarea></div>
    <div class="line-cost" data-cost></div>
  </div>`;
}

function renderMeasures(itemEl, values) {
  const type = itemEl.querySelector('[data-i="garment_type"]').value;
  const box = itemEl.querySelector('[data-measures]');
  // When the garment type changes, body measurements (chest, waist…) carry over, but lengths and widths don't:
  // a 32" coat length is not a 32" pant length.
  const NOT_CARRIED = ['length', 'front_length', 'back_length', 'bottom', 'bottom_width', 'slit', 'knee_length'];
  const current = values || Object.fromEntries([...box.querySelectorAll('[data-m]')]
    .filter((i) => box.dataset.type === type || !NOT_CARRIED.includes(i.dataset.m)).map((i) => [i.dataset.m, i.value]));
  box.dataset.type = type;
  const garment = META.garments[type];
  const fields = garment?.fields || [];
  const body = fields.filter((f) => f[3] !== 'text');
  const style = fields.filter((f) => f[3] === 'text');
  const field = ([k, label, hint, kind]) => `<div class="m ${kind === 'text' ? 'wide' : ''}">
    <label title="${esc(hint)}">${esc(label)}</label>
    <input data-m="${k}" title="${esc(hint)}" ${kind === 'text' ? `placeholder="${esc(hint)}"` : 'inputmode="decimal" placeholder="in"'} value="${esc(current[k] || '')}">
    <small class="hint">${esc(hint)}</small></div>`;
  box.classList.toggle('show-hints', localStorage.getItem('mz_hints') === '1');
  box.innerHTML = fields.length
    ? `<div class="m-head"><span>${esc(garment.note || 'Body measurements in inches')}</span>
         <button type="button" class="btn link small" data-act="toggle-hints">How to measure</button></div>
       ${body.map(field).join('')}
       ${style.length ? `<div class="m-sub">Style choices</div>${style.map(field).join('')}` : ''}`
    : `<p class="small muted" style="grid-column:1/-1;margin:0">${type ? 'Write the measurements in the style details below.' : 'Choose the garment type to enter measurements (inches).'}</p>`;
  itemEl.querySelector('.item-head strong').textContent = garment?.label || 'Garment';
  applyStitchingDefault(itemEl);
  suggestMetres(itemEl);
}

// Suggests how much fabric to cut: a standard amount per garment, scaled by the person's size,
// the length asked for, age (children, when no measurements yet) and quantity. Typed values are never overwritten.
function suggestMetres(itemEl) {
  const type = itemEl.querySelector('[data-i="garment_type"]').value;
  const rule = META.fabricMetres[type];
  const input = itemEl.querySelector('[data-i="fabric_meters"]');
  const hint = itemEl.querySelector('[data-metres-hint]');
  if (!rule) { hint.innerHTML = ''; if (input.dataset.auto === '1') input.value = ''; updateCost(itemEl); return; }
  const m = (k) => parseFloat(itemEl.querySelector(`[data-m="${k}"]`)?.value) || 0;
  const age = parseInt(itemEl.closest('[data-person]')?.querySelector('[data-f="age"]')?.value, 10);
  const qty = Math.max(1, parseInt(itemEl.querySelector('[data-i="qty"]').value, 10) || 1);
  const why = [];
  let metres = rule.metres;
  if (rule.halfSleeve && m('half_sleeve') && !m('sleeve')) { metres = rule.halfSleeve; why.push('half sleeve'); }
  // The widest body measurement decides the size: chest/stomach for tops, seat/waist for pants.
  const NAMES = { chest: 'chest', stomach: 'stomach', waist: 'waist', hip: 'seat' };
  const [sizeKey, girth] = (rule.lower ? ['hip', 'waist'] : ['chest', 'stomach', 'waist', 'hip'])
    .map((k) => [k, m(k)]).reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]);
  const length = m('length');
  if (girth) {
    metres *= Math.min(1.45, Math.max(0.5, 1 + (girth - 40) * 0.02));
    why.push(`${NAMES[sizeKey]} ${girth}"`);
  }
  if (length) {
    metres += (length - rule.length) * 0.0254;
    why.push(`length ${length}"`);
  }
  if (!girth && !length && age >= 0 && age < 16) {
    metres *= age <= 5 ? 0.45 : age <= 11 ? 0.6 : 0.8;
    why.push(`age ${age}`);
  }
  if (qty > 1) why.push(`× ${qty}`);
  metres = Math.ceil(Math.max(0.3, metres) * qty * 20) / 20;
  const text = String(parseFloat(metres.toFixed(2)));
  if (input.dataset.auto !== '0') input.value = text;
  const manual = input.dataset.auto === '0' && Number(input.value) !== metres;
  hint.innerHTML = `<span title="Standard ${esc(rule.metres)} m for 58–60 inch wide fabric. For 44–45 inch fabric use about 1.5 times this.">Suggested ${esc(text)} m${why.length ? ` · ${esc(why.join(', '))}` : ' · standard size'}</span>
    ${manual ? ` <button type="button" class="btn link small" data-act="use-metres" data-value="${esc(text)}">Use</button>` : ''}`;
  updateCost(itemEl);
}

function addItem(personEl, it = {}) {
  const wrap = document.createElement('div');
  wrap.innerHTML = itemHTML(it);
  const el = wrap.firstElementChild;
  personEl.querySelector('[data-items]').append(el);
  renderMeasures(el, it.measurements || {});
  // Existing order items keep the fabric copied at booking time, even if the library entry changed since.
  if (it.fabric_id) setFabric(el, { id: it.fabric_id, image: it.fabric_image, name: it.fabric_desc, rate: it.fabric_rate, sub: [it.fabric_code, it.fabric_color, it.fabric_rate ? `${money(it.fabric_rate)}/m` : ''].filter(Boolean).join(' · ') });
  else if (it.fabric_desc) { setFabric(el, { own: true }); el.querySelector('[data-i="fabric_desc"]').value = it.fabric_desc; el.querySelector('[data-i="fabric_color"]').value = it.fabric_color || ''; }
  else setFabric(el, null);
}

function personHTML(n, p = {}, edit = false) {
  const id = ++uid;
  const mode = p.delivery_mode || '';
  const v = (k) => esc(p[k] ?? '');
  return `<section class="card person" data-person>
    <div class="person-head"><div class="who"><span class="avatar" data-avatar>${edit ? esc(initials(p.name)) : n}</span><h2 data-title>${edit ? 'Customer' : `Person ${n}`}</h2></div>
      ${edit ? '' : '<button type="button" class="btn small" data-act="remove-person">Remove</button>'}</div>
    <div class="row person-id">
      <div class="field"><label>Mobile number *</label><input data-f="phone" inputmode="tel" maxlength="16" placeholder="10-digit mobile" value="${v('phone')}"></div>
      <div class="field"><label>Name *</label><input data-f="name" value="${v('name')}"></div>
      <div class="field"><label>Age *</label><input data-f="age" type="number" min="0" max="120" inputmode="numeric" placeholder="yrs" value="${v('age')}"></div>
    </div>
    <div data-returning></div>

    <div class="section-title">Garments, fabric & measurements</div>
    <div data-items></div>
    <button type="button" class="btn small" data-act="add-item">${ICON.plus}Add another garment</button>

    <div class="section-title">How will this person get the order? *</div>
    <div class="choice">
      <label><input type="radio" name="mode-${id}" data-f="delivery_mode" value="pickup" ${mode === 'pickup' ? 'checked' : ''}>${ICON.store}<strong>Collect from store</strong><span>Customer comes to Pondy Bazaar</span></label>
      <label><input type="radio" name="mode-${id}" data-f="delivery_mode" value="delivery" ${mode === 'delivery' ? 'checked' : ''}>${ICON.truck}<strong>Home delivery</strong><span>Courier to their own address</span></label>
    </div>
    <div data-delivery class="${mode === 'delivery' ? '' : 'hidden'}">
      <div class="field"><label>Address – door no., street, building *</label><textarea data-f="address_line" rows="2">${v('address_line')}</textarea></div>
      <div class="row">
        <div class="field"><label>Area / locality</label><input data-f="area" value="${v('area')}"></div>
        <div class="field"><label>City / town *</label><input data-f="city" placeholder="e.g. Chennai, Chengalpattu" value="${v('city')}"></div>
        <div class="field"><label>Pincode *</label><input data-f="pincode" inputmode="numeric" maxlength="6" value="${v('pincode')}"></div>
        <div class="field"><label>Landmark</label><input data-f="landmark" value="${v('landmark')}"></div>
      </div>
      <div class="row">
        <div class="field"><label>Receiver name (if someone else)</label><input data-f="recipient_name" value="${v('recipient_name')}"></div>
        <div class="field"><label>Receiver phone (if different)</label><input data-f="recipient_phone" inputmode="tel" value="${v('recipient_phone')}"></div>
      </div>
      <label class="check"><input type="checkbox" data-f="address_confirmed" ${p.address_confirmed ? 'checked' : ''}> I read this address back to the customer and they said it is correct</label>
      <label class="check"><input type="checkbox" data-f="address_later" ${p.address_later ? 'checked' : ''}> <span>Customer will share the address later <span class="muted">(flagged on the dashboard; cannot be dispatched until collected and confirmed)</span></span></label>
    </div>

    <div class="section-title">Date & payment</div>
    <div class="row">
      <div class="field"><label>Promised ready date</label><input data-f="due_date" type="date" value="${v('due_date')}"></div>
      <div class="field"><label>Total charged (₹) <span class="muted">– blank = calculated</span></label><input data-f="total_amount" type="number" min="0" value="${p.total_amount || ''}"></div>
      <div class="field"><label>Advance paid (₹)</label><input data-f="advance_paid" type="number" min="0" value="${p.advance_paid || ''}"></div>
    </div>
    <div class="person-total" data-person-total></div>
    <div class="field" style="margin:0"><label>Notes</label><textarea data-f="notes" rows="2">${v('notes')}</textarea></div>
  </section>`;
}

function addPerson(container, p = {}, edit = false) {
  const wrap = document.createElement('div');
  wrap.innerHTML = personHTML(container.querySelectorAll('[data-person]').length + 1, p, edit);
  const el = wrap.firstElementChild;
  container.append(el);
  (p.items?.length ? p.items : [{}]).forEach((it) => addItem(el, it));
  return el;
}

function renumber(container) {
  container.querySelectorAll('[data-person]').forEach((el, i) => {
    const t = el.querySelector('[data-title]');
    if (t.textContent.startsWith('Person')) { t.textContent = `Person ${i + 1}`; el.querySelector('[data-avatar]').textContent = i + 1; }
  });
}

function collectPerson(el) {
  const get = (f) => el.querySelector(`[data-f="${f}"]`);
  const p = {};
  for (const f of ['phone', 'name', 'age', 'recipient_name', 'recipient_phone', 'address_line', 'area', 'city', 'pincode', 'landmark', 'due_date', 'total_amount', 'advance_paid', 'notes']) {
    p[f] = get(f).value.trim();
  }
  p.delivery_mode = el.querySelector('[data-f="delivery_mode"]:checked')?.value || '';
  p.address_confirmed = get('address_confirmed').checked;
  p.address_later = get('address_later').checked;
  p.items = [...el.querySelectorAll('[data-item]')].map((it) => {
    const g = (f) => it.querySelector(`[data-i="${f}"]`).value.trim();
    const measurements = {};
    it.querySelectorAll('[data-m]').forEach((i) => { if (i.value.trim()) measurements[i.dataset.m] = i.value.trim(); });
    return {
      garment_type: g('garment_type'), fit: g('fit'), qty: g('qty'), stitching_charge: g('stitching_charge'),
      fabric_id: g('fabric_id') ? Number(g('fabric_id')) : null, fabric_rate: g('fabric_id') ? g('fabric_rate') : '',
      fabric_desc: g('fabric_desc'), fabric_color: g('fabric_color'), fabric_meters: g('fabric_meters'), style_notes: g('style_notes'), measurements,
    };
  });
  return p;
}

// Shared behaviour for the booking and edit forms.
function wireForm(container) {
  container.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    const person = e.target.closest('[data-person]');
    if (act === 'add-item') addItem(person);
    if (act === 'remove-item') {
      if (person.querySelectorAll('[data-item]').length === 1) return toast('Each person needs at least one garment.');
      e.target.closest('[data-item]').remove();
      updatePersonTotal(person);
    }
    if (act === 'remove-person') {
      if (container.querySelectorAll('[data-person]').length === 1) return toast('At least one person is needed.');
      if (confirm('Remove this person from the booking?')) { person.remove(); renumber(container); }
    }
    if (act === 'use-last') applyLastMeasurements(person);
    if (act === 'toggle-hints') {
      const on = localStorage.getItem('mz_hints') !== '1';
      localStorage.setItem('mz_hints', on ? '1' : '0');
      container.querySelectorAll('[data-measures]').forEach((b) => b.classList.toggle('show-hints', on));
    }
    if (act === 'use-metres') {
      const item = e.target.closest('[data-item]');
      const input = item.querySelector('[data-i="fabric_meters"]');
      input.value = e.target.dataset.value;
      input.dataset.auto = '1';
      suggestMetres(item);
    }
    if (act === 'pick-fabric') {
      const item = e.target.closest('[data-item]');
      const current = Number(item.querySelector('[data-i="fabric_id"]').value) || null;
      const sel = await pickFabric(current);
      if (!sel) return;
      if (sel.own) { setFabric(item, { own: true }); item.querySelector('[data-i="fabric_desc"]').focus(); return; }
      setFabric(item, { id: sel.id, image: sel.image, name: sel.name, rate: sel.price_per_meter, sub: fabricSub(sel) });
    }
  });
  container.addEventListener('change', (e) => {
    const t = e.target;
    const person = t.closest('[data-person]');
    if (t.matches('[data-i="garment_type"]')) renderMeasures(t.closest('[data-item]'));
    if (t.matches('[data-f="delivery_mode"]')) person.querySelector('[data-delivery]').classList.toggle('hidden', t.value !== 'delivery');
    if (t.matches('[data-f="address_later"]') && t.checked) person.querySelector('[data-f="address_confirmed"]').checked = false;
  });
  container.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-f="phone"]')) lookupCustomer(t.closest('[data-person]'));
    // Typing your own metres switches the auto-fill off for that garment; clearing the box switches it back on.
    if (t.matches('[data-i="fabric_meters"]')) { t.dataset.auto = t.value ? '0' : '1'; suggestMetres(t.closest('[data-item]')); }
    if (t.matches('[data-m], [data-i="qty"]')) suggestMetres(t.closest('[data-item]'));
    if (t.matches('[data-i="stitching_charge"]')) {
      const item = t.closest('[data-item]');
      t.dataset.auto = t.value ? '0' : '1';
      if (!t.value) applyStitchingDefault(item);
      updateCost(item);
    }
    if (t.matches('[data-i="fabric_desc"]')) updateCost(t.closest('[data-item]'));
    if (t.matches('[data-f="total_amount"], [data-f="advance_paid"]')) updatePersonTotal(t.closest('[data-person]'));
    if (t.matches('[data-f="age"]')) t.closest('[data-person]').querySelectorAll('[data-item]').forEach(suggestMetres);
  });
}

async function lookupCustomer(person) {
  const digits = person.querySelector('[data-f="phone"]').value.replace(/\D/g, '');
  const box = person.querySelector('[data-returning]');
  if (digits.length < 10) { box.innerHTML = ''; person._last = null; person._lookedUp = null; return; }
  const phone = digits.slice(-10);
  if (person._lookedUp === phone) return;
  person._lookedUp = phone;
  try {
    const r = await api(`/api/customers/lookup?phone=${phone}`);
    if (!r.customer) { box.innerHTML = ''; person._last = null; return; }
    person._last = r.lastMeasurements;
    const nameEl = person.querySelector('[data-f="name"]');
    if (!nameEl.value.trim()) nameEl.value = r.customer.name;
    const ageEl = person.querySelector('[data-f="age"]');
    if (!ageEl.value && r.age != null) ageEl.value = r.age;
    const kinds = Object.keys(r.lastMeasurements).map((k) => META.garments[k]?.label || k);
    box.innerHTML = `<div class="returning"><span>Returning customer: <strong>${esc(r.customer.name)}</strong> · ${r.orderCount} earlier order${r.orderCount === 1 ? '' : 's'}.
      ${kinds.length ? `Saved measurements for ${esc(kinds.join(', '))}.` : ''}</span>${kinds.length ? '<button type="button" class="btn small" data-act="use-last">Fill saved measurements</button>' : ''}</div>`;
  } catch { /* lookup is a convenience only */ }
}

function applyLastMeasurements(person) {
  const last = person._last || {};
  let used = 0;
  person.querySelectorAll('[data-item]').forEach((it) => {
    const type = it.querySelector('[data-i="garment_type"]').value;
    if (!last[type]) return;
    renderMeasures(it, last[type].measurements);
    if (last[type].fit && !it.querySelector('[data-i="fit"]').value) it.querySelector('[data-i="fit"]').value = last[type].fit;
    used++;
  });
  toast(used ? `Filled saved measurements for ${used} garment${used > 1 ? 's' : ''}. Check them with the customer.` : 'Choose the garment type first, then fill saved measurements.');
}

function destText(p) {
  if (p.delivery_mode === 'pickup') return 'Collect from store (Pondy Bazaar)';
  if (p.delivery_mode !== 'delivery') return 'Not chosen';
  if (p.address_later && !p.address_line) return 'Home delivery – address will be collected later';
  return `Home delivery → ${[p.address_line, p.area, p.city, p.pincode].filter(Boolean).join(', ')}`;
}

async function renderNew() {
  await loadFabrics();
  app.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">New booking</div><h1>Who came in today?</h1></div></div>
    <p class="muted" style="margin-top:-8px;max-width:720px">Add every person in the group. Each one gets their <strong>own order number, fabric, measurements and delivery choice</strong>, so parcels never get mixed up.</p>
    <div class="card"><div class="field" style="margin:0"><label>Group name (optional)</label><input id="vlabel" placeholder="e.g. Sohail family – wedding on 20 Dec"></div></div>
    <div id="people"></div>
    <div class="actions" style="margin-bottom:18px"><button type="button" class="btn" id="addp">${ICON.plus}Add another person</button></div>
    <div id="err"></div>
    <div class="actions"><button class="btn amber" id="review" style="padding:13px 26px">Review & save booking</button></div>`;
  const people = document.getElementById('people');
  addPerson(people);
  wireForm(people);
  document.getElementById('addp').addEventListener('click', () => {
    const el = addPerson(people);
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.getElementById('review').addEventListener('click', () => {
    const list = [...people.querySelectorAll('[data-person]')].map(collectPerson);
    const err = document.getElementById('err');
    const problem = list.map((p, i) => (!p.delivery_mode ? `Person ${i + 1}: choose “Collect from store” or “Home delivery”.`
      : p.age === '' ? `Person ${i + 1}: enter the age.` : '')).find(Boolean);
    if (problem) { err.innerHTML = `<div class="alert error">${esc(problem)}</div>`; return; }
    err.innerHTML = '';
    const fabricName = (it) => (it.fabric_id ? FABRICS.find((f) => f.id === it.fabric_id)?.name : it.fabric_desc && `own fabric: ${it.fabric_desc}`);
    const totals = [...people.querySelectorAll('[data-person]')].map((el) => {
      const calc = [...el.querySelectorAll('[data-item]')].reduce((s, it) => s + lineCost(it).total, 0);
      const charged = num0(el.querySelector('[data-f="total_amount"]').value) || calc;
      return { charged, balance: Math.max(0, charged - num0(el.querySelector('[data-f="advance_paid"]').value)) };
    });
    const m = modal(`${modalHead('Check where each order goes')}
      <p class="muted small" style="margin-top:-6px">Read this out to the customers before saving.</p>
      ${list.map((p, i) => `<div class="dest ${p.delivery_mode === 'pickup' ? 'pickup' : (p.address_line ? 'delivery' : 'missing')}" style="margin-bottom:10px">
        <div class="kind">${i + 1}. ${esc(p.name || '(no name)')}${p.age ? ` · ${esc(p.age)} yrs` : ''} · ${esc(p.phone)}</div>
        <div class="addr">${esc(destText(p))}</div>
        <div class="small muted">${esc(p.items.map((it) => `${META.garments[it.garment_type]?.label || '?'}${fabricName(it) ? ` (${fabricName(it)})` : ''}`).join(', '))}</div>
        <div class="small" style="margin-top:4px">Total <strong>${money(totals[i].charged)}</strong> · balance ${money(totals[i].balance)}</div></div>`).join('')}
      <div class="alert ok" style="margin-top:4px">Booking total for everyone: <strong>${money(totals.reduce((s, t) => s + t.charged, 0))}</strong></div>
      <div id="merr"></div>
      <div class="actions"><button class="btn" data-close>Go back</button><button class="btn amber" id="save">Confirm & save</button></div>`);
    m.querySelector('#save').onclick = async (e) => {
      e.target.disabled = true;
      try {
        const r = await api('/api/visits', { method: 'POST', body: { label: document.getElementById('vlabel').value, people: list } });
        m.remove();
        location.hash = `#/visit/${r.visit_id}`;
        toast(`Saved ${r.orders.length} order${r.orders.length > 1 ? 's' : ''}`);
      } catch (ex) {
        m.querySelector('#merr').innerHTML = `<div class="alert error">${esc(ex.message)}</div>`;
        e.target.disabled = false;
      }
    };
  });
}

// ---------- visit (group) ----------

async function renderVisit(id) {
  const { visit, orders } = await api(`/api/visits/${id}`);
  app.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Booking saved · ${esc(fmtTime(visit.created_at))}</div><h1>${esc(visit.label || 'Booking')}</h1></div>
      <a class="btn amber" href="#/new">${ICON.plus}New booking</a></div>
    <div class="alert ok">Each person below has a separate order and a separate destination. Send each one their booking confirmation on WhatsApp.</div>
    <div class="grid two">${orders.map((o) => `<section class="card">
      <div class="card-head"><div class="who" style="display:flex;gap:12px;align-items:center">${swatches(o)}<div><h2 style="margin:0">${esc(o.customer_name)}</h2>
        <span class="mono xs">${esc(o.order_no)}</span> · <span class="xs">${esc(fmtPhone(o.customer_phone))}${o.age != null ? ` · ${o.age} yrs` : ''}</span></div></div>${chip(o)}</div>
      <p class="small">${esc(itemsSummary(o))}</p>
      ${destBox(o)}
      <div class="actions" style="margin-top:14px">${waButton(o, 'booking', 'Send confirmation')}
        <a class="btn small" href="#/order/${o.id}">Open order</a><a class="btn small" href="#/label/${o.id}">Print label</a></div>
    </section>`).join('')}</div>`;
}

// ---------- order detail ----------

function optionLabel(key, mode) {
  if (key === 'completed') return mode === 'pickup' ? 'Collected by customer' : 'Delivered';
  if (key === 'ready') return mode === 'pickup' ? 'Ready for pickup' : 'Ready to dispatch';
  return META.statuses.find((s) => s.key === key).label;
}

function stepper(o) {
  const flow = ['booked', 'cutting', 'stitching', 'trial', 'ready', ...(o.delivery_mode === 'delivery' ? ['dispatched'] : []), 'completed'];
  const at = flow.indexOf(o.status);
  return `<div class="steps">${flow.map((k, i) => `<div class="s ${i < at ? 'done' : ''} ${i === at ? 'now' : ''}">${esc(k === 'completed' ? (o.delivery_mode === 'pickup' ? 'Collected' : 'Delivered') : META.statuses.find((s) => s.key === k).label)}</div>`).join('')}</div>`;
}

async function renderOrder(id) {
  const o = await api(`/api/orders/${id}`);
  const closed = ['completed', 'cancelled'].includes(o.status);
  const flow = META.statuses.filter((s) => !(s.deliveryOnly && o.delivery_mode === 'pickup'));
  const nextIdx = Math.min(flow.findIndex((s) => s.key === o.status) + 1, flow.length - 2);
  const others = o.visit_orders.filter((x) => x.id !== o.id);

  app.innerHTML = `
    <div class="page-head">
      <div style="display:flex;gap:14px;align-items:center"><span class="avatar" style="width:52px;height:52px;font-size:1.1rem">${esc(initials(o.customer_name))}</span>
        <div><div class="eyebrow">${esc(o.order_no)}</div><h1>${esc(o.customer_name)} ${chip(o)}</h1></div></div>
      <div class="actions no-print">
        ${closed ? '' : `<a class="btn" href="#/edit/${o.id}">Edit order</a>`}
        <a class="btn" href="#/label/${o.id}">Print label</a>
        ${waButton(o, 'status', 'Status update')}
      </div>
    </div>
    ${o.warnings.map((w) => `<div class="alert ${w.code === 'address_unconfirmed' ? 'warn' : 'error'}">${esc(w.text)}</div>`).join('')}
    <div class="card" style="padding:14px 20px">${stepper(o)}</div>
    <div class="grid two">
      <section class="card">
        <h2>Where this order goes</h2>
        ${destBox(o)}
        ${o.delivery_mode === 'delivery' && !closed ? `<div class="actions" style="margin-top:14px">
          ${waButton(o, 'address', addressComplete(o) ? 'Ask to confirm address' : 'Ask for address')}
          ${addressComplete(o) && !o.address_confirmed ? '<button class="btn ok small" id="confirm-addr">Customer confirmed</button>' : ''}
          <a class="btn small" href="#/edit/${o.id}">${addressComplete(o) ? 'Change address' : 'Enter address'}</a></div>` : ''}
        ${o.courier || o.tracking_no ? `<p class="small" style="margin-top:12px">Courier: <strong>${esc(o.courier || '—')}</strong> · Tracking: <strong>${esc(o.tracking_no || '—')}</strong></p>` : ''}
      </section>
      <section class="card">
        <h2>Update status</h2>
        ${closed ? `<p class="muted">This order is ${esc(o.status_label.toLowerCase())}.</p>` : `
        <form id="stf">
          <div class="field"><label>New status</label><select id="st">${flow.map((s, i) => `<option value="${s.key}" ${i === nextIdx ? 'selected' : ''} ${s.key === o.status ? 'disabled' : ''}>${esc(optionLabel(s.key, o.delivery_mode))}</option>`).join('')}</select></div>
          <div id="st-extra"></div>
          <div class="field"><label>Note (optional)</label><input id="stnote" placeholder="e.g. Trial done, sleeves shortened 0.5in"></div>
          <div id="sterr"></div>
          <button class="btn primary">Update status</button>
        </form>`}
      </section>
      <section class="card">
        <h2>Customer & payment</h2>
        <dl class="kv">
          <dt>Phone</dt><dd><a href="tel:+91${esc(o.customer_phone)}">${esc(fmtPhone(o.customer_phone))}</a></dd>
          <dt>Age</dt><dd>${o.age != null ? `${o.age} years` : '—'}</dd>
          <dt>Booked</dt><dd>${esc(fmtTime(o.created_at))}</dd>
          <dt>Ready by</dt><dd>${esc(fmtDay(o.due_date))}</dd>
          <dt>Total</dt><dd>${money(o.total_amount)}</dd>
          <dt>Advance</dt><dd>${money(o.advance_paid)}</dd>
          <dt>Balance</dt><dd style="color:${o.balance ? 'var(--danger)' : 'var(--ok)'}">${money(o.balance)}</dd>
          ${o.notes ? `<dt>Notes</dt><dd style="font-weight:500">${esc(o.notes)}</dd>` : ''}
        </dl>
      </section>
      <section class="card">
        <h2>Booked together with</h2>
        ${others.length ? `<p class="small muted">${o.visit_label ? `Group: <a href="#/visit/${o.visit_id}">${esc(o.visit_label)}</a>. ` : `<a href="#/visit/${o.visit_id}">View group</a>. `}Every order below has its own destination – don't pack them together unless the destinations match.</p>
          ${others.map((x) => orderRow(x)).join('')}` : '<p class="empty">Booked alone.</p>'}
      </section>
    </div>
    <section class="card" style="margin-top:18px">
      <h2>Garments & fabric</h2>
      ${o.items.map((it) => {
        const fields = META.garments[it.garment_type]?.fields || [];
        const ms = fields.filter(([k]) => it.measurements[k]);
        return `<div class="garment">
          <div class="ph" ${bg(it.fabric_image)}>${it.fabric_image ? '' : (it.fabric_desc ? 'Own fabric' : 'No fabric')}</div>
          <div>
            <div class="item-head" style="margin-bottom:4px"><strong>${esc(it.garment_label)}${it.qty > 1 ? ` × ${it.qty}` : ''}</strong><span class="actions">${it.fit ? `<span class="chip plain">${esc(it.fit)}</span>` : ''} ${it.price ? `<strong>${money(it.price)}</strong>` : ''}</span></div>
            <div class="small">${esc([it.fabric_desc, it.fabric_code && `#${it.fabric_code}`, it.fabric_color, it.fabric_meters && `${it.fabric_meters} m`].filter(Boolean).join(' · ') || 'Fabric not recorded')}</div>
            ${it.stitching_charge != null ? `<div class="xs muted" style="margin-top:2px">Stitching ${money(it.stitching_charge)}${it.qty > 1 ? ` × ${it.qty}` : ''}
              + ${it.fabric_id ? `fabric ${esc(it.fabric_meters || 0)} m × ${money(it.fabric_rate || 0)}` : (it.fabric_desc ? "customer's own fabric" : 'no fabric')} = ${money(it.price)}</div>` : ''}
            ${ms.length ? `<div class="mtable">${ms.map(([k, l]) => `<span>${esc(l)}<b>${esc(it.measurements[k])}</b></span>`).join('')}</div>` : '<p class="small muted" style="margin:6px 0 0">No measurements entered.</p>'}
            ${it.style_notes ? `<p class="small" style="margin:8px 0 0"><strong>Style:</strong> ${esc(it.style_notes)}</p>` : ''}
          </div>
        </div>`;
      }).join('')}
    </section>
    <section class="card">
      <h2>History</h2>
      <ul class="timeline">${o.history.slice().reverse().map((h) => `<li><strong>${esc(h.status_label)}</strong> <span class="xs muted">${esc(fmtTime(h.created_at))}</span>${h.note ? `<br><span class="small">${esc(h.note)}</span>` : ''}</li>`).join('')}</ul>
    </section>`;

  document.getElementById('confirm-addr')?.addEventListener('click', async () => {
    if (!confirm(`Did ${o.customer_name} confirm this address?\n\n${fullAddress(o)}`)) return;
    await api(`/api/orders/${o.id}/confirm-address`, { method: 'POST', body: { how: 'confirmed by customer' } });
    toast('Address confirmed');
    renderOrder(id);
  });

  const form = document.getElementById('stf');
  if (!form) return;
  const sel = document.getElementById('st');
  const extra = document.getElementById('st-extra');
  const showExtra = () => {
    const s = sel.value;
    if (s === 'dispatched') {
      extra.innerHTML = `<div class="alert warn small">Pick up the parcel and type the <strong>pincode written on its label</strong>. It must match ${esc(o.customer_name)}'s pincode.</div>
        <div class="row"><div class="field"><label>Pincode on parcel label *</label><input id="pin" inputmode="numeric" maxlength="6" required></div>
        <div class="field"><label>Courier</label><input id="courier" placeholder="e.g. DTDC, Professional"></div>
        <div class="field"><label>Tracking no.</label><input id="trk"></div></div>`;
    } else if (s === 'completed' && o.delivery_mode === 'pickup') {
      extra.innerHTML = `<div class="alert warn small">Ask the person collecting for the <strong>last 4 digits of ${esc(o.customer_name)}'s phone number</strong>.</div>
        <div class="field"><label>Last 4 digits *</label><input id="last4" inputmode="numeric" maxlength="4" required></div>`;
    } else extra.innerHTML = '';
  };
  sel.addEventListener('change', showExtra);
  showExtra();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = { status: sel.value, note: document.getElementById('stnote').value };
    if (body.status === 'dispatched') Object.assign(body, { pincode_check: document.getElementById('pin').value.trim(), courier: document.getElementById('courier').value, tracking_no: document.getElementById('trk').value });
    if (document.getElementById('last4')) body.phone_check = document.getElementById('last4').value.trim();
    if (body.status === 'cancelled' && !confirm('Cancel this order?')) return;
    try {
      const updated = await api(`/api/orders/${o.id}/status`, { method: 'POST', body });
      await renderOrder(id);
      const m = modal(`${modalHead(`Status updated: ${esc(updated.status_label)}`)}<p>Let ${esc(updated.customer_name)} know on WhatsApp?</p>
        <div class="actions">${waButton(updated, 'status', 'Send WhatsApp update')}<button class="btn" data-close>Not now</button></div>`);
      m.querySelector('a').addEventListener('click', () => m.remove());
    } catch (ex) {
      document.getElementById('sterr').innerHTML = `<div class="alert error">${esc(ex.message)}</div>`;
    }
  });
}

// ---------- edit ----------

async function renderEdit(id) {
  const [o] = await Promise.all([api(`/api/orders/${id}`), loadFabrics()]);
  app.innerHTML = `<div class="page-head"><div><div class="eyebrow">${esc(o.order_no)}</div><h1>Edit order</h1></div><a class="btn" href="#/order/${o.id}">Cancel</a></div>
    <div id="people"></div><div id="err"></div>
    <div class="actions"><button class="btn amber" id="save" style="padding:13px 26px">Save changes</button></div>`;
  const people = document.getElementById('people');
  // Leave "Total charged" blank unless the owner had typed a different total, so the total follows garment changes.
  const itemsSum = o.items.reduce((s, it) => s + (it.price || 0), 0);
  addPerson(people, { ...o, name: o.customer_name, phone: o.customer_phone, total_amount: o.total_amount === itemsSum ? '' : o.total_amount }, true);
  wireForm(people);
  document.getElementById('save').addEventListener('click', async (e) => {
    const body = collectPerson(people.querySelector('[data-person]'));
    e.target.disabled = true;
    try {
      await api(`/api/orders/${o.id}`, { method: 'PUT', body });
      toast('Saved');
      location.hash = `#/order/${o.id}`;
    } catch (ex) {
      document.getElementById('err').innerHTML = `<div class="alert error">${esc(ex.message)}</div>`;
      e.target.disabled = false;
    }
  });
}

// ---------- printable parcel label ----------

async function renderLabel(id) {
  const o = await api(`/api/orders/${id}`);
  const pieces = o.items.reduce((s, i) => s + i.qty, 0);
  const to = o.delivery_mode === 'pickup'
    ? `<div class="to">STORE PICKUP</div><div class="big">${esc(o.customer_name)}<br>${esc(fmtPhone(o.customer_phone))}</div><p class="small">Hand over only after checking the last 4 digits of the phone number.</p>`
    : addressComplete(o)
      ? `<div class="xs">DELIVER TO</div><div class="to">${esc(o.recipient_name || o.customer_name)}</div>
         <div class="big">${esc(fmtPhone(o.recipient_phone || o.customer_phone))}<br>${esc(o.address_line)}${o.area ? `<br>${esc(o.area)}` : ''}${o.landmark ? `<br>Near ${esc(o.landmark)}` : ''}<br><strong>${esc(o.city)} – ${esc(o.pincode)}</strong></div>`
      : '<div class="to" style="color:var(--danger)">ADDRESS NOT COLLECTED – DO NOT DISPATCH</div>';
  app.innerHTML = `
    <div class="actions no-print" style="margin-bottom:16px"><a class="btn" href="#/order/${o.id}">← Back to order</a><button class="btn primary" onclick="print()">Print label</button></div>
    <div class="label-sheet">
      <div style="display:flex;justify-content:space-between;align-items:center"><div class="ordno">${esc(o.order_no)}</div><img class="logo" src="/img/logo-black.png" alt="Meeranz Design"></div>
      <div class="small">${esc(itemsSummary(o))} · ${pieces} piece${pieces > 1 ? 's' : ''}</div>
      <hr>${to}<hr>
      <div class="xs">FROM: ${esc(META.shop.name)}, ${esc(META.shop.pickupAddress)} · ${esc(META.shop.phone)}</div>
      ${o.visit_orders.length > 1 ? `<div class="xs" style="margin-top:6px">Booked with ${o.visit_orders.length - 1} other order(s) – this parcel is for <strong>${esc(o.customer_name)}</strong> only.</div>` : ''}
    </div>`;
}

// ---------- router ----------

async function route() {
  const status = await fetch('/api/auth/status').then((r) => r.json());
  if (!status.loggedIn) return renderLogin();
  authEl.innerHTML = '';
  shell.classList.remove('hidden');
  if (!META) META = await api('/api/meta');
  const [path, query = ''] = location.hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(query);
  const parts = path.split('/').filter(Boolean);
  const section = parts[0] || 'dashboard';
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === section));
  window.scrollTo(0, 0);
  try {
    if (section === 'dashboard') await renderDashboard();
    else if (section === 'orders') await renderOrders(params);
    else if (section === 'new') await renderNew();
    else if (section === 'fabrics') await renderFabrics(params);
    else if (section === 'prices') await renderPrices();
    else if (section === 'visit') await renderVisit(parts[1]);
    else if (section === 'order') await renderOrder(parts[1]);
    else if (section === 'edit') await renderEdit(parts[1]);
    else if (section === 'label') await renderLabel(parts[1]);
    else app.innerHTML = '<p>Page not found. <a href="#/">Go to dashboard</a></p>';
  } catch (ex) {
    if (ex.message !== 'Please log in.') app.innerHTML = `<div class="alert error">${esc(ex.message)}</div>`;
  }
}

window.addEventListener('hashchange', route);
route();

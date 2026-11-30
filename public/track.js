// Public tracking page: a customer enters their order number + phone number.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDay = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const fmtTime = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const out = document.getElementById('out');
const params = new URLSearchParams(location.search);
if (params.get('o')) {
  document.getElementById('o').value = params.get('o');
  document.getElementById('p').focus();
}

const LABELS = { booked: 'Booked', cutting: 'Cutting', stitching: 'Stitching', trial: 'Trial', ready: 'Ready', dispatched: 'Dispatched' };

document.getElementById('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  const order = document.getElementById('o').value.trim();
  const phone = document.getElementById('p').value.trim();
  out.innerHTML = '<p class="muted" style="text-align:center">Looking up your order…</p>';
  try {
    const res = await fetch(`/api/track?order=${encodeURIComponent(order)}&phone=${encodeURIComponent(phone)}`);
    const t = await res.json();
    if (!res.ok) throw new Error(t.error || 'Could not find the order.');
    const flow = ['booked', 'cutting', 'stitching', 'trial', 'ready', ...(t.delivery_mode === 'delivery' ? ['dispatched'] : []), 'completed'];
    const at = flow.indexOf(t.status);
    out.innerHTML = `<section class="card">
      <div class="eyebrow">${esc(t.order_no)}</div>
      <div class="muted small" style="margin-top:6px">Hello ${esc(t.name)}, your order is</div>
      <div class="big-status">${esc(t.status_label)}</div>
      ${t.status === 'cancelled' ? '' : `<div class="steps">${flow.map((k, i) => `<div class="s ${i < at ? 'done' : ''} ${i === at ? 'now' : ''}">${esc(k === 'completed' ? (t.delivery_mode === 'pickup' ? 'Collected' : 'Delivered') : LABELS[k])}</div>`).join('')}</div>`}
      ${t.due_date && !['ready', 'dispatched', 'completed', 'cancelled'].includes(t.status) ? `<p class="small">Expected ready by <strong>${esc(fmtDay(t.due_date))}</strong></p>` : ''}
      <div class="dest ${t.delivery_mode === 'pickup' ? 'pickup' : 'delivery'}" style="margin:14px 0"><div class="kind">${t.delivery_mode === 'pickup' ? 'Store pickup' : 'Home delivery'}</div><div class="addr">${esc(t.destination)}</div>
        ${t.delivery_mode === 'delivery' && !t.address_confirmed ? '<div class="small" style="margin-top:6px">If this address is wrong or missing, please WhatsApp us before your order is dispatched.</div>' : ''}</div>
      ${t.courier || t.tracking_no ? `<p class="small">Courier: <strong>${esc(t.courier || '—')}</strong> · Tracking no: <strong>${esc(t.tracking_no || '—')}</strong></p>` : ''}
      <h3>Your garments</h3>
      <div class="t-items">${t.items.map((i) => `<div class="t-item"><div class="ph" ${i.fabric_image ? `style="background-image:url('${esc(i.fabric_image)}')"` : ''}></div>
        <div><strong>${esc(i.garment)}${i.qty > 1 ? ` × ${i.qty}` : ''}</strong><br><span class="small muted">${esc([i.fabric, i.fit].filter(Boolean).join(' · '))}</span></div></div>`).join('')}</div>
      ${t.balance > 0 && t.status !== 'completed' ? `<p>Balance to pay: <strong>₹${Number(t.balance).toLocaleString('en-IN')}</strong></p>` : ''}
      <h3>Updates</h3>
      <ul class="timeline">${t.history.slice().reverse().map((h) => `<li><strong>${esc(h.status_label)}</strong> <span class="xs muted">${esc(fmtTime(h.at))}</span></li>`).join('')}</ul>
    </section>`;
  } catch (ex) {
    out.innerHTML = `<div class="alert error">${esc(ex.message)}</div>`;
  }
});

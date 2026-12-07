// ShopKu — frontend JavaScript (vanilla, tanpa framework).
// Semua data diambil dari REST API Express di /api/* (database MySQL).
const $ = (s, el = document) => el.querySelector(s);
const rupiah = n => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
  return data;
}

let me = null;

// ---------------- Katalog publik ----------------
async function loadCatalog() {
  const q = $('#q').value.trim();
  const cat = $('#categoryFilter').value;
  const data = await api(`/api/catalog?q=${encodeURIComponent(q)}&category_id=${cat}`);
  const sel = $('#categoryFilter');
  if (sel.options.length <= 1) {
    data.categories.forEach(c => {
      const o = document.createElement('option');
      o.value = c.id; o.textContent = c.name; sel.appendChild(o);
    });
  }
  $('#productGrid').innerHTML = data.products.map(p => `
    <div class="pcard">
      <span class="cat">${esc(p.category_name || '-')}</span>
      <h3>${esc(p.name)}</h3>
      <p>${esc(p.description || '')}</p>
      <div class="price">${rupiah(p.price)}</div>
      <div class="stock">Stok: ${p.stock} | Seller: ${esc(p.seller_name)}</div>
      <div class="addrow">
        <input type="number" value="1" min="1" max="${p.stock}" id="qty-${p.id}">
        <button class="btn btn-green" onclick="addToCart(${p.id})">+ Keranjang</button>
      </div>
    </div>`).join('') || '<p>Belum ada produk.</p>';
}

async function addToCart(productId) {
  const qtyEl = document.getElementById('qty-' + productId);
  const quantity = qtyEl ? qtyEl.value : 1;
  try {
    await api('/api/cart/add', { method: 'POST', body: { product_id: productId, quantity } });
    alert('Ditambahkan ke keranjang.');
    if (me) showView('cart');
  } catch (e) {
    // belum login -> arahkan ke halaman login
    showPublic('login');
  }
}

// ---------------- Navigasi publik ----------------
function showPublic(which) {
  $('#katalogView').classList.toggle('hidden', which !== 'katalog');
  $('#loginView').classList.toggle('hidden', which !== 'login');
  $('#registerView').classList.toggle('hidden', which !== 'register');
}
$('#navKatalog').addEventListener('click', e => { e.preventDefault(); showPublic('katalog'); });
$('#navLogin').addEventListener('click', e => { e.preventDefault(); showPublic('login'); });
$('#navRegister').addEventListener('click', e => { e.preventDefault(); showPublic('register'); });
$('#searchForm').addEventListener('submit', e => { e.preventDefault(); loadCatalog(); });

// ---------------- Auth ----------------
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('#loginError').textContent = '';
  try {
    await api('/api/auth/login', { method: 'POST', body: { email: $('#loginEmail').value, password: $('#loginPassword').value } });
    await enterApp();
  } catch (err) { $('#loginError').textContent = err.message; }
});

$('#registerForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('#registerError').textContent = ''; $('#registerOk').textContent = '';
  try {
    await api('/api/auth/register', { method: 'POST', body: {
      name: $('#regName').value, email: $('#regEmail').value, password: $('#regPassword').value,
      phone: $('#regPhone').value, address: $('#regAddress').value } });
    $('#registerOk').textContent = 'Registrasi berhasil, silakan login.';
  } catch (err) { $('#registerError').textContent = err.message; }
});

$('#logoutLink').addEventListener('click', async e => {
  e.preventDefault();
  await api('/api/auth/logout', { method: 'POST' });
  me = null;
  $('#appView').classList.add('hidden');
  $('#publicView').classList.remove('hidden');
  showPublic('katalog');
});

// ---------------- Masuk aplikasi ----------------
const MENU = [
  { id: 'dashboard', label: 'Dashboard', perm: 'dashboard.view' },
  { id: 'katalog', label: 'Katalog', perm: 'orders.create' },
  { id: 'cart', label: 'Keranjang', perm: 'orders.create' },
  { id: 'products', label: 'Produk', perm: 'products.view' },
  { id: 'categories', label: 'Kategori', perm: 'categories.view' },
  { id: 'orders', label: 'Pesanan', perm: 'orders.view' },
  { id: 'promos', label: 'Promo', perm: 'promos.view' },
  { id: 'users', label: 'Pengguna', perm: 'users.view' },
  { id: 'reports', label: 'Laporan', perm: 'reports.view' },
];

async function enterApp() {
  me = await api('/api/auth/me');
  $('#publicView').classList.add('hidden');
  $('#appView').classList.remove('hidden');
  $('#userName').textContent = me.name;
  $('#userRole').textContent = 'Role: ' + me.roles.join(', ');
  $('#sideMenu').innerHTML = MENU
    .filter(m => me.permissions.includes(m.perm))
    .map(m => `<a href="#" data-view="${m.id}">${m.label}</a>`).join('');
  document.querySelectorAll('#sideMenu a').forEach(a =>
    a.addEventListener('click', e => { e.preventDefault(); showView(a.dataset.view); }));
  showView('dashboard');
}

function setActiveMenu(id) {
  document.querySelectorAll('#sideMenu a').forEach(a => a.classList.toggle('active', a.dataset.view === id));
}

async function showView(id, arg) {
  setActiveMenu(id);
  const main = $('#mainContent');
  main.innerHTML = '<p class="muted">Memuat...</p>';
  try {
    if (id === 'dashboard') await viewDashboard(main);
    else if (id === 'katalog') await viewKatalog(main);
    else if (id === 'cart') await viewCart(main);
    else if (id === 'checkout') await viewCheckout(main);
    else if (id === 'orders') await viewOrders(main);
    else if (id === 'orderDetail') await viewOrderDetail(main, arg);
    else if (id === 'products') await viewProducts(main);
    else if (id === 'categories') await viewCategories(main);
    else if (id === 'users') await viewUsers(main);
    else if (id === 'promos') await viewPromos(main);
    else if (id === 'reports') await viewReports(main);
  } catch (e) {
    main.innerHTML = `<p class="err">${esc(e.message)}</p>`;
  }
}

// ---------------- Dashboard ----------------
const STAT_LABELS = {
  totalProduk: 'Total Produk', totalPesanan: 'Total Pesanan', totalPengguna: 'Total Pengguna', totalPenjualan: 'Total Penjualan',
  produkSaya: 'Produk Saya', pesananMasuk: 'Pesanan Masuk', pendapatanToko: 'Pendapatan Toko', perluDiproses: 'Perlu Diproses',
  totalPesananSaya: 'Pesanan Saya', sedangBerjalan: 'Sedang Berjalan', totalBelanja: 'Total Belanja', isiKeranjang: 'Isi Keranjang (Rp)',
};
const MONEY_KEYS = ['totalPenjualan', 'pendapatanToko', 'totalBelanja'];

async function viewDashboard(main) {
  const d = await api('/api/dashboard');
  const statsHtml = Object.entries(d.stats).map(([k, v]) => `
    <div class="stat"><div class="label">${STAT_LABELS[k] || k}</div>
    <div class="value">${MONEY_KEYS.includes(k) ? rupiah(v) : Number(v).toLocaleString('id-ID')}</div></div>`).join('');
  const ordersHtml = d.recentOrders.length ? `<div class="panel"><h2>Pesanan Terbaru</h2>
    <div class="tablewrap"><table class="table"><tr><th>No. Pesanan</th><th>Customer</th><th>Total</th><th>Status</th></tr>
    ${d.recentOrders.map(o => `<tr><td class="mono">${esc(o.order_number)}</td><td>${esc(o.customer_name)}</td><td>${rupiah(o.grand_total)}</td><td><span class="dot ${esc(o.status)}"></span>${esc(o.status)}</td></tr>`).join('')}
    </table></div></div>` : '';
  const topHtml = d.topProducts && d.topProducts.length ? `<div class="panel"><h2>Produk Terlaris</h2>
    <div class="tablewrap"><table class="table"><tr><th>Produk</th><th>Terjual</th><th>Omzet</th></tr>
    ${d.topProducts.map(t => `<tr><td>${esc(t.product_name)}</td><td>${t.terjual}</td><td>${rupiah(t.omzet)}</td></tr>`).join('')}</table></div></div>` : '';
  const lowHtml = d.lowStock && d.lowStock.length ? `<div class="panel"><h2>Stok Menipis</h2>
    <div class="tablewrap"><table class="table"><tr><th>Produk</th><th>Stok</th></tr>
    ${d.lowStock.map(t => `<tr><td>${esc(t.name)}</td><td>${t.stock}</td></tr>`).join('')}</table></div></div>` : '';
  main.innerHTML = `
    <h1>Dashboard</h1>
    <p class="sub">Halo, <b>${esc(d.user.name)}</b> — Role: ${esc(d.user.roles.join(', '))}</p>
    <div class="stats">${statsHtml}</div>
    ${ordersHtml}${topHtml}${lowHtml}
    <div class="panel"><h2>Permission Anda</h2>${d.user.permissions.map(p => `<span class="perm">${esc(p)}</span>`).join('')}</div>`;
}

// ---------------- Katalog di dalam aplikasi ----------------
async function viewKatalog(main) {
  const data = await api('/api/catalog');
  main.innerHTML = `<h1>Katalog Produk</h1><p class="sub">Pilih produk lalu tambahkan ke keranjang.</p>
    <div class="grid">${data.products.map(p => `
      <div class="pcard"><span class="cat">${esc(p.category_name || '-')}</span>
      <h3>${esc(p.name)}</h3><p>${esc(p.description || '')}</p>
      <div class="price">${rupiah(p.price)}</div><div class="stock">Stok: ${p.stock} | Seller: ${esc(p.seller_name)}</div>
      <div class="addrow"><input type="number" value="1" min="1" max="${p.stock}" id="qty-${p.id}">
      <button class="btn btn-green" onclick="addToCart(${p.id})">+ Keranjang</button></div></div>`).join('')}</div>`;
}

// ---------------- Keranjang & Checkout ----------------
async function viewCart(main) {
  const c = await api('/api/cart');
  main.innerHTML = `<h1>Keranjang Belanja</h1><p class="sub">Keranjang tersimpan di database (carts + cart_items).</p>
    <div class="panel"><div class="tablewrap"><table class="table"><tr><th>Produk</th><th>Harga</th><th>Qty</th><th>Subtotal</th><th>Aksi</th></tr>
    ${c.items.map(i => `<tr><td>${esc(i.name)}</td><td>${rupiah(i.price)}</td>
      <td><input type="number" value="${i.quantity}" min="1" style="width:70px" id="cartqty-${i.id}"></td>
      <td>${rupiah(i.price * i.quantity)}</td>
      <td><button class="btn btn-sm" onclick="updateCart(${i.id})">Update</button>
      <button class="btn btn-sm btn-danger" onclick="removeCart(${i.id})">Hapus</button></td></tr>`).join('')}
    </table></div>
    <p style="margin-top:12px"><b>Total: ${rupiah(c.total)}</b></p>
    ${c.items.length ? '<button class="btn btn-green" onclick="showView(\'checkout\')">Checkout</button>' : '<p class="muted">Keranjang kosong.</p>'}
    </div>`;
}
async function updateCart(id) {
  await api('/api/cart/update', { method: 'POST', body: { item_id: id, quantity: document.getElementById('cartqty-' + id).value } });
  showView('cart');
}
async function removeCart(id) {
  if (!confirm('Hapus item ini dari keranjang?')) return;
  await api('/api/cart/remove', { method: 'POST', body: { item_id: id } });
  showView('cart');
}

async function viewCheckout(main) {
  const c = await api('/api/cart');
  main.innerHTML = `<h1>Checkout</h1><p class="sub">Periksa alamat dan ringkasan belanja Anda.</p>
    <div class="panel"><form id="coForm" class="form">
      <label>Alamat Pengiriman</label>
      <textarea id="coAddress" required>${esc(me.address || '')}</textarea>
      <label>Metode Pembayaran</label>
      <select id="coPay"><option value="transfer">Transfer Bank</option><option value="ewallet">E-Wallet</option><option value="cod">COD</option></select>
      <label>Kurir</label>
      <select id="coCourier"><option>JNE</option><option>J&T</option><option>SiCepat</option><option>AnterAja</option></select>
      <label>Kode Promo (opsional)</label>
      <input type="text" id="coPromo" placeholder="cth: HEMAT10">
      <label>Catatan</label>
      <textarea id="coNotes"></textarea>
      <div style="margin-top:14px"><button class="btn btn-green" type="submit">Buat Pesanan</button></div>
      <p class="err" id="coError"></p>
    </form></div>
    <div class="panel"><h2>Ringkasan</h2>
      ${c.items.map(i => `<p>${esc(i.name)} x${i.quantity} — ${rupiah(i.price * i.quantity)}</p>`).join('')}
      <p style="margin-top:8px">Subtotal: ${rupiah(c.total)}<br>Ongkir: ${rupiah(10000)}<br><b>Total (sebelum diskon promo): ${rupiah(c.total + 10000)}</b></p>
      <p class="muted">Diskon promo dihitung saat pesanan dibuat.</p></div>`;
  $('#coForm').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const r = await api('/api/orders/checkout', { method: 'POST', body: {
        shipping_address: $('#coAddress').value, payment_method: $('#coPay').value,
        courier: $('#coCourier').value, promo_code: $('#coPromo').value, notes: $('#coNotes').value } });
      alert(r.message + ' — Total bayar ' + rupiah(r.grand_total));
      showView('orderDetail', r.id);
    } catch (err) { $('#coError').textContent = err.message; }
  });
}

// ---------------- Pesanan ----------------
async function viewOrders(main) {
  const rows = await api('/api/orders');
  main.innerHTML = `<h1>Pesanan</h1><p class="sub">${me.roles.includes('admin') ? 'Semua pesanan.' : me.roles.includes('seller') ? 'Pesanan yang memuat produk Anda.' : 'Pesanan Anda.'}</p>
    <div class="panel"><div class="tablewrap"><table class="table"><tr><th>No. Pesanan</th><th>Customer</th><th>Total</th><th>Status</th><th>Pembayaran</th><th>Aksi</th></tr>
    ${rows.map(o => `<tr><td class="mono">${esc(o.order_number)}</td><td>${esc(o.customer_name)}</td><td>${rupiah(o.grand_total)}</td>
      <td><span class="dot ${esc(o.status)}"></span>${esc(o.status)}</td><td>${esc(o.payment_status)}</td>
      <td><button class="btn btn-sm" onclick="showView('orderDetail', ${o.id})">Detail</button>
      ${me.permissions.includes('orders.delete') ? `<button class="btn btn-sm btn-danger" onclick="deleteOrder(${o.id})">Hapus</button>` : ''}</td></tr>`).join('')}
    </table></div></div>`;
}
async function deleteOrder(id) {
  if (!confirm('Hapus pesanan ini?')) return;
  await api('/api/orders/' + id, { method: 'DELETE' });
  showView('orders');
}
async function viewOrderDetail(main, id) {
  const o = await api('/api/orders/' + id);
  const canUpdate = me.permissions.includes('orders.update_status');
  main.innerHTML = `<h1>Detail Pesanan</h1><p class="sub mono">${esc(o.order_number)}</p>
    <div class="panel"><div class="tablewrap"><table class="table"><tr><th>Produk</th><th>Harga</th><th>Qty</th><th>Subtotal</th></tr>
    ${o.items.map(i => `<tr><td>${esc(i.product_name)}</td><td>${rupiah(i.price)}</td><td>${i.quantity}</td><td>${rupiah(i.subtotal)}</td></tr>`).join('')}
    </table></div>
    <p style="margin-top:10px">Subtotal: ${rupiah(o.total_amount)}<br>Diskon promo: −${rupiah(o.discount_amount)}<br>Ongkir: ${rupiah(o.shipping_cost)}<br><b>Total bayar: ${rupiah(o.grand_total)}</b></p></div>
    <div class="panel"><h2>Status</h2>
      <p>Status pesanan: <span class="dot ${esc(o.status)}"></span>${esc(o.status)}<br>
      Pembayaran: ${esc(o.payment_status)} (${esc(o.payment ? o.payment.method : '-')}, ${esc(o.payment ? o.payment.status : '-')})<br>
      Pengiriman: ${esc(o.shipment ? o.shipment.courier : '-')} — ${esc(o.shipment ? o.shipment.status : '-')}<br>
      Alamat: ${esc(o.shipping_address)}</p>
      ${canUpdate ? `<form id="stForm" class="form" style="margin-top:12px">
        <label>Status Pesanan</label>
        <select id="stStatus"><option>pending</option><option>paid</option><option>processing</option><option>shipped</option><option>completed</option><option>cancelled</option></select>
        <label>Status Pembayaran</label>
        <select id="stPay"><option>unpaid</option><option>paid</option><option>failed</option><option>refunded</option></select>
        <label>Status Pengiriman</label>
        <select id="stShip"><option>pending</option><option>shipped</option><option>delivered</option></select>
        <div style="margin-top:12px"><button class="btn btn-green" type="submit">Update Status</button></div></form>` : ''}
    </div>
    <button class="btn" onclick="showView('orders')">Kembali ke Daftar Pesanan</button>`;
  if (canUpdate) {
    $('#stStatus').value = o.status; $('#stPay').value = o.payment_status;
    if (o.shipment) $('#stShip').value = o.shipment.status;
    $('#stForm').addEventListener('submit', async e => {
      e.preventDefault();
      await api(`/api/orders/${o.id}/status`, { method: 'POST', body: {
        status: $('#stStatus').value, payment_status: $('#stPay').value, shipment_status: $('#stShip').value } });
      showView('orderDetail', o.id);
    });
  }
}

// ---------------- CRUD Produk ----------------
async function viewProducts(main) {
  const rows = await api('/api/products');
  const cats = await api('/api/categories').catch(() => []);
  main.innerHTML = `<h1>Pengelolaan Produk</h1><p class="sub">${me.roles.includes('seller') && !me.roles.includes('admin') ? 'Produk milik Anda.' : 'Semua produk.'}</p>
    <div class="toolbar"><span></span><button class="btn btn-dark" id="btnAddProduct">+ Tambah Produk</button></div>
    <div class="panel hidden" id="productFormPanel"><h2 id="pfTitle">Tambah Produk</h2>
      <form id="productForm" class="form">
        <input type="hidden" id="pfId">
        <label>Nama Produk</label><input id="pfName" required>
        <label>Kategori</label><select id="pfCat"><option value="">- Pilih -</option>${cats.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
        <label>Deskripsi</label><textarea id="pfDesc"></textarea>
        <label>Harga</label><input id="pfPrice" type="number" min="0" required>
        <label>Stok</label><input id="pfStock" type="number" min="0" required>
        <label>URL Gambar</label><input id="pfImg">
        <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="pfActive" checked style="width:auto"> Aktif</label>
        <div style="margin-top:12px"><button class="btn btn-green" type="submit">Simpan</button></div>
        <p class="err" id="pfError"></p>
      </form></div>
    <div class="panel"><div class="tablewrap"><table class="table"><tr><th>Nama</th><th>Kategori</th><th>Harga</th><th>Stok</th><th>Aktif</th><th>Aksi</th></tr>
    ${rows.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.category_name || '-')}</td><td>${rupiah(p.price)}</td><td>${p.stock}</td><td>${p.is_active ? 'Ya' : 'Tidak'}</td>
      <td><button class="btn btn-sm" onclick='editProduct(${JSON.stringify(p).replace(/'/g, "&#39;")})'>Ubah</button>
      <button class="btn btn-sm btn-danger" onclick="deleteProduct(${p.id})">Hapus</button></td></tr>`).join('')}
    </table></div></div>`;
  $('#btnAddProduct').addEventListener('click', () => { $('#productFormPanel').classList.remove('hidden'); $('#pfTitle').textContent = 'Tambah Produk'; $('#productForm').reset(); $('#pfId').value = ''; $('#pfActive').checked = true; });
  $('#productForm').addEventListener('submit', async e => {
    e.preventDefault();
    const body = { name: $('#pfName').value, category_id: $('#pfCat').value || null, description: $('#pfDesc').value,
      price: $('#pfPrice').value, stock: $('#pfStock').value, image_url: $('#pfImg').value, is_active: $('#pfActive').checked };
    try {
      const id = $('#pfId').value;
      if (id) await api('/api/products/' + id, { method: 'PUT', body });
      else await api('/api/products', { method: 'POST', body });
      showView('products');
    } catch (err) { $('#pfError').textContent = err.message; }
  });
}
function editProduct(p) {
  $('#productFormPanel').classList.remove('hidden'); $('#pfTitle').textContent = 'Ubah Produk';
  $('#pfId').value = p.id; $('#pfName').value = p.name; $('#pfCat').value = p.category_id || '';
  $('#pfDesc').value = p.description || ''; $('#pfPrice').value = p.price; $('#pfStock').value = p.stock;
  $('#pfImg').value = p.image_url || ''; $('#pfActive').checked = !!p.is_active;
}
async function deleteProduct(id) {
  if (!confirm('Hapus produk ini?')) return;
  await api('/api/products/' + id, { method: 'DELETE' });
  showView('products');
}

// ---------------- CRUD Kategori ----------------
async function viewCategories(main) {
  const rows = await api('/api/categories');
  const canWrite = me.permissions.includes('categories.create');
  main.innerHTML = `<h1>Pengelolaan Kategori</h1><p class="sub">Daftar kategori produk.</p>
    ${canWrite ? `<div class="panel"><h2>Tambah Kategori</h2><form id="catForm" class="form">
      <label>Nama Kategori</label><input id="cfName" required>
      <label>Deskripsi</label><textarea id="cfDesc"></textarea>
      <div style="margin-top:12px"><button class="btn btn-green" type="submit">Simpan</button></div>
      <p class="err" id="cfError"></p></form></div>` : ''}
    <div class="panel"><div class="tablewrap"><table class="table"><tr><th>Nama</th><th>Slug</th><th>Deskripsi</th>${canWrite ? '<th>Aksi</th>' : ''}</tr>
    ${rows.map(c => `<tr><td>${esc(c.name)}</td><td class="mono">${esc(c.slug)}</td><td>${esc(c.description || '')}</td>
      ${canWrite ? `<td><button class="btn btn-sm btn-danger" onclick="deleteCategory(${c.id})">Hapus</button></td>` : ''}</tr>`).join('')}
    </table></div></div>`;
  if (canWrite) $('#catForm').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      await api('/api/categories', { method: 'POST', body: { name: $('#cfName').value, description: $('#cfDesc').value } });
      showView('categories');
    } catch (err) { $('#cfError').textContent = err.message; }
  });
}
async function deleteCategory(id) {
  if (!confirm('Hapus kategori ini?')) return;
  await api('/api/categories/' + id, { method: 'DELETE' });
  showView('categories');
}

// ---------------- CRUD Pengguna ----------------
async function viewUsers(main) {
  const rows = await api('/api/users');
  main.innerHTML = `<h1>Pengelolaan Pengguna</h1><p class="sub">Pengguna beserta role-nya (RBAC).</p>
    <div class="toolbar"><span></span><button class="btn btn-dark" id="btnAddUser">+ Tambah Pengguna</button></div>
    <div class="panel hidden" id="userFormPanel"><h2>Tambah Pengguna</h2>
      <form id="userForm" class="form">
        <label>Nama</label><input id="ufName" required>
        <label>Email</label><input id="ufEmail" type="email" required>
        <label>Password</label><input id="ufPass" type="password" required>
        <label>Role</label><select id="ufRole"><option>customer</option><option>seller</option><option>admin</option></select>
        <div style="margin-top:12px"><button class="btn btn-green" type="submit">Simpan</button></div>
        <p class="err" id="ufError"></p></form></div>
    <div class="panel"><div class="tablewrap"><table class="table"><tr><th>Nama</th><th>Email</th><th>Role</th><th>Aktif</th><th>Aksi</th></tr>
    ${rows.map(u => `<tr><td>${esc(u.name)}</td><td class="mono">${esc(u.email)}</td><td>${esc(u.roles || '')}</td><td>${u.is_active ? 'Ya' : 'Tidak'}</td>
      <td><button class="btn btn-sm btn-danger" onclick="deleteUser(${u.id})">Hapus</button></td></tr>`).join('')}
    </table></div></div>`;
  $('#btnAddUser').addEventListener('click', () => $('#userFormPanel').classList.remove('hidden'));
  $('#userForm').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      await api('/api/users', { method: 'POST', body: { name: $('#ufName').value, email: $('#ufEmail').value, password: $('#ufPass').value, role: $('#ufRole').value } });
      showView('users');
    } catch (err) { $('#ufError').textContent = err.message; }
  });
}
async function deleteUser(id) {
  if (!confirm('Hapus pengguna ini?')) return;
  try { await api('/api/users/' + id, { method: 'DELETE' }); showView('users'); }
  catch (e) { alert(e.message); }
}

// ---------------- CRUD Promo ----------------
async function viewPromos(main) {
  const rows = await api('/api/promos');
  const canWrite = me.permissions.includes('promos.create');
  main.innerHTML = `<h1>Pengelolaan Promo</h1><p class="sub">Voucher / promo yang berlaku.</p>
    ${canWrite ? `<div class="toolbar"><span></span><button class="btn btn-dark" id="btnAddPromo">+ Tambah Promo</button></div>
    <div class="panel hidden" id="promoFormPanel"><h2>Tambah Promo</h2><form id="promoForm" class="form">
      <label>Kode</label><input id="prCode" required>
      <label>Nama</label><input id="prName" required>
      <label>Deskripsi</label><textarea id="prDesc"></textarea>
      <label>Tipe</label><select id="prType"><option value="percentage">Persentase (%)</option><option value="fixed">Nominal (Rp)</option></select>
      <label>Nilai Potongan</label><input id="prValue" type="number" min="0" required>
      <label>Minimal Belanja</label><input id="prMin" type="number" min="0" value="0">
      <label>Maksimal Potongan (kosongkan bila tanpa batas)</label><input id="prMax" type="number" min="0">
      <div style="margin-top:12px"><button class="btn btn-green" type="submit">Simpan</button></div>
      <p class="err" id="prError"></p></form></div>` : ''}
    <div class="panel"><div class="tablewrap"><table class="table"><tr><th>Kode</th><th>Nama</th><th>Potongan</th><th>Min. Belanja</th><th>Aktif</th>${canWrite ? '<th>Aksi</th>' : ''}</tr>
    ${rows.map(p => `<tr><td class="mono">${esc(p.code)}</td><td>${esc(p.name)}</td>
      <td>${p.discount_type === 'percentage' ? p.discount_value + '%' : rupiah(p.discount_value)}</td>
      <td>${rupiah(p.min_purchase)}</td><td>${p.is_active ? 'Ya' : 'Tidak'}</td>
      ${canWrite ? `<td><button class="btn btn-sm btn-danger" onclick="deletePromo(${p.id})">Hapus</button></td>` : ''}</tr>`).join('')}
    </table></div></div>`;
  if (canWrite) {
    $('#btnAddPromo').addEventListener('click', () => $('#promoFormPanel').classList.remove('hidden'));
    $('#promoForm').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        await api('/api/promos', { method: 'POST', body: { code: $('#prCode').value, name: $('#prName').value, description: $('#prDesc').value,
          discount_type: $('#prType').value, discount_value: $('#prValue').value, min_purchase: $('#prMin').value,
          max_discount: $('#prMax').value || null } });
        showView('promos');
      } catch (err) { $('#prError').textContent = err.message; }
    });
  }
}
async function deletePromo(id) {
  if (!confirm('Hapus promo ini?')) return;
  await api('/api/promos/' + id, { method: 'DELETE' });
  showView('promos');
}

// ---------------- Laporan ----------------
async function viewReports(main) {
  main.innerHTML = `<h1>Laporan Penjualan</h1><p class="sub">Rekap penjualan berdasarkan rentang tanggal.</p>
    <div class="panel"><form id="repForm" class="searchbar">
      <input type="date" id="repFrom" value="2026-01-01"><input type="date" id="repTo" value="2026-12-31">
      <button class="btn btn-dark" type="submit">Filter</button></form>
    <div id="repResult"></div></div>`;
  const load = async () => {
    const r = await api(`/api/reports?from=${$('#repFrom').value}&to=${$('#repTo').value}`);
    $('#repResult').innerHTML = `<p>Total penjualan: <b>${rupiah(r.totalPenjualan)}</b> dari ${r.jumlahPesanan} pesanan.</p>
      <h3 style="margin-top:14px">Produk Terlaris</h3>
      <div class="tablewrap"><table class="table"><tr><th>Produk</th><th>Terjual</th><th>Omzet</th></tr>
      ${r.produkTerlaris.map(t => `<tr><td>${esc(t.product_name)}</td><td>${t.terjual}</td><td>${rupiah(t.omzet)}</td></tr>`).join('')}</table></div>`;
  };
  $('#repForm').addEventListener('submit', e => { e.preventDefault(); load(); });
  load();
}

// ---------------- Mulai ----------------
(async function init() {
  loadCatalog();
  try { await api('/api/auth/me'); await enterApp(); } catch (e) { /* belum login */ }
})();

const express = require('express');
const crypto = require('crypto');
const pool = require('../db');
const { requireAuth, requirePermission } = require('../auth');
const router = express.Router();

function scope(req) {
  // admin: semua pesanan; seller: pesanan yang memuat produknya; customer: miliknya
  if (req.user.roles.includes('admin')) return { where: '', params: [] };
  if (req.user.roles.includes('seller')) {
    return { where: 'WHERE o.id IN (SELECT order_id FROM order_items WHERE seller_id = ?)', params: [req.user.id] };
  }
  return { where: 'WHERE o.customer_id = ?', params: [req.user.id] };
}

// READ list
router.get('/', requireAuth, requirePermission('orders.view'), async (req, res) => {
  const s = scope(req);
  const [rows] = await pool.query(
    `SELECT o.*, u.name AS customer_name FROM orders o JOIN users u ON u.id = o.customer_id ${s.where} ORDER BY o.id DESC`,
    s.params);
  res.json(rows);
});

// READ detail
router.get('/:id', requireAuth, requirePermission('orders.view'), async (req, res) => {
  const s = scope(req);
  const where = s.where ? s.where + ' AND o.id = ?' : 'WHERE o.id = ?';
  const [rows] = await pool.query(
    `SELECT o.*, u.name AS customer_name FROM orders o JOIN users u ON u.id = o.customer_id ${where}`,
    [...s.params, req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Pesanan tidak ditemukan' });
  const order = rows[0];
  const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
  const [payments] = await pool.query('SELECT * FROM payments WHERE order_id = ?', [order.id]);
  const [shipments] = await pool.query('SELECT * FROM shipments WHERE order_id = ?', [order.id]);
  res.json({ ...order, items, payment: payments[0] || null, shipment: shipments[0] || null });
});

// CREATE — checkout dari keranjang (transaksi database, stok berkurang, promo dihitung)
router.post('/checkout', requireAuth, requirePermission('orders.create'), async (req, res) => {
  const { shipping_address, payment_method, courier, promo_code, notes } = req.body || {};
  if (!shipping_address) return res.status(400).json({ error: 'Alamat pengiriman wajib diisi' });
  const conn = await pool.getConnection();
  try {
    const [cartRows] = await conn.query('SELECT id FROM carts WHERE user_id = ?', [req.user.id]);
    if (!cartRows.length) return res.status(400).json({ error: 'Keranjang kosong' });
    const cartId = cartRows[0].id;
    const [items] = await conn.query(
      `SELECT ci.*, p.name, p.seller_id, p.stock FROM cart_items ci JOIN products p ON p.id = ci.product_id WHERE ci.cart_id = ?`, [cartId]);
    if (!items.length) return res.status(400).json({ error: 'Keranjang kosong' });
    const total = items.reduce((s, i) => s + Number(i.price) * i.quantity, 0);

    let discount = 0, promoId = null;
    const code = (promo_code || '').trim();
    if (code) {
      const [ps] = await conn.query(
        `SELECT * FROM promos WHERE code = ? AND is_active = 1
         AND (starts_at IS NULL OR starts_at <= CURDATE()) AND (ends_at IS NULL OR ends_at >= CURDATE())`, [code]);
      if (ps.length && total >= Number(ps[0].min_purchase)) {
        const promo = ps[0];
        discount = promo.discount_type === 'percentage' ? total * Number(promo.discount_value) / 100 : Number(promo.discount_value);
        if (Number(promo.max_discount) > 0) discount = Math.min(discount, Number(promo.max_discount));
        promoId = promo.id;
      }
    }
    const shipping = 10000;
    const grand = total - discount + shipping;
    const orderNo = 'INV-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();

    await conn.beginTransaction();
    const [o] = await conn.query(
      `INSERT INTO orders (customer_id, promo_id, order_number, total_amount, discount_amount, shipping_cost, grand_total, status, payment_status, shipping_address, notes)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [req.user.id, promoId, orderNo, total, discount, shipping, grand, 'pending', 'unpaid', shipping_address, notes || null]);
    const oid = o.insertId;
    for (const i of items) {
      await conn.query(
        'INSERT INTO order_items (order_id, product_id, seller_id, product_name, price, quantity, subtotal) VALUES (?,?,?,?,?,?,?)',
        [oid, i.product_id, i.seller_id, i.name, i.price, i.quantity, Number(i.price) * i.quantity]);
      await conn.query('UPDATE products SET stock = stock - ? WHERE id = ?', [i.quantity, i.product_id]);
    }
    await conn.query('INSERT INTO payments (order_id, method, amount, status) VALUES (?,?,?,?)',
      [oid, payment_method || 'transfer', grand, 'pending']);
    await conn.query('INSERT INTO shipments (order_id, courier, status) VALUES (?,?,?)',
      [oid, courier || 'JNE', 'pending']);
    await conn.query('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
    await conn.commit();
    res.status(201).json({ id: oid, order_number: orderNo, grand_total: grand, message: 'Pesanan ' + orderNo + ' berhasil dibuat' });
  } catch (e) {
    await conn.rollback();
    res.status(500).json({ error: 'Checkout gagal: ' + e.message });
  } finally { conn.release(); }
});

// UPDATE status pesanan / pembayaran / pengiriman
router.post('/:id/status', requireAuth, requirePermission('orders.update_status'), async (req, res) => {
  const { status, payment_status, shipment_status } = req.body || {};
  if (status) await pool.query('UPDATE orders SET status = ? WHERE id = ?', [status, req.params.id]);
  if (payment_status) await pool.query('UPDATE orders SET payment_status = ? WHERE id = ?', [payment_status, req.params.id]);
  if (shipment_status) await pool.query('UPDATE shipments SET status = ? WHERE order_id = ?', [shipment_status, req.params.id]);
  res.json({ message: 'Status pesanan diperbarui' });
});

// DELETE
router.delete('/:id', requireAuth, requirePermission('orders.delete'), async (req, res) => {
  const [r] = await pool.query('DELETE FROM orders WHERE id = ?', [req.params.id]);
  if (!r.affectedRows) return res.status(404).json({ error: 'Pesanan tidak ditemukan' });
  res.json({ message: 'Pesanan dihapus' });
});

module.exports = router;

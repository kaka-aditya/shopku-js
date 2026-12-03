const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth');
const router = express.Router();

async function getOrCreateCart(userId) {
  const [rows] = await pool.query('SELECT id FROM carts WHERE user_id = ?', [userId]);
  if (rows.length) return rows[0].id;
  const [r] = await pool.query('INSERT INTO carts (user_id) VALUES (?)', [userId]);
  return r.insertId;
}

router.get('/', requireAuth, async (req, res) => {
  const cartId = await getOrCreateCart(req.user.id);
  const [items] = await pool.query(
    `SELECT ci.*, p.name, p.stock FROM cart_items ci
     JOIN products p ON p.id = ci.product_id WHERE ci.cart_id = ?`, [cartId]);
  const total = items.reduce((s, i) => s + Number(i.price) * i.quantity, 0);
  res.json({ cart_id: cartId, items, total });
});

router.post('/add', requireAuth, async (req, res) => {
  const { product_id, quantity } = req.body || {};
  const qty = Math.max(1, parseInt(quantity || '1', 10));
  const [p] = await pool.query('SELECT * FROM products WHERE id = ? AND is_active = 1', [product_id]);
  if (!p.length) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  const cartId = await getOrCreateCart(req.user.id);
  const [ex] = await pool.query('SELECT * FROM cart_items WHERE cart_id = ? AND product_id = ?', [cartId, product_id]);
  if (ex.length) {
    await pool.query('UPDATE cart_items SET quantity = quantity + ? WHERE id = ?', [qty, ex[0].id]);
  } else {
    await pool.query('INSERT INTO cart_items (cart_id, product_id, quantity, price) VALUES (?,?,?,?)',
      [cartId, product_id, qty, p[0].price]);
  }
  res.json({ message: 'Ditambahkan ke keranjang' });
});

router.post('/update', requireAuth, async (req, res) => {
  const { item_id, quantity } = req.body || {};
  const cartId = await getOrCreateCart(req.user.id);
  await pool.query('UPDATE cart_items SET quantity = ? WHERE id = ? AND cart_id = ?',
    [Math.max(1, parseInt(quantity || '1', 10)), item_id, cartId]);
  res.json({ message: 'Keranjang diperbarui' });
});

router.post('/remove', requireAuth, async (req, res) => {
  const { item_id } = req.body || {};
  const cartId = await getOrCreateCart(req.user.id);
  await pool.query('DELETE FROM cart_items WHERE id = ? AND cart_id = ?', [item_id, cartId]);
  res.json({ message: 'Item dihapus dari keranjang' });
});

module.exports = router;

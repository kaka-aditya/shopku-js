const express = require('express');
const pool = require('../db');
const { requireAuth, requirePermission } = require('../auth');
const router = express.Router();

function slugify(text) {
  return text.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') + '-' + Date.now().toString(36);
}

// READ — seller hanya melihat produk miliknya, admin melihat semua.
router.get('/', requireAuth, requirePermission('products.view'), async (req, res) => {
  let sql = `SELECT p.*, c.name AS category_name FROM products p
             LEFT JOIN categories c ON c.id = p.category_id`;
  const params = [];
  if (req.user.roles.includes('seller') && !req.user.roles.includes('admin')) {
    sql += ' WHERE p.seller_id = ?'; params.push(req.user.id);
  }
  sql += ' ORDER BY p.id DESC';
  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

// CREATE
router.post('/', requireAuth, requirePermission('products.create'), async (req, res) => {
  const { name, category_id, description, price, stock, image_url, is_active } = req.body || {};
  if (!name || price === undefined || stock === undefined) return res.status(400).json({ error: 'Nama, harga, dan stok wajib diisi' });
  const [r] = await pool.query(
    `INSERT INTO products (seller_id, category_id, name, slug, description, price, stock, image_url, is_active)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [req.user.id, category_id || null, name, slugify(name), description || null, price, stock, image_url || null, is_active === false ? 0 : 1]);
  res.status(201).json({ id: r.insertId, message: 'Produk ditambahkan' });
});

// UPDATE — seller hanya boleh mengubah produk miliknya.
router.put('/:id', requireAuth, requirePermission('products.edit'), async (req, res) => {
  const { name, category_id, description, price, stock, image_url, is_active } = req.body || {};
  let sql = `UPDATE products SET name=?, category_id=?, description=?, price=?, stock=?, image_url=?, is_active=? WHERE id=?`;
  const params = [name, category_id || null, description || null, price, stock, image_url || null, is_active === false ? 0 : 1, req.params.id];
  if (req.user.roles.includes('seller') && !req.user.roles.includes('admin')) { sql += ' AND seller_id=?'; params.push(req.user.id); }
  const [r] = await pool.query(sql, params);
  if (!r.affectedRows) return res.status(404).json({ error: 'Produk tidak ditemukan / bukan milik Anda' });
  res.json({ message: 'Produk diperbarui' });
});

// DELETE — seller hanya boleh menghapus produk miliknya.
router.delete('/:id', requireAuth, requirePermission('products.delete'), async (req, res) => {
  let sql = 'DELETE FROM products WHERE id=?';
  const params = [req.params.id];
  if (req.user.roles.includes('seller') && !req.user.roles.includes('admin')) { sql += ' AND seller_id=?'; params.push(req.user.id); }
  const [r] = await pool.query(sql, params);
  if (!r.affectedRows) return res.status(404).json({ error: 'Produk tidak ditemukan / bukan milik Anda' });
  res.json({ message: 'Produk dihapus' });
});

module.exports = router;

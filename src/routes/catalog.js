const express = require('express');
const pool = require('../db');
const router = express.Router();

// Katalog publik (tanpa login): daftar produk aktif + kategori.
router.get('/', async (req, res) => {
  const q = (req.query.q || '').trim();
  const cat = parseInt(req.query.category_id || '0', 10);
  let sql = `SELECT p.*, c.name AS category_name, u.name AS seller_name
             FROM products p
             LEFT JOIN categories c ON c.id = p.category_id
             JOIN users u ON u.id = p.seller_id
             WHERE p.is_active = 1`;
  const params = [];
  if (q) { sql += ' AND p.name LIKE ?'; params.push('%' + q + '%'); }
  if (cat) { sql += ' AND p.category_id = ?'; params.push(cat); }
  sql += ' ORDER BY p.id DESC';
  const [products] = await pool.query(sql, params);
  const [categories] = await pool.query('SELECT * FROM categories ORDER BY name');
  res.json({ products, categories });
});

module.exports = router;

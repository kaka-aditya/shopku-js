const express = require('express');
const pool = require('../db');
const { requireAuth, requirePermission } = require('../auth');
const router = express.Router();

router.get('/', requireAuth, requirePermission('promos.view'), async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM promos ORDER BY id DESC');
  res.json(rows);
});

router.post('/', requireAuth, requirePermission('promos.create'), async (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ error: 'Kode dan nama promo wajib diisi' });
  const [r] = await pool.query(
    `INSERT INTO promos (code, name, description, discount_type, discount_value, min_purchase, max_discount, starts_at, ends_at, is_active)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [b.code, b.name, b.description || null, b.discount_type || 'percentage', b.discount_value || 0,
     b.min_purchase || 0, b.max_discount || null, b.starts_at || null, b.ends_at || null, b.is_active === false ? 0 : 1]);
  res.status(201).json({ id: r.insertId, message: 'Promo ditambahkan' });
});

router.put('/:id', requireAuth, requirePermission('promos.edit'), async (req, res) => {
  const b = req.body || {};
  const [r] = await pool.query(
    `UPDATE promos SET code=?, name=?, description=?, discount_type=?, discount_value=?, min_purchase=?, max_discount=?, starts_at=?, ends_at=?, is_active=? WHERE id=?`,
    [b.code, b.name, b.description || null, b.discount_type || 'percentage', b.discount_value || 0,
     b.min_purchase || 0, b.max_discount || null, b.starts_at || null, b.ends_at || null, b.is_active === false ? 0 : 1, req.params.id]);
  if (!r.affectedRows) return res.status(404).json({ error: 'Promo tidak ditemukan' });
  res.json({ message: 'Promo diperbarui' });
});

router.delete('/:id', requireAuth, requirePermission('promos.delete'), async (req, res) => {
  const [r] = await pool.query('DELETE FROM promos WHERE id=?', [req.params.id]);
  if (!r.affectedRows) return res.status(404).json({ error: 'Promo tidak ditemukan' });
  res.json({ message: 'Promo dihapus' });
});

module.exports = router;

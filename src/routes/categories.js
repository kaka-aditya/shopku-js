const express = require('express');
const pool = require('../db');
const { requireAuth, requirePermission } = require('../auth');
const router = express.Router();

function slugify(text) {
  return text.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

router.get('/', requireAuth, requirePermission('categories.view'), async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM categories ORDER BY id');
  res.json(rows);
});

router.post('/', requireAuth, requirePermission('categories.create'), async (req, res) => {
  const { name, description } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Nama kategori wajib diisi' });
  const [r] = await pool.query('INSERT INTO categories (name, slug, description) VALUES (?,?,?)',
    [name, slugify(name), description || null]);
  res.status(201).json({ id: r.insertId, message: 'Kategori ditambahkan' });
});

router.put('/:id', requireAuth, requirePermission('categories.edit'), async (req, res) => {
  const { name, description } = req.body || {};
  const [r] = await pool.query('UPDATE categories SET name=?, slug=?, description=? WHERE id=?',
    [name, slugify(name), description || null, req.params.id]);
  if (!r.affectedRows) return res.status(404).json({ error: 'Kategori tidak ditemukan' });
  res.json({ message: 'Kategori diperbarui' });
});

router.delete('/:id', requireAuth, requirePermission('categories.delete'), async (req, res) => {
  const [r] = await pool.query('DELETE FROM categories WHERE id=?', [req.params.id]);
  if (!r.affectedRows) return res.status(404).json({ error: 'Kategori tidak ditemukan' });
  res.json({ message: 'Kategori dihapus' });
});

module.exports = router;

const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { requireAuth, requirePermission } = require('../auth');
const router = express.Router();

router.get('/', requireAuth, requirePermission('users.view'), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.id, u.name, u.email, u.phone, u.address, u.is_active, u.created_at,
            GROUP_CONCAT(r.name) AS roles
     FROM users u
     LEFT JOIN user_has_roles uhr ON uhr.user_id = u.id
     LEFT JOIN roles r ON r.id = uhr.role_id
     GROUP BY u.id ORDER BY u.id`);
  res.json(rows);
});

router.post('/', requireAuth, requirePermission('users.create'), async (req, res) => {
  const { name, email, password, phone, address, role } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Nama, email, dan password wajib diisi' });
  const [exist] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  if (exist.length) return res.status(409).json({ error: 'Email sudah dipakai' });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.query(
      'INSERT INTO users (name, email, password, phone, address, is_active) VALUES (?,?,?,?,?,1)',
      [name, email, bcrypt.hashSync(password, 10), phone || null, address || null]);
    const [roleRows] = await conn.query('SELECT id FROM roles WHERE name = ?', [role || 'customer']);
    if (!roleRows.length) throw new Error('Role tidak dikenal');
    await conn.query('INSERT INTO user_has_roles (user_id, role_id) VALUES (?,?)', [r.insertId, roleRows[0].id]);
    await conn.commit();
    res.status(201).json({ id: r.insertId, message: 'Pengguna ditambahkan' });
  } catch (e) {
    await conn.rollback();
    res.status(500).json({ error: 'Gagal menambah pengguna: ' + e.message });
  } finally { conn.release(); }
});

router.put('/:id', requireAuth, requirePermission('users.edit'), async (req, res) => {
  const { name, email, password, phone, address, is_active, role } = req.body || {};
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (password) {
      await conn.query('UPDATE users SET name=?, email=?, password=?, phone=?, address=?, is_active=? WHERE id=?',
        [name, email, bcrypt.hashSync(password, 10), phone || null, address || null, is_active === false ? 0 : 1, req.params.id]);
    } else {
      await conn.query('UPDATE users SET name=?, email=?, phone=?, address=?, is_active=? WHERE id=?',
        [name, email, phone || null, address || null, is_active === false ? 0 : 1, req.params.id]);
    }
    if (role) {
      const [roleRows] = await conn.query('SELECT id FROM roles WHERE name = ?', [role]);
      if (roleRows.length) {
        await conn.query('DELETE FROM user_has_roles WHERE user_id = ?', [req.params.id]);
        await conn.query('INSERT INTO user_has_roles (user_id, role_id) VALUES (?,?)', [req.params.id, roleRows[0].id]);
      }
    }
    await conn.commit();
    res.json({ message: 'Pengguna diperbarui' });
  } catch (e) {
    await conn.rollback();
    res.status(500).json({ error: 'Gagal memperbarui pengguna: ' + e.message });
  } finally { conn.release(); }
});

router.delete('/:id', requireAuth, requirePermission('users.delete'), async (req, res) => {
  if (parseInt(req.params.id, 10) === req.user.id) return res.status(400).json({ error: 'Tidak bisa menghapus akun sendiri' });
  const [r] = await pool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
  if (!r.affectedRows) return res.status(404).json({ error: 'Pengguna tidak ditemukan' });
  res.json({ message: 'Pengguna dihapus' });
});

module.exports = router;

const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { requireAuth, signToken, getUserRoles, getUserPermissions } = require('../auth');

const router = express.Router();

// Hash di database dibuat dengan password_hash() (bcrypt $2y$).
// bcryptjs memakai awalan $2b$, jadi samakan dulu sebelum compare.
function verifyPassword(plain, hash) {
  const normalized = hash.startsWith('$2y$') ? '$2b$' + hash.slice(4) : hash;
  return bcrypt.compareSync(plain, normalized);
}

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email dan password wajib diisi' });
  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
  if (!rows.length) return res.status(401).json({ error: 'Email atau password salah' });
  const user = rows[0];
  if (!user.is_active) return res.status(403).json({ error: 'Akun tidak aktif' });
  if (!verifyPassword(password, user.password)) return res.status(401).json({ error: 'Email atau password salah' });
  const token = signToken(user);
  res.cookie('shopku_token', token, { httpOnly: true, sameSite: 'lax', maxAge: 24 * 3600 * 1000 });
  const roles = await getUserRoles(user.id);
  res.json({ id: user.id, name: user.name, email: user.email, roles });
});

router.post('/register', async (req, res) => {
  const { name, email, password, phone, address } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Nama, email, dan password wajib diisi' });
  const [exist] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  if (exist.length) return res.status(409).json({ error: 'Email sudah terdaftar' });
  const hash = bcrypt.hashSync(password, 10);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.query(
      'INSERT INTO users (name, email, password, phone, address, is_active) VALUES (?,?,?,?,?,1)',
      [name, email, hash, phone || null, address || null]);
    const [roleRows] = await conn.query("SELECT id FROM roles WHERE name = 'customer'");
    await conn.query('INSERT INTO user_has_roles (user_id, role_id) VALUES (?,?)', [r.insertId, roleRows[0].id]);
    await conn.commit();
    res.status(201).json({ id: r.insertId, message: 'Registrasi berhasil, silakan login' });
  } catch (e) {
    await conn.rollback();
    res.status(500).json({ error: 'Registrasi gagal: ' + e.message });
  } finally { conn.release(); }
});

router.post('/logout', (req, res) => {
  res.clearCookie('shopku_token');
  res.json({ message: 'Logout berhasil' });
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ id: req.user.id, name: req.user.name, email: req.user.email, phone: req.user.phone, address: req.user.address, roles: req.user.roles, permissions: req.user.permissions });
});

module.exports = router;

// Autentikasi (JWT di cookie httpOnly) dan RBAC dari database.
// Permission user diambil dengan JOIN:
// user_has_roles -> role_has_permissions -> permissions,
// sama seperti versi sebelumnya, hanya bahasanya JavaScript.
const jwt = require('jsonwebtoken');
const pool = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'shopku-secret-ganti-di-env';

async function getUserRoles(userId) {
  const [rows] = await pool.query(
    `SELECT r.name FROM roles r
     JOIN user_has_roles uhr ON uhr.role_id = r.id
     WHERE uhr.user_id = ?`, [userId]);
  return rows.map(r => r.name);
}

async function getUserPermissions(userId) {
  const [rows] = await pool.query(
    `SELECT DISTINCT p.name FROM permissions p
     JOIN role_has_permissions rhp ON rhp.permission_id = p.id
     JOIN user_has_roles uhr ON uhr.role_id = rhp.role_id
     WHERE uhr.user_id = ?`, [userId]);
  return rows.map(r => r.name);
}

// Middleware: wajib login. Mengisi req.user {id, name, email, roles, permissions}
async function requireAuth(req, res, next) {
  try {
    const token = req.cookies && req.cookies.shopku_token;
    if (!token) return res.status(401).json({ error: 'Belum login' });
    const payload = jwt.verify(token, JWT_SECRET);
    const [rows] = await pool.query(
      'SELECT id, name, email, phone, address, is_active FROM users WHERE id = ?', [payload.id]);
    if (!rows.length || !rows[0].is_active) return res.status(401).json({ error: 'Akun tidak aktif' });
    const user = rows[0];
    user.roles = await getUserRoles(user.id);
    user.permissions = await getUserPermissions(user.id);
    req.user = user;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Sesi tidak valid, silakan login lagi' });
  }
}

// Middleware RBAC: halaman/API hanya boleh dibuka bila user punya permission.
function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Belum login' });
    if (!req.user.permissions.includes(permission)) {
      return res.status(403).json({ error: `Akses ditolak: butuh permission ${permission}` });
    }
    next();
  };
}

function signToken(user) {
  return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '1d' });
}

module.exports = { requireAuth, requirePermission, getUserRoles, getUserPermissions, signToken };

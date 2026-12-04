// Aplikasi Express ShopKu — Sistem Informasi Penjualan Online.
// Frontend statis dilayani dari folder /public, API di /api/*.
const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/catalog', require('./routes/catalog'));
app.use('/api/products', require('./routes/products'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/cart', require('./routes/cart'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/users', require('./routes/users'));
app.use('/api/promos', require('./routes/promos'));
app.use('/api', require('./routes/dashboard')); // /api/dashboard dan /api/reports

// Route setup satu kali: aktif hanya bila env SETUP_TOKEN diisi. Dipakai untuk
// import shopku_database.sql ke MySQL cloud, lalu route ini dihapus.
if (process.env.SETUP_TOKEN) {
  app.get('/api/__setup-db', async (req, res) => {
    if (req.query.token !== process.env.SETUP_TOKEN) {
      return res.status(403).json({ ok: false, error: 'token salah' });
    }
    try {
      const mysql = require('mysql2/promise');
      const conn = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: parseInt(process.env.DB_PORT || '3306', 10),
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
        multipleStatements: true,
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
      });
      await conn.query(require('./setupSql'));
      await conn.end();
      res.json({ ok: true, message: 'Database berhasil diimpor' });
    } catch (e) {
      res.status(500).json({ ok: false, error: e.message });
    }
  });
}

app.use(express.static(path.join(__dirname, '..', 'public')));

// Penanganan error API
app.use('/api', (err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Terjadi kesalahan server: ' + err.message });
});

module.exports = app;

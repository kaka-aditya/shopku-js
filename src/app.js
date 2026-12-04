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

app.use(express.static(path.join(__dirname, '..', 'public')));

// Penanganan error API
app.use('/api', (err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Terjadi kesalahan server: ' + err.message });
});

module.exports = app;

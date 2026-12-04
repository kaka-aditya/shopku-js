// Koneksi MySQL memakai pool (mysql2/promise).
// Kredensial dibaca dari environment variable agar aman di Vercel:
// DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASS.
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  database: process.env.DB_NAME || 'shopku_db',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  waitForConnections: true,
  connectionLimit: 5,
  charset: 'utf8mb4',
});

module.exports = pool;

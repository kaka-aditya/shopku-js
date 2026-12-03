const express = require('express');
const pool = require('../db');
const { requireAuth, requirePermission } = require('../auth');
const router = express.Router();

// Dashboard — isi ringkasan menyesuaikan role (RBAC + cakupan data):
// admin: seluruh toko; seller: tokonya sendiri; customer: belanjanya sendiri.
router.get('/dashboard', requireAuth, requirePermission('dashboard.view'), async (req, res) => {
  const u = req.user;
  const isAdmin = u.roles.includes('admin');
  const isSeller = !isAdmin && u.roles.includes('seller');
  let stats, recentOrders, topProducts = [], lowStock = [];

  if (isAdmin) {
    const [[p]] = await pool.query('SELECT COUNT(*) AS c FROM products');
    const [[o]] = await pool.query('SELECT COUNT(*) AS c FROM orders');
    const [[us]] = await pool.query('SELECT COUNT(*) AS c FROM users');
    const [[s]] = await pool.query("SELECT COALESCE(SUM(grand_total),0) AS t FROM orders WHERE status <> 'cancelled'");
    stats = { totalProduk: p.c, totalPesanan: o.c, totalPengguna: us.c, totalPenjualan: Number(s.t) };
    [recentOrders] = await pool.query(
      `SELECT o.*, u.name AS customer_name FROM orders o JOIN users u ON u.id = o.customer_id ORDER BY o.id DESC LIMIT 6`);
    [topProducts] = await pool.query(
      `SELECT product_name, SUM(quantity) AS terjual, SUM(subtotal) AS omzet FROM order_items GROUP BY product_name ORDER BY terjual DESC LIMIT 5`);
    [lowStock] = await pool.query('SELECT name, stock FROM products WHERE stock <= 30 ORDER BY stock ASC LIMIT 5');
  } else if (isSeller) {
    const [[p]] = await pool.query('SELECT COUNT(*) AS c FROM products WHERE seller_id = ?', [u.id]);
    const [[o]] = await pool.query('SELECT COUNT(DISTINCT order_id) AS c FROM order_items WHERE seller_id = ?', [u.id]);
    const [[s]] = await pool.query('SELECT COALESCE(SUM(subtotal),0) AS t FROM order_items WHERE seller_id = ?', [u.id]);
    const [[proc]] = await pool.query(
      `SELECT COUNT(DISTINCT o.id) AS c FROM orders o JOIN order_items oi ON oi.order_id = o.id
       WHERE oi.seller_id = ? AND o.status = 'pending'`, [u.id]);
    stats = { produkSaya: p.c, pesananMasuk: o.c, pendapatanToko: Number(s.t), perluDiproses: proc.c };
    [recentOrders] = await pool.query(
      `SELECT o.*, u.name AS customer_name FROM orders o JOIN users u ON u.id = o.customer_id
       WHERE o.id IN (SELECT order_id FROM order_items WHERE seller_id = ?) ORDER BY o.id DESC LIMIT 6`, [u.id]);
    [topProducts] = await pool.query(
      `SELECT product_name, SUM(quantity) AS terjual, SUM(subtotal) AS omzet FROM order_items WHERE seller_id = ? GROUP BY product_name ORDER BY terjual DESC LIMIT 5`, [u.id]);
    [lowStock] = await pool.query('SELECT name, stock FROM products WHERE seller_id = ? AND stock <= 30 ORDER BY stock ASC LIMIT 5', [u.id]);
  } else {
    // customer
    const [[o]] = await pool.query('SELECT COUNT(*) AS c FROM orders WHERE customer_id = ?', [u.id]);
    const [[on]] = await pool.query(
      "SELECT COUNT(*) AS c FROM orders WHERE customer_id = ? AND status IN ('pending','paid','processing','shipped')", [u.id]);
    const [[sp]] = await pool.query(
      "SELECT COALESCE(SUM(grand_total),0) AS t FROM orders WHERE customer_id = ? AND status <> 'cancelled'", [u.id]);
    const [cartRows] = await pool.query('SELECT id FROM carts WHERE user_id = ?', [u.id]);
    let cartTotal = 0;
    if (cartRows.length) {
      const [[ct]] = await pool.query(
        'SELECT COALESCE(SUM(price * quantity),0) AS t FROM cart_items WHERE cart_id = ?', [cartRows[0].id]);
      cartTotal = Number(ct.t);
    }
    stats = { totalPesananSaya: o.c, sedangBerjalan: on.c, totalBelanja: Number(sp.t), isiKeranjang: cartTotal };
    [recentOrders] = await pool.query(
      `SELECT o.*, u.name AS customer_name FROM orders o JOIN users u ON u.id = o.customer_id WHERE o.customer_id = ? ORDER BY o.id DESC LIMIT 6`, [u.id]);
  }

  res.json({ user: { id: u.id, name: u.name, email: u.email, roles: u.roles, permissions: u.permissions }, stats, recentOrders, topProducts, lowStock });
});

// Laporan penjualan (admin: semua; seller: produknya sendiri)
router.get('/reports', requireAuth, requirePermission('reports.view'), async (req, res) => {
  const from = req.query.from || '2000-01-01';
  const to = req.query.to || '2999-12-31';
  const isSeller = !req.user.roles.includes('admin') && req.user.roles.includes('seller');
  let totalRow, top;
  if (isSeller) {
    [[totalRow]] = await pool.query(
      `SELECT COALESCE(SUM(oi.subtotal),0) AS t, COUNT(DISTINCT oi.order_id) AS c
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE oi.seller_id = ? AND DATE(o.created_at) BETWEEN ? AND ? AND o.status <> 'cancelled'`, [req.user.id, from, to]);
    [top] = await pool.query(
      `SELECT oi.product_name, SUM(oi.quantity) AS terjual, SUM(oi.subtotal) AS omzet
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE oi.seller_id = ? AND DATE(o.created_at) BETWEEN ? AND ? AND o.status <> 'cancelled'
       GROUP BY oi.product_name ORDER BY terjual DESC LIMIT 5`, [req.user.id, from, to]);
  } else {
    [[totalRow]] = await pool.query(
      `SELECT COALESCE(SUM(grand_total),0) AS t, COUNT(*) AS c FROM orders
       WHERE DATE(created_at) BETWEEN ? AND ? AND status <> 'cancelled'`, [from, to]);
    [top] = await pool.query(
      `SELECT oi.product_name, SUM(oi.quantity) AS terjual, SUM(oi.subtotal) AS omzet
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE DATE(o.created_at) BETWEEN ? AND ? AND o.status <> 'cancelled'
       GROUP BY oi.product_name ORDER BY terjual DESC LIMIT 5`, [from, to]);
  }
  res.json({ from, to, totalPenjualan: Number(totalRow.t), jumlahPesanan: totalRow.c, produkTerlaris: top });
});

module.exports = router;

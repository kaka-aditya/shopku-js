# ShopKu — Sistem Informasi Penjualan Online

Aplikasi penjualan online (e-commerce sederhana) dibangun dengan **JavaScript (Node.js + Express)** dan basis data **MySQL**. Dilengkapi 3 role (Admin, Seller, Customer) dan pengelolaan hak akses **RBAC (Role-Based Access Control)** berbasis permission yang tersimpan di basis data.

## Fitur

- Katalog produk publik dengan pencarian dan filter kategori
- Registrasi dan login (autentikasi JWT pada cookie httpOnly, kata sandi ter-hash bcrypt)
- Keranjang belanja tersimpan di basis data
- Checkout dengan kode promo, ongkos kirim, dan pencatatan pembayaran + pengiriman (transaksi basis data)
- CRUD Produk, Kategori, Pesanan, Pengguna, dan Promo (minimal 3 CRUD terpenuhi — tersedia 5)
- Dashboard berbeda untuk Admin, Seller, dan Customer
- Laporan penjualan dengan filter tanggal
- RBAC: 24 permission; endpoint API dilindungi middleware `requirePermission()` (HTTP 403 bila tidak berhak), menu antarmuka menyesuaikan permission pengguna

## Akun Demo

| Role     | Email               | Password    |
|----------|---------------------|-------------|
| Admin    | admin@shopku.test   | admin123    |
| Seller   | seller@shopku.test  | seller123   |
| Customer | customer@shopku.test| customer123 |

## Menjalankan Secara Lokal

1. Pastikan Node.js ≥ 18 dan MySQL/MariaDB terpasang.
2. Buat basis data `shopku_db`, lalu impor `shopku_database.sql`.
3. Salin `.env.example` menjadi `.env` dan sesuaikan `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, serta `JWT_SECRET`.
4. Jalankan:

   ```bash
   npm install
   node server.js
   ```

5. Buka http://localhost:3000

## Deployment ke Vercel

1. Buat basis data MySQL pada penyedia database cloud dan impor `shopku_database.sql`.
2. Hubungkan folder proyek ini ke Vercel (impor repositori Git atau `vercel` CLI).
3. Pada pengaturan proyek Vercel, isi environment variable: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `JWT_SECRET`.
4. Deploy. Titik masuk aplikasi adalah `api/index.js` (serverless function) dengan konfigurasi pada `vercel.json`; antarmuka statis berada di folder `public/`.

## Struktur Proyek

```
shopku-js-app/
├── api/index.js          — titik masuk Vercel (serverless function)
├── src/app.js            — aplikasi Express
├── src/db.js             — koneksi MySQL (mysql2, pool)
├── src/auth.js           — autentikasi JWT + middleware RBAC
├── src/routes/           — auth, catalog, products, categories, cart, orders, users, promos, dashboard
├── public/               — index.html, css/style.css, js/app.js
├── server.js             — server lokal
├── vercel.json           — konfigurasi Vercel
├── package.json          — dependensi
├── .env.example          — contoh konfigurasi
└── shopku_database.sql   — struktur (15 tabel) + data awal
```

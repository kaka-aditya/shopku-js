-- ============================================================
-- ShopKu - Sistem Informasi Penjualan Online
-- Database MySQL 8 / MariaDB 10.x -- SELARAS DENGAN SOURCE CODE APLIKASI
-- Cara pakai: import file ini di phpMyAdmin, atau:
--   mysql -u root -p < shopku_database.sql
-- Akun demo (setelah import):
--   Admin    : admin@shopku.test    / admin123
--   Seller   : seller@shopku.test   / seller123
--   Customer : customer@shopku.test / customer123
-- ============================================================

CREATE DATABASE IF NOT EXISTS shopku_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE shopku_db;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS reviews, shipments, payments, order_items, orders, cart_items, carts, products, categories, promos, role_has_permissions, user_has_roles, permissions, roles, users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  phone VARCHAR(20) NULL,
  address TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE roles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  display_name VARCHAR(100) NULL,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE permissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  display_name VARCHAR(150) NULL,
  group_name VARCHAR(50) NOT NULL DEFAULT 'general',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE role_has_permissions (
  role_id BIGINT UNSIGNED NOT NULL,
  permission_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_rhp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_rhp_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE user_has_roles (
  user_id BIGINT UNSIGNED NOT NULL,
  role_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_uhr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_uhr_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE categories (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  description TEXT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE products (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  seller_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NULL,
  name VARCHAR(200) NOT NULL,
  slug VARCHAR(220) NOT NULL UNIQUE,
  description TEXT NULL,
  price DECIMAL(15,2) NOT NULL DEFAULT 0,
  stock INT NOT NULL DEFAULT 0,
  image_url VARCHAR(255) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_products_name (name),
  CONSTRAINT fk_products_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE carts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_carts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE cart_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  cart_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  price DECIMAL(15,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_cart_product (cart_id, product_id),
  CONSTRAINT fk_ci_cart FOREIGN KEY (cart_id) REFERENCES carts(id) ON DELETE CASCADE,
  CONSTRAINT fk_ci_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE promos (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  discount_type ENUM('percentage','fixed') NOT NULL DEFAULT 'percentage',
  discount_value DECIMAL(15,2) NOT NULL DEFAULT 0,
  min_purchase DECIMAL(15,2) NOT NULL DEFAULT 0,
  max_discount DECIMAL(15,2) NULL,
  starts_at DATE NULL,
  ends_at DATE NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE orders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id BIGINT UNSIGNED NOT NULL,
  promo_id BIGINT UNSIGNED NULL,
  order_number VARCHAR(40) NOT NULL UNIQUE,
  total_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  discount_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  shipping_cost DECIMAL(15,2) NOT NULL DEFAULT 0,
  grand_total DECIMAL(15,2) NOT NULL DEFAULT 0,
  status ENUM('pending','paid','processing','shipped','completed','cancelled') NOT NULL DEFAULT 'pending',
  payment_status ENUM('unpaid','paid','failed','refunded') NOT NULL DEFAULT 'unpaid',
  shipping_address TEXT NOT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_orders_customer (customer_id),
  INDEX idx_orders_status (status),
  CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_orders_promo FOREIGN KEY (promo_id) REFERENCES promos(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE order_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  seller_id BIGINT UNSIGNED NOT NULL,
  product_name VARCHAR(200) NOT NULL,
  price DECIMAL(15,2) NOT NULL DEFAULT 0,
  quantity INT NOT NULL DEFAULT 1,
  subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_oi_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_oi_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
  CONSTRAINT fk_oi_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT UNSIGNED NOT NULL UNIQUE,
  method VARCHAR(50) NOT NULL DEFAULT 'transfer',
  amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  status ENUM('pending','paid','failed','refunded') NOT NULL DEFAULT 'pending',
  transaction_id VARCHAR(100) NULL,
  paid_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE shipments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT UNSIGNED NOT NULL UNIQUE,
  courier VARCHAR(50) NOT NULL DEFAULT 'JNE',
  tracking_number VARCHAR(100) NULL,
  status ENUM('pending','shipped','in_transit','delivered') NOT NULL DEFAULT 'pending',
  shipped_at TIMESTAMP NULL,
  delivered_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_shipments_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE reviews (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  order_id BIGINT UNSIGNED NULL,
  rating TINYINT NOT NULL DEFAULT 5,
  comment TEXT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- DATA AWAL / SEED
-- ============================================================
INSERT INTO roles (id, name, display_name, description) VALUES
(1,'admin','Administrator','Pengelola penuh sistem'),
(2,'seller','Seller / Staff Penjualan','Mengelola produk miliknya dan pesanan toko'),
(3,'customer','Customer / Pelanggan','Pembeli produk');

INSERT INTO permissions (name, display_name, group_name) VALUES
('dashboard.view','Lihat Dashboard','dashboard'),
('products.view','Lihat Produk','products'),
('products.create','Tambah Produk','products'),
('products.edit','Edit Produk','products'),
('products.delete','Hapus Produk','products'),
('categories.view','Lihat Kategori','categories'),
('categories.create','Tambah Kategori','categories'),
('categories.edit','Edit Kategori','categories'),
('categories.delete','Hapus Kategori','categories'),
('orders.view','Lihat Pesanan','orders'),
('orders.create','Buat Pesanan / Checkout','orders'),
('orders.edit','Edit Pesanan','orders'),
('orders.delete','Hapus Pesanan','orders'),
('orders.update_status','Ubah Status Pesanan','orders'),
('users.view','Lihat Pengguna','users'),
('users.create','Tambah Pengguna','users'),
('users.edit','Edit Pengguna','users'),
('users.delete','Hapus Pengguna','users'),
('promos.view','Lihat Promo','promos'),
('promos.create','Tambah Promo','promos'),
('promos.edit','Edit Promo','promos'),
('promos.delete','Hapus Promo','promos'),
('reports.view','Lihat Laporan Penjualan','reports'),
('reviews.create','Tulis Ulasan','reviews');

-- Admin: semua permission
INSERT INTO role_has_permissions (role_id, permission_id) SELECT 1, id FROM permissions;
-- Seller: dashboard, produk (CRUD miliknya), lihat kategori, pesanan toko + update status, lihat promo, laporan, ulasan
INSERT INTO role_has_permissions (role_id, permission_id)
SELECT 2, id FROM permissions WHERE name IN ('dashboard.view','products.view','products.create','products.edit','products.delete','categories.view','orders.view','orders.update_status','promos.view','reports.view','reviews.create');
-- Customer: dashboard, lihat & buat pesanan sendiri, ulasan
INSERT INTO role_has_permissions (role_id, permission_id)
SELECT 3, id FROM permissions WHERE name IN ('dashboard.view','orders.view','orders.create','reviews.create');

-- Akun demo (password di-hash bcrypt / password_hash PHP)
INSERT INTO users (id, name, email, password, phone, address) VALUES
(1,'Administrator ShopKu','admin@shopku.test','$2y$10$SpsCxlbD3e.F2Z5f4ngV/.vdXnFHjsqEoOkm91w8NIAMA2tRNLKlW','081200000001','Kantor ShopKu'),
(2,'Seller ShopKu','seller@shopku.test','$2y$10$GoqqwO..5dY8sGpVAkj61.xV8VEYxuowjw5gaEVwYlOQjnaCF9reu','081200000002','Toko ShopKu'),
(3,'Customer Demo','customer@shopku.test','$2y$10$j6K.OZtxRqK.HQIBrm9tiOpFcGmeyMG6.tRRmYZ4ZMa1oxG3DC3eK','081200000003','Jl. Demo No. 1');

INSERT INTO user_has_roles (user_id, role_id) VALUES (1,1),(2,2),(3,3);

INSERT INTO categories (name, slug, description) VALUES
('Elektronik','elektronik','Produk elektronik dan gadget'),
('Fashion','fashion','Pakaian dan aksesoris'),
('Rumah Tangga','rumah-tangga','Perlengkapan rumah tangga'),
('Makanan & Minuman','makanan-minuman','Makanan dan minuman kemasan');

INSERT INTO products (seller_id, category_id, name, slug, description, price, stock, image_url) VALUES
(2,1,'Headphone Wireless Bluetooth','headphone-wireless-bluetooth','Headphone wireless dengan noise cancelling dan baterai 30 jam.',299000,50,NULL),
(2,2,'Kaos Polos Premium Cotton','kaos-polos-premium-cotton','Kaos polos bahan cotton combed 24s, adem dan tidak mudah melar.',89000,120,NULL),
(2,3,'Rice Cooker Mini 1.2L','rice-cooker-mini-1-2l','Rice cooker mini cocok untuk kos dan keluarga kecil.',229000,30,NULL);

INSERT INTO promos (code, name, description, discount_type, discount_value, min_purchase, max_discount, is_active) VALUES
('HEMAT10','Diskon 10% Semua Produk','Diskon 10% untuk pembelian minimal Rp100.000, maksimal potongan Rp50.000.','percentage',10,100000,50000,1),
('ONGKIR20','Potongan Rp20.000','Potongan langsung Rp20.000 untuk pembelian minimal Rp200.000.','fixed',20000,200000,NULL,1);

INSERT INTO carts (user_id) VALUES (3);

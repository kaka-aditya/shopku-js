// Entry point untuk menjalankan server secara lokal / di VPS.
// Di Vercel, entry point yang dipakai adalah api/index.js.
require('dotenv').config();
const app = require('./src/app');
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`ShopKu berjalan di http://localhost:${PORT}`);
});

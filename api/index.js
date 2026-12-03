// Entry point Vercel Serverless Function.
// Seluruh request /api/* diteruskan ke aplikasi Express yang sama.
require('dotenv').config();
const app = require('../src/app');
module.exports = app;

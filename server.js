'use strict';

require('dotenv').config();

const path = require('path');
const express = require('express');
const mysql = require('mysql2/promise');

const { getDb } = require('./config/db');
const { createAuthMiddleware } = require('./middleware/auth');
const createAuthRouter = require('./routes/auth');
const createDashboardRouter = require('./routes/dashboard');
const createMasterRouter = require('./routes/master');
const createAttendanceRouter = require('./routes/attendance');
const createGradesRouter = require('./routes/grades');
const createCoachingRouter = require('./routes/coaching');
const createJournalRouter = require('./routes/journal');
const { decodeStoredFavicon, decodeStoredLogo } = require('./utils/logoHelper');

const PORT = Number(process.env.PORT || 3000);

function createMysqlPoolIfConfigured() {
  if (!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_NAME) {
    return null;
  }
  return mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4_unicode_ci',
  });
}

async function startServer() {
  const mysqlPool = createMysqlPoolIfConfigured();
  if (mysqlPool) {
    const conn = await mysqlPool.getConnection();
    await conn.ping();
    conn.release();
    console.log('[SIGAP MANSAGEKA] Koneksi pool MySQL Hostinger terverifikasi.');
  }

  const db = await getDb();
  const authMiddleware = createAuthMiddleware(db);

  const app = express();
  app.set('trust proxy', 1);

  app.use(function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  app.use(express.json({ limit: '8mb' }));
  app.use(express.urlencoded({ extended: true, limit: '8mb' }));

  // Sajikan aset gambar dan frontend statis HTML5 + Bootstrap 5
  app.use('/assets', express.static(path.join(__dirname, 'src', 'assets'), { maxAge: '1d' }));
  app.use(
    express.static(path.join(__dirname, 'public'), {
      etag: true,
      lastModified: true,
      setHeaders: function (res, filePath) {
        if (/\.(html|css|js)$/i.test(filePath)) {
          res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        }
      },
    })
  );

  // Sajikan favicon dinamis (kustom dari Pengaturan Admin, atau fallback logo madrasah)
  app.get('/favicon.ico', async function (req, res) {
    try {
      const settings = await db.getSettings();
      const customFav = decodeStoredFavicon(settings && settings.favicon_data);
      if (customFav) {
        res.setHeader('Content-Type', customFav.mime);
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.send(customFav.buffer);
      }
      const customMadrasah = decodeStoredLogo(settings && settings.logo_madrasah);
      if (customMadrasah) {
        res.setHeader('Content-Type', customMadrasah.mime);
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.send(customMadrasah.buffer);
      }
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.sendFile(path.join(__dirname, 'src', 'assets', 'images', 'mansageka_emblem_1796887533532.jpg'));
    } catch (err) {
      return res.status(404).end();
    }
  });

  // Endpoint healthcheck untuk pemantauan LiteSpeed / Hostinger
  app.get('/api/health', async function (req, res) {
    let mysqlConnected = false;
    if (mysqlPool) {
      try {
        await mysqlPool.execute('SELECT 1');
        mysqlConnected = true;
      } catch (err) {
        mysqlConnected = false;
      }
    }
    return res.json({
      status: 'ok',
      app: 'SIGAP MANSAGEKA',
      dbMode: db.mode,
      mysqlConnected,
    });
  });

  // Daftarkan seluruh router API
  app.use('/api', createAuthRouter(db, authMiddleware));
  app.use('/api', createDashboardRouter(db, authMiddleware));
  app.use('/api', createMasterRouter(db, authMiddleware));
  app.use('/api', createAttendanceRouter(db, authMiddleware));
  app.use('/api', createGradesRouter(db, authMiddleware));
  app.use('/api', createCoachingRouter(db, authMiddleware));
  app.use('/api', createJournalRouter(db, authMiddleware));

  // Fallback SPA untuk rute frontend
  app.get('*', function (req, res) {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    return res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  const server = app.listen(PORT, '0.0.0.0', function () {
    console.log(
      '[SIGAP MANSAGEKA] Server CommonJS berjalan di port ' +
        PORT +
        ' (Mode Basis Data: ' +
        (db.mode === 'mysql' ? 'MySQL Hostinger' : 'Penyimpanan Lokal Preview') +
        ')'
    );
  });

  process.on('SIGTERM', async function () {
    server.close();
    if (mysqlPool) {
      await mysqlPool.end();
    }
    process.exit(0);
  });
}

startServer().catch(function (err) {
  console.error('[SIGAP MANSAGEKA] Gagal memulai server:', err);
  process.exit(1);
});

module.exports = { startServer };

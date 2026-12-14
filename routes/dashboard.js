'use strict';

const express = require('express');
const { toPublicSettings } = require('../utils/logoHelper');

function createDashboardRouter(db, authMiddleware) {
  const router = express.Router();

  router.get('/dashboard', authMiddleware.requireAuth, async function (req, res) {
    try {
      const summary = await db.getDashboardSummary();
      return res.json({
        ...summary,
        settings: toPublicSettings(summary.settings),
      });
    } catch (err) {
      return res.status(500).json({ error: 'Gagal memuat ringkasan dashboard.' });
    }
  });

  return router;
}

module.exports = createDashboardRouter;

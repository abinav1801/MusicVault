const express = require('express');
const { db } = require('../supabaseClient');
const router = express.Router();

router.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'Music Vault Backend',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    database: db.isMock() ? 'in-memory-fallback' : 'supabase-postgresql'
  });
});

module.exports = router;

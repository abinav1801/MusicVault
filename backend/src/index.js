require('dotenv').config();
const express = require('express');
const cors = require('cors');

const healthRoutes = require('./routes/health');
const streamRoutes = require('./routes/stream');
const webhookRoutes = require('./routes/webhook');
const shelvesRoutes = require('./routes/shelves');
const songsRoutes = require('./routes/songs');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS & Body Parsing
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Log incoming requests
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Route Mounts
app.use('/health', healthRoutes);
app.use('/api/stream', streamRoutes);
app.use('/api/webhook', webhookRoutes);
app.use('/api/shelves', shelvesRoutes);
app.use('/api/songs', songsRoutes);

// Fallback 404
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found in Music Vault API' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Unhandled Error]:', err);
  res.status(500).json({ error: 'Internal Server Error', details: err.message });
});

app.listen(PORT, () => {
  console.log(`
===================================================
🎵 MUSIC VAULT BACKEND SERVER RUNNING
---------------------------------------------------
- Local API URL: http://localhost:${PORT}
- Health Check:  http://localhost:${PORT}/health
- Stream Proxy:  http://localhost:${PORT}/api/stream?file_id=...
- Shelves API:   http://localhost:${PORT}/api/shelves
- Telegram Webhook: http://localhost:${PORT}/api/webhook
===================================================
  `);
});

const express = require('express');
const axios = require('axios');
const router = express.Router();

// Fallback high-quality audio stream for demo tracks when Telegram token is placeholder or demo file_id is passed
const DEMO_AUDIO_STREAMS = {
  'tg_demo_001': 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
  'tg_demo_002': 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
  'tg_demo_003': 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
  'tg_demo_004': 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
  'tg_demo_005': 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
  'tg_demo_006': 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
  'tg_demo_007': 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3',
  'tg_demo_008': 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3'
};

const DEFAULT_DEMO_AUDIO = 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3';

router.get('/', async (req, res) => {
  const { file_id } = req.query;

  if (!file_id) {
    return res.status(400).json({ error: 'file_id query parameter is required' });
  }

  try {
    let targetStreamUrl = null;
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const isBotTokenConfigured = botToken && !botToken.includes('ExampleTelegramBotToken');

    // Check if demo file_id or bot token is placeholder
    if (file_id.startsWith('tg_demo_') || file_id.startsWith('yt_') || !isBotTokenConfigured) {
      targetStreamUrl = DEMO_AUDIO_STREAMS[file_id] || DEFAULT_DEMO_AUDIO;
    } else {
      // 1. Fetch file path from Telegram Bot API
      const telegramFileUrl = `https://api.telegram.org/bot${botToken}/getFile?file_id=${file_id}`;
      const fileRes = await axios.get(telegramFileUrl);
      
      if (!fileRes.data.ok || !fileRes.data.result.file_path) {
        return res.status(404).json({ error: 'Telegram audio file not found or inaccessible' });
      }

      const filePath = fileRes.data.result.file_path;
      targetStreamUrl = `https://api.telegram.org/file/bot${botToken}/${filePath}`;
    }

    // 2. Setup streaming headers & range forwarding
    const range = req.headers.range;
    const requestHeaders = {};
    if (range) {
      requestHeaders['Range'] = range;
    }

    const audioStreamRes = await axios({
      method: 'get',
      url: targetStreamUrl,
      responseType: 'stream',
      headers: requestHeaders,
      validateStatus: (status) => status >= 200 && status < 300 || status === 206
    });

    // Forward status code (200 or 206 Partial Content)
    res.status(audioStreamRes.status);

    // Forward crucial audio headers for browser scrubbing
    res.set({
      'Content-Type': audioStreamRes.headers['content-type'] || 'audio/mpeg',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=3600'
    });

    if (audioStreamRes.headers['content-length']) {
      res.set('Content-Length', audioStreamRes.headers['content-length']);
    }
    if (audioStreamRes.headers['content-range']) {
      res.set('Content-Range', audioStreamRes.headers['content-range']);
    }

    // Pipe audio stream to client
    audioStreamRes.data.pipe(res);

  } catch (err) {
    console.error(`[Stream Error] file_id=${file_id}:`, err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to stream audio file', details: err.message });
    }
  }
});

module.exports = router;

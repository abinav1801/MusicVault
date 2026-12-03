const express = require('express');
const { db } = require('../supabaseClient');
const ytmusic = require('../ytmusic');
const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const update = req.body || {};
    
    // Support standard Telegram channel_post or message structure, or direct song object
    const message = update.channel_post || update.message || update;
    const audio = message.audio || message;

    if (!audio || !audio.file_id) {
      return res.status(400).json({ 
        error: 'No audio object found in webhook payload. Payload must contain channel_post.audio or file_id.' 
      });
    }

    const fileId = audio.file_id;
    let title = audio.title || audio.file_name || 'Untitled Track';
    let artist = audio.performer || audio.artist || 'Unknown Artist';
    let duration = audio.duration || 0;
    let album = audio.album || 'Single';
    let coverUrl = audio.cover_url || null;

    // Clean title filename extension if raw filename was passed
    title = title.replace(/\.(mp3|m4a|flac|wav|ogg)$/i, '');

    // Enrich missing metadata using YTMusic API scraper
    if (!coverUrl || artist === 'Unknown Artist' || title === 'Untitled Track') {
      console.log(`[Webhook] Enriching metadata via YTMusic for: "${title}" by "${artist}"`);
      const enriched = await ytmusic.enrichMetadata(title, artist);
      
      if (enriched) {
        if (!coverUrl && enriched.cover_url) coverUrl = enriched.cover_url;
        if (artist === 'Unknown Artist' && enriched.artist) artist = enriched.artist;
        if (title === 'Untitled Track' && enriched.title) title = enriched.title;
        if (album === 'Single' && enriched.album) album = enriched.album;
        if (!duration && enriched.duration) duration = enriched.duration;
      }
    }

    const songData = {
      telegram_file_id: fileId,
      title: title,
      artist: artist,
      album: album,
      duration: duration,
      cover_url: coverUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80',
      genre: audio.genre || 'Tamil Pop'
    };

    const savedSong = await db.upsertSong(songData);

    console.log(`[Webhook] Track saved successfully: ${savedSong.title} (${savedSong.id})`);
    return res.status(200).json({
      success: true,
      message: 'Track processed and saved to catalog',
      song: savedSong
    });

  } catch (err) {
    console.error('[Webhook Error]:', err.message);
    return res.status(500).json({ error: 'Failed to process Telegram webhook', details: err.message });
  }
});

module.exports = router;

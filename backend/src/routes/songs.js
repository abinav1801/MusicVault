const express = require('express');
const { db } = require('../supabaseClient');
const ytmusic = require('../ytmusic');
const router = express.Router();

// GET /api/songs - List or search songs
router.get('/', async (req, res) => {
  try {
    const { q, artist } = req.query;
    let songs = await db.getSongs();

    if (q) {
      const searchStr = q.toLowerCase();
      songs = songs.filter(s => 
        s.title.toLowerCase().includes(searchStr) || 
        s.artist.toLowerCase().includes(searchStr) ||
        (s.album && s.album.toLowerCase().includes(searchStr))
      );
    } else if (artist) {
      songs = await db.getSongsByArtist(artist);
    }

    return res.status(200).json({ success: true, count: songs.length, songs });
  } catch (err) {
    console.error('[Get Songs Error]:', err.message);
    return res.status(500).json({ error: 'Failed to fetch songs', details: err.message });
  }
});

// POST /api/songs - Add new track manually or via frontend upload form
router.post('/', async (req, res) => {
  try {
    const { telegram_file_id, title, artist, album, duration, cover_url, genre } = req.body;

    if (!telegram_file_id || !title) {
      return res.status(400).json({ error: 'telegram_file_id and title are required fields' });
    }

    let finalCover = cover_url;
    let finalArtist = artist || 'Unknown Artist';
    let finalAlbum = album || 'Single';
    let finalDuration = duration || 0;

    // Optional metadata enrichment if artwork is missing
    if (!finalCover) {
      const enriched = await ytmusic.enrichMetadata(title, finalArtist);
      if (enriched) {
        finalCover = enriched.cover_url;
        if (finalArtist === 'Unknown Artist') finalArtist = enriched.artist;
        if (finalAlbum === 'Single') finalAlbum = enriched.album;
        if (!finalDuration) finalDuration = enriched.duration;
      }
    }

    const songData = {
      telegram_file_id,
      title,
      artist: finalArtist,
      album: finalAlbum,
      duration: finalDuration,
      cover_url: finalCover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80',
      genre: genre || 'Tamil Pop'
    };

    const newSong = await db.upsertSong(songData);
    return res.status(201).json({ success: true, song: newSong });
  } catch (err) {
    console.error('[Add Song Error]:', err.message);
    return res.status(500).json({ error: 'Failed to add song', details: err.message });
  }
});

// POST /api/songs/:id/play - Record playback event
router.post('/:id/play', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.recordPlay(id);

    if (!result.success) {
      return res.status(404).json({ error: result.error || 'Song not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Playback recorded successfully',
      play_count: result.play_count
    });
  } catch (err) {
    console.error('[Play Count Error]:', err.message);
    return res.status(500).json({ error: 'Failed to record playback', details: err.message });
  }
});

module.exports = router;

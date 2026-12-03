const express = require('express');
const { db } = require('../supabaseClient');
const ytmusic = require('../ytmusic');
const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const allSongs = await db.getSongs();
    const topSongs = await db.getTopSongs(10);

    // 1. Shelf A: "Today's Biggest Hits" (scraped via ytmusic-api)
    const scrapedHits = await ytmusic.getTrendingPlaylist("Tamil Hot Hits");

    // 2. Shelf B: "Your Top Mixes" (grouped by artists with >= 3 songs or top featured artists)
    // Map songs by artist frequency
    const artistMap = {};
    allSongs.forEach(song => {
      const primaryArtist = song.artist.split(',')[0].trim();
      if (!artistMap[primaryArtist]) {
        artistMap[primaryArtist] = [];
      }
      artistMap[primaryArtist].push(song);
    });

    const topMixes = [];
    Object.keys(artistMap).forEach(artist => {
      const artistSongs = artistMap[artist];
      topMixes.push({
        id: `mix-${artist.toLowerCase().replace(/\s+/g, '-')}`,
        title: `${artist} Mix`,
        subtitle: `Featuring ${artistSongs.slice(0, 3).map(s => s.title).join(', ')}`,
        cover_url: artistSongs[0].cover_url,
        track_count: artistSongs.length,
        songs: artistSongs
      });
    });

    // Add general decade mix if needed
    topMixes.push({
      id: 'mix-tamil-classics',
      title: 'Decade Mix: 2000s Hits',
      subtitle: 'A.R. Rahman, Harris Jayaraj, Yuvan Shankar Raja',
      cover_url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&auto=format&fit=crop&q=80',
      track_count: allSongs.length,
      songs: allSongs.filter(s => s.genre === 'Melody' || s.genre === 'Tamil Classical')
    });

    // 3. Shelf C: "On Repeat" (top 10 tracks by play_count)
    const onRepeat = topSongs;

    // 4. Shelf D: "Recently Uploaded"
    const recentlyUploaded = [...allSongs].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    return res.status(200).json({
      success: true,
      shelves: [
        {
          id: 'shelf-today-hits',
          title: "Today's Biggest Hits",
          description: "Scraped live trending Indian & Tamil pop hits",
          type: 'songs',
          items: scrapedHits
        },
        {
          id: 'shelf-on-repeat',
          title: 'On Repeat',
          description: 'Your most streamed tracks in Music Vault',
          type: 'songs',
          items: onRepeat
        },
        {
          id: 'shelf-top-mixes',
          title: 'Your Top Mixes',
          description: 'Personalized mixes created for your favorite artists',
          type: 'mixes',
          items: topMixes
        },
        {
          id: 'shelf-recent',
          title: 'Recently Added to Vault',
          description: 'Fresh Telegram uploads cataloged in your database',
          type: 'songs',
          items: recentlyUploaded
        }
      ]
    });

  } catch (err) {
    console.error('[Shelves Error]:', err.message);
    return res.status(500).json({ error: 'Failed to fetch shelves', details: err.message });
  }
});

module.exports = router;

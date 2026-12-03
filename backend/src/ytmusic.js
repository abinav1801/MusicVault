const YTMusic = require('ytmusic-api');

class YTMusicService {
  constructor() {
    this.ytmusic = new YTMusic();
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;
    try {
      await this.ytmusic.initialize();
      this.initialized = true;
      console.log('[YTMusic] Successfully initialized YTMusic API client.');
    } catch (err) {
      console.warn('[YTMusic] Initialization warning:', err.message);
    }
  }

  // Get high-res cover artwork and official metadata
  async enrichMetadata(title, artist = '') {
    await this.init();
    try {
      const query = `${title} ${artist}`.trim();
      const results = await this.ytmusic.searchSongs(query);
      
      if (results && results.length > 0) {
        const bestMatch = results[0];
        let coverUrl = null;
        if (bestMatch.thumbnails && bestMatch.thumbnails.length > 0) {
          // Select highest resolution thumbnail and boost resolution parameters
          const lastThumb = bestMatch.thumbnails[bestMatch.thumbnails.length - 1];
          coverUrl = lastThumb.url.replace(/=w\d+-h\d+/, '=w800-h800');
        }

        return {
          title: bestMatch.name || title,
          artist: (bestMatch.artists && bestMatch.artists.length > 0) 
            ? bestMatch.artists.map(a => a.name).join(', ') 
            : (artist || 'Unknown Artist'),
          album: bestMatch.album ? bestMatch.album.name : 'Single',
          duration: bestMatch.duration || 0,
          cover_url: coverUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
          genre: 'Tamil Pop'
        };
      }
    } catch (err) {
      console.error('[YTMusic] Error fetching metadata:', err.message);
    }

    // Fallback if YTMusic search yields no results
    return {
      title: title,
      artist: artist || 'Unknown Artist',
      album: 'Single',
      duration: 0,
      cover_url: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
      genre: 'Tamil Pop'
    };
  }

  // Scrape playlist / recommendations for dynamic shelves
  async getTrendingPlaylist(playlistName = 'Tamil Hot Hits') {
    await this.init();
    try {
      const playlists = await this.ytmusic.searchPlaylists(playlistName);
      if (playlists && playlists.length > 0) {
        const topPlaylist = playlists[0];
        // Fetch items if playlist ID exists
        if (topPlaylist.playlistId) {
          const playlistDetails = await this.ytmusic.getPlaylist(topPlaylist.playlistId);
          if (playlistDetails && playlistDetails.content) {
            return playlistDetails.content.map(item => ({
              id: item.videoId || `yt-${Math.random().toString(36).substring(7)}`,
              telegram_file_id: item.videoId ? `yt_stream_${item.videoId}` : `demo_${Math.random()}`,
              title: item.name || 'Trending Song',
              artist: item.artists ? item.artists.map(a => a.name).join(', ') : 'Popular Artist',
              album: playlistName,
              duration: item.duration || 210,
              cover_url: (item.thumbnails && item.thumbnails.length > 0) 
                ? item.thumbnails[item.thumbnails.length - 1].url.replace(/=w\d+-h\d+/, '=w600-h600')
                : 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80',
              genre: 'Trending'
            }));
          }
        }
      }
    } catch (err) {
      console.warn(`[YTMusic] Could not fetch playlist "${playlistName}":`, err.message);
    }

    // Fallback curated hits array if live scraping is rate limited or unavailable
    return [
      {
        id: 'yt-hit-1',
        telegram_file_id: 'tg_demo_001',
        title: 'Hukum - Thalaivar Alappara',
        artist: 'Anirudh Ravichander',
        album: 'Jailer',
        duration: 207,
        cover_url: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80',
        genre: 'Tamil Pop'
      },
      {
        id: 'yt-hit-2',
        telegram_file_id: 'tg_demo_002',
        title: 'Naa Ready',
        artist: 'Anirudh Ravichander, Thalapathy Vijay',
        album: 'Leo',
        duration: 248,
        cover_url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&auto=format&fit=crop&q=80',
        genre: 'Tamil Pop'
      },
      {
        id: 'yt-hit-3',
        telegram_file_id: 'tg_demo_007',
        title: 'Kaavaalaa',
        artist: 'Anirudh Ravichander, Shilpa Rao',
        album: 'Jailer',
        duration: 190,
        cover_url: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=500&auto=format&fit=crop&q=80',
        genre: 'Dance'
      },
      {
        id: 'yt-hit-4',
        telegram_file_id: 'tg_demo_005',
        title: 'Vaathi Coming',
        artist: 'Anirudh Ravichander',
        album: 'Master',
        duration: 230,
        cover_url: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80',
        genre: 'Dance'
      }
    ];
  }
}

module.exports = new YTMusicService();

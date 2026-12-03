const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase = null;
let isMock = false;

const isPlaceholder = !supabaseUrl || 
  !supabaseKey || 
  supabaseUrl.includes('your-supabase-project') || 
  supabaseKey.includes('your_service_role_key');

if (!isPlaceholder) {
  try {
    supabase = createClient(supabaseUrl, supabaseKey);
    console.log('[Supabase] Initialized real Supabase client.');
  } catch (err) {
    console.warn('[Supabase] Initialization failed, using in-memory mock store:', err.message);
    isMock = true;
  }
} else {
  console.log('[Supabase] Placeholder detected. Operating in mock fallback mode.');
  isMock = true;
}

// In-Memory Fallback Store
const memoryStore = {
  songs: [
    {
      id: 'a1b2c3d4-1111-4000-8000-000000000001',
      telegram_file_id: 'tg_demo_001',
      title: 'Hukum - Thalaivar Alappara',
      artist: 'Anirudh Ravichander',
      album: 'Jailer',
      duration: 207,
      cover_url: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80',
      genre: 'Tamil Pop',
      play_count: 142,
      last_played_at: new Date(Date.now() - 3600000).toISOString(),
      created_at: new Date(Date.now() - 86400000 * 5).toISOString()
    },
    {
      id: 'a1b2c3d4-2222-4000-8000-000000000002',
      telegram_file_id: 'tg_demo_002',
      title: 'Naa Ready',
      artist: 'Anirudh Ravichander, Thalapathy Vijay',
      album: 'Leo',
      duration: 248,
      cover_url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&auto=format&fit=crop&q=80',
      genre: 'Tamil Pop',
      play_count: 189,
      last_played_at: new Date(Date.now() - 7200000).toISOString(),
      created_at: new Date(Date.now() - 86400000 * 4).toISOString()
    },
    {
      id: 'a1b2c3d4-3333-4000-8000-000000000003',
      telegram_file_id: 'tg_demo_003',
      title: 'Chinna Chinna Aasai',
      artist: 'A.R. Rahman, Minmini',
      album: 'Roja',
      duration: 295,
      cover_url: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=500&auto=format&fit=crop&q=80',
      genre: 'Tamil Classical',
      play_count: 98,
      last_played_at: new Date(Date.now() - 14400000).toISOString(),
      created_at: new Date(Date.now() - 86400000 * 3).toISOString()
    },
    {
      id: 'a1b2c3d4-4444-4000-8000-000000000004',
      telegram_file_id: 'tg_demo_004',
      title: 'Kannazhaga',
      artist: 'Dhanush, Shruti Haasan, Anirudh',
      album: '3',
      duration: 205,
      cover_url: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=500&auto=format&fit=crop&q=80',
      genre: 'Melody',
      play_count: 215,
      last_played_at: new Date(Date.now() - 28800000).toISOString(),
      created_at: new Date(Date.now() - 86400000 * 2).toISOString()
    },
    {
      id: 'a1b2c3d4-5555-4000-8000-000000000005',
      telegram_file_id: 'tg_demo_005',
      title: 'Vaathi Coming',
      artist: 'Anirudh Ravichander',
      album: 'Master',
      duration: 230,
      cover_url: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80',
      genre: 'Dance',
      play_count: 310,
      last_played_at: new Date(Date.now() - 50000).toISOString(),
      created_at: new Date(Date.now() - 86400000 * 6).toISOString()
    },
    {
      id: 'a1b2c3d4-6666-4000-8000-000000000006',
      telegram_file_id: 'tg_demo_006',
      title: 'Munbe Vaa',
      artist: 'A.R. Rahman, Shreya Ghoshal',
      album: 'Sillunu Oru Kaadhal',
      duration: 354,
      cover_url: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=500&auto=format&fit=crop&q=80',
      genre: 'Melody',
      play_count: 275,
      last_played_at: new Date(Date.now() - 100000).toISOString(),
      created_at: new Date(Date.now() - 86400000 * 7).toISOString()
    },
    {
      id: 'a1b2c3d4-7777-4000-8000-000000000007',
      telegram_file_id: 'tg_demo_007',
      title: 'Kaavaalaa',
      artist: 'Anirudh Ravichander, Shilpa Rao',
      album: 'Jailer',
      duration: 190,
      cover_url: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=500&auto=format&fit=crop&q=80',
      genre: 'Dance',
      play_count: 160,
      last_played_at: new Date(Date.now() - 500000).toISOString(),
      created_at: new Date(Date.now() - 86400000 * 1).toISOString()
    },
    {
      id: 'a1b2c3d4-8888-4000-8000-000000000008',
      telegram_file_id: 'tg_demo_008',
      title: 'Nira',
      artist: 'Sid Sriram, Nivas K. Prasanna',
      album: 'Takkar',
      duration: 265,
      cover_url: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=500&auto=format&fit=crop&q=80',
      genre: 'Melody',
      play_count: 120,
      last_played_at: new Date(Date.now() - 900000).toISOString(),
      created_at: new Date().toISOString()
    }
  ],
  play_history: []
};

// Data Access Layer
const db = {
  isMock: () => isMock,
  
  async getSongs() {
    if (!isMock && supabase) {
      const { data, error } = await supabase.from('songs').select('*').order('created_at', { ascending: false });
      if (!error && data) return data;
    }
    return memoryStore.songs;
  },

  async getTopSongs(limit = 10) {
    if (!isMock && supabase) {
      const { data, error } = await supabase.from('songs').select('*').order('play_count', { ascending: false }).limit(limit);
      if (!error && data) return data;
    }
    return [...memoryStore.songs].sort((a, b) => b.play_count - a.play_count).slice(0, limit);
  },

  async getSongsByArtist(artistName) {
    if (!isMock && supabase) {
      const { data, error } = await supabase.from('songs').select('*').ilike('artist', `%${artistName}%`);
      if (!error && data) return data;
    }
    return memoryStore.songs.filter(s => s.artist.toLowerCase().includes(artistName.toLowerCase()));
  },

  async upsertSong(songData) {
    if (!isMock && supabase) {
      const { data, error } = await supabase
        .from('songs')
        .upsert(songData, { onConflict: 'telegram_file_id' })
        .select();
      if (!error && data) return data[0];
    }
    
    // Memory fallback
    const idx = memoryStore.songs.findIndex(s => s.telegram_file_id === songData.telegram_file_id);
    if (idx >= 0) {
      memoryStore.songs[idx] = { ...memoryStore.songs[idx], ...songData };
      return memoryStore.songs[idx];
    } else {
      const newSong = {
        id: `mock-${Date.now()}`,
        play_count: 0,
        created_at: new Date().toISOString(),
        ...songData
      };
      memoryStore.songs.unshift(newSong);
      return newSong;
    }
  },

  async recordPlay(songId) {
    const now = new Date().toISOString();
    if (!isMock && supabase) {
      // Fetch current play count first
      const { data: song } = await supabase.from('songs').select('play_count').eq('id', songId).single();
      const currentCount = song ? (song.play_count || 0) : 0;
      
      await supabase.from('songs').update({
        play_count: currentCount + 1,
        last_played_at: now
      }).eq('id', songId);

      await supabase.from('play_history').insert({
        song_id: songId,
        played_at: now
      });
      return { success: true, play_count: currentCount + 1 };
    }

    // Memory fallback
    const song = memoryStore.songs.find(s => s.id === songId);
    if (song) {
      song.play_count = (song.play_count || 0) + 1;
      song.last_played_at = now;
      memoryStore.play_history.push({
        id: `hist-${Date.now()}`,
        song_id: songId,
        played_at: now
      });
      return { success: true, play_count: song.play_count };
    }
    return { success: false, error: 'Song not found' };
  }
};

module.exports = { supabase, db };

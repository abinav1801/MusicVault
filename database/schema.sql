-- ==========================================
-- MUSIC VAULT - SUPABASE DATABASE SCHEMA
-- ==========================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Drop existing tables if re-initializing
DROP TABLE IF EXISTS play_history CASCADE;
DROP TABLE IF EXISTS songs CASCADE;

-- 1. SONGS TABLE
CREATE TABLE songs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    telegram_file_id TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    artist TEXT NOT NULL,
    album TEXT DEFAULT 'Single',
    duration INT DEFAULT 0, -- Duration in seconds
    cover_url TEXT DEFAULT 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=60',
    genre TEXT DEFAULT 'Tamil Pop',
    play_count INT DEFAULT 0,
    last_played_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. PLAY HISTORY TABLE
CREATE TABLE play_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    song_id UUID REFERENCES songs(id) ON DELETE CASCADE,
    played_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. INDEXES FOR PERFORMANCE
CREATE INDEX idx_songs_play_count ON songs(play_count DESC);
CREATE INDEX idx_songs_last_played_at ON songs(last_played_at DESC);
CREATE INDEX idx_songs_artist ON songs(artist);
CREATE INDEX idx_play_history_song_id ON play_history(song_id);
CREATE INDEX idx_play_history_played_at ON play_history(played_at DESC);

-- 4. SEED SAMPLE DATA (Initial Catalog)
INSERT INTO songs (telegram_file_id, title, artist, album, duration, cover_url, genre, play_count) VALUES
(
    'tg_demo_001',
    'Hukum - Thalaivar Alappara',
    'Anirudh Ravichander',
    'Jailer',
    207,
    'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80',
    'Tamil Pop',
    142
),
(
    'tg_demo_002',
    'Naa Ready',
    'Anirudh Ravichander, Thalapathy Vijay',
    'Leo',
    248,
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&auto=format&fit=crop&q=80',
    'Tamil Pop',
    189
),
(
    'tg_demo_003',
    'Chinna Chinna Aasai',
    'A.R. Rahman, Minmini',
    'Roja',
    295,
    'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=500&auto=format&fit=crop&q=80',
    'Tamil Classical',
    98
),
(
    'tg_demo_004',
    'Kannazhaga',
    'Dhanush, Shruti Haasan, Anirudh',
    '3',
    205,
    'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=500&auto=format&fit=crop&q=80',
    'Melody',
    215
),
(
    'tg_demo_005',
    'Vathi Coming',
    'Anirudh Ravichander',
    'Master',
    230,
    'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80',
    'Dance',
    310
),
(
    'tg_demo_006',
    'Munbe Vaa',
    'A.R. Rahman, Shreya Ghoshal',
    'Sillunu Oru Kaadhal',
    354,
    'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=500&auto=format&fit=crop&q=80',
    'Melody',
    275
),
(
    'tg_demo_007',
    'Kaavaalaa',
    'Anirudh Ravichander, Shilpa Rao',
    'Jailer',
    190,
    'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=500&auto=format&fit=crop&q=80',
    'Dance',
    160
),
(
    'tg_demo_008',
    'Nira',
    'Sid Sriram, Nivas K. Prasanna',
    'Takkar',
    265,
    'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=500&auto=format&fit=crop&q=80',
    'Melody',
    120
);

import { IMAGES, Track } from '../data/mockData';
import { supabase } from '../lib/supabase';

export interface UserPlaylist {
  id: string;
  name: string;
  user_id: string;
  created_at?: string;
  tracks: Track[];
}

const DEFAULT_COVER = IMAGES.midnightEchoes;

export function mapSongRowToTrack(row: Record<string, any>): Track {
  const fileId = row.file_id || row.telegram_file_id || undefined;
  const artistName = String(row.artist || 'Unknown Artist');
  const slug = artistName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  return {
    id: String(row.id),
    title: String(row.title || 'Untitled Track'),
    artist: artistName,
    artistId: slug || 'kairo-bliss',
    album: String(row.album || 'Single'),
    genre: String(row.genre || 'Music'),
    durationSec: Number(row.duration || 0),
    image: row.cover_url || DEFAULT_COVER,
    plays: row.play_count != null ? `${Number(row.play_count).toLocaleString()} plays` : 'Stream ready',
    lyrics: [
      `${row.title || 'Now Playing'}`,
      `Performed by ${artistName}`,
      'Streaming live from Music Vault',
    ],
    file_id: fileId,
    file_unique_id: row.file_unique_id || undefined,
    created_at: row.created_at || undefined,
  };
}

export async function fetchSongsFromSupabase(searchQuery?: string): Promise<Track[]> {
  let query = supabase
    .from('songs')
    .select('*')
    .order('created_at', { ascending: false });

  const trimmed = searchQuery?.trim();
  if (trimmed) {
    const safe = trimmed.replace(/[%_]/g, '');
    query = query.or(`title.ilike.%${safe}%,artist.ilike.%${safe}%`);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []).map((row) => mapSongRowToTrack(row));
}

export async function fetchUserPlaylistsFromSupabase(userId: string): Promise<UserPlaylist[]> {
  const { data: playlistRows, error: playlistErr } = await supabase
    .from('playlists')
    .select('id, name, user_id, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (playlistErr) {
    throw new Error(playlistErr.message);
  }

  const playlists = playlistRows ?? [];
  if (playlists.length === 0) return [];

  const playlistIds = playlists.map((p) => p.id);
  const { data: linkRows, error: linkErr } = await supabase
    .from('playlist_songs')
    .select('id, playlist_id, song_id, created_at, songs(*)')
    .in('playlist_id', playlistIds)
    .order('created_at', { ascending: true });

  if (linkErr) {
    throw new Error(linkErr.message);
  }

  const byPlaylist = new Map<string, Track[]>();
  for (const link of linkRows ?? []) {
    const pid = String(link.playlist_id);
    const rawSong = Array.isArray(link.songs) ? link.songs[0] : link.songs;
    if (!rawSong) continue;
    const list = byPlaylist.get(pid) ?? [];
    list.push(mapSongRowToTrack(rawSong as Record<string, any>));
    byPlaylist.set(pid, list);
  }

  return playlists.map((p) => ({
    id: String(p.id),
    name: String(p.name),
    user_id: String(p.user_id),
    created_at: p.created_at,
    tracks: byPlaylist.get(String(p.id)) ?? [],
  }));
}

export async function createPlaylistInSupabase(
  userId: string,
  name: string
): Promise<UserPlaylist> {
  const { data, error } = await supabase
    .from('playlists')
    .insert({ user_id: userId, name: name.trim() })
    .select('id, name, user_id, created_at')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return {
    id: String(data.id),
    name: String(data.name),
    user_id: String(data.user_id),
    created_at: data.created_at,
    tracks: [],
  };
}

export async function addSongToPlaylistInSupabase(
  playlistId: string,
  songId: string
): Promise<void> {
  const { error } = await supabase
    .from('playlist_songs')
    .insert({ playlist_id: playlistId, song_id: songId });

  if (error) {
    throw new Error(error.message);
  }
}

export async function removeSongFromPlaylistInSupabase(
  playlistId: string,
  songId: string
): Promise<void> {
  const { error } = await supabase
    .from('playlist_songs')
    .delete()
    .eq('playlist_id', playlistId)
    .eq('song_id', songId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function deletePlaylistInSupabase(playlistId: string): Promise<void> {
  const { error } = await supabase.from('playlists').delete().eq('id', playlistId);
  if (error) {
    throw new Error(error.message);
  }
}

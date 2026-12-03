import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import {
  AUDIO_DEVICES,
  AudioDevice,
  IMAGES,
  Track,
} from '../data/mockData';
import { useAuth } from './AuthContext';
import { apiUrl } from '../lib/supabase';
import {
  UserPlaylist,
  addSongToPlaylistInSupabase,
  createPlaylistInSupabase,
  deletePlaylistInSupabase,
  fetchSongsFromSupabase,
  fetchUserPlaylistsFromSupabase,
  removeSongFromPlaylistInSupabase,
} from '../services/musicService';

export type AudioQuality = 'Normal' | 'High' | 'Lossless';

const FALLBACK_TRACK: Track = {
  id: 'placeholder',
  title: 'Select a song',
  artist: 'Music Vault',
  artistId: 'music-vault',
  album: 'Music Vault',
  genre: 'Music',
  durationSec: 0,
  image: IMAGES.midnightEchoes,
  plays: '0 plays',
  lyrics: ['Select any track to start streaming from Music Vault'],
};

interface PlayerContextValue {
  songs: Track[];
  playlists: UserPlaylist[];
  loadingSongs: boolean;
  loadingPlaylists: boolean;
  songsError: string | null;
  currentTrack: Track;
  isPlaying: boolean;
  isBuffering: boolean;
  playbackError: string | null;
  isLiked: boolean;
  likedTrackIds: string[];
  followedArtistIds: string[];
  isShuffle: boolean;
  repeatMode: 'off' | 'all' | 'one';
  progressSec: number;
  durationSec: number;
  queue: Track[];
  activeDevice: AudioDevice;
  audioQuality: AudioQuality;
  offlineMode: boolean;
  crossfadeSec: number;
  toastMessage: string | null;
  refreshSongs: () => Promise<void>;
  refreshPlaylists: () => Promise<void>;
  isTrackLiked: (trackId: string) => boolean;
  isFollowingArtist: (artistId: string) => boolean;
  playTrack: (track: Track, queueTracks?: Track[]) => void;
  playCollection: (tracks: Track[], shuffle?: boolean) => void;
  togglePlay: () => void;
  toggleLike: (trackId?: string) => void;
  toggleFollowArtist: (artistId: string, artistName?: string) => void;
  createPlaylist: (name: string) => Promise<UserPlaylist | null>;
  deletePlaylist: (playlistId: string) => Promise<void>;
  addSongToPlaylist: (playlistId: string, track: Track) => Promise<void>;
  removeSongFromPlaylist: (playlistId: string, songId: string) => Promise<void>;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  seekTo: (sec: number) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  playNextInQueue: (track: Track) => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (id: string) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  setActiveDevice: (device: AudioDevice) => void;
  setAudioQuality: (quality: AudioQuality) => void;
  setOfflineMode: (enabled: boolean) => void;
  setCrossfadeSec: (sec: number) => void;
  showToast: (message: string) => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { session, user, profile } = useAuth();
  const audioPlayer = useAudioPlayer(null, { updateInterval: 250 });
  const audioStatus = useAudioPlayerStatus(audioPlayer);

  const [songs, setSongs] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<UserPlaylist[]>([]);
  const [loadingSongs, setLoadingSongs] = useState<boolean>(false);
  const [loadingPlaylists, setLoadingPlaylists] = useState<boolean>(false);
  const [songsError, setSongsError] = useState<string | null>(null);

  const [currentTrack, setCurrentTrack] = useState<Track>(FALLBACK_TRACK);
  const [likedTrackIds, setLikedTrackIds] = useState<string[]>([]);
  const [followedArtistIds, setFollowedArtistIds] = useState<string[]>([]);
  const [isShuffle, setIsShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');
  const [queue, setQueue] = useState<Track[]>([]);
  const [activeDevice, setActiveDeviceState] = useState<AudioDevice>(AUDIO_DEVICES[0]);
  const [audioQuality, setAudioQuality] = useState<AudioQuality>('High');
  const [offlineMode, setOfflineMode] = useState<boolean>(false);
  const [crossfadeSec, setCrossfadeSec] = useState<number>(4);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [seekPreviewSec, setSeekPreviewSec] = useState<number | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedSourceKeyRef = useRef<string | null>(null);
  const handledFinishRef = useRef<boolean>(false);
  const lastErrorShownRef = useRef<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch(() => {
      // Best effort audio mode configuration
    });
  }, []);

  const refreshSongs = useCallback(async () => {
    if (!session?.access_token || profile?.status !== 'approved') return;
    setLoadingSongs(true);
    setSongsError(null);
    try {
      const liveSongs = await fetchSongsFromSupabase();
      setSongs(liveSongs);
      if (liveSongs.length > 0) {
        setCurrentTrack((prev) =>
          prev.id === 'placeholder' ? liveSongs[0] : liveSongs.find((s) => s.id === prev.id) ?? prev
        );
        setQueue((prevQueue) =>
          prevQueue.length === 0 ? liveSongs.slice(1) : prevQueue
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load songs';
      setSongsError(msg);
    } finally {
      setLoadingSongs(false);
    }
  }, [profile?.status, session?.access_token]);

  const refreshPlaylists = useCallback(async () => {
    if (!user?.id || profile?.status !== 'approved') return;
    setLoadingPlaylists(true);
    try {
      const list = await fetchUserPlaylistsFromSupabase(user.id);
      setPlaylists(list);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load playlists';
      showToast(msg);
    } finally {
      setLoadingPlaylists(false);
    }
  }, [profile?.status, showToast, user?.id]);

  useEffect(() => {
    if (session?.access_token && profile?.status === 'approved' && !profile.is_admin) {
      refreshSongs();
      refreshPlaylists();
    } else if (!session) {
      try {
        audioPlayer.pause();
      } catch {
        // Ignore if not loaded
      }
      loadedSourceKeyRef.current = null;
      setSongs([]);
      setPlaylists([]);
      setQueue([]);
      setCurrentTrack(FALLBACK_TRACK);
    }
  }, [audioPlayer, profile?.is_admin, profile?.status, refreshPlaylists, refreshSongs, session]);

  useEffect(() => {
    if (audioStatus.error && audioStatus.error !== lastErrorShownRef.current) {
      lastErrorShownRef.current = audioStatus.error;
      showToast('Stream error — check backend server');
    } else if (!audioStatus.error) {
      lastErrorShownRef.current = null;
    }
  }, [audioStatus.error, showToast]);

  const startStreamingTrack = useCallback(
    (track: Track) => {
      if (!track.file_id) {
        showToast(`No stream file_id for "${track.title}"`);
        return;
      }
      if (!session?.access_token) {
        showToast('Sign in required to stream');
        return;
      }

      const streamUri = `${apiUrl}/stream/${encodeURIComponent(track.file_id)}`;
      const sourceKey = `${track.id}:${track.file_id}`;
      handledFinishRef.current = false;
      setSeekPreviewSec(null);

      try {
        audioPlayer.replace({
          uri: streamUri,
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          name: track.title,
        });
        loadedSourceKeyRef.current = sourceKey;
        audioPlayer.play();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Playback failed';
        showToast(msg);
      }
    },
    [audioPlayer, session?.access_token, showToast]
  );

  const playTrack = useCallback(
    (track: Track, queueTracks?: Track[]) => {
      setCurrentTrack(track);
      if (queueTracks) {
        const seen = new Set<string>([track.id]);
        const filtered = queueTracks.filter((t) => {
          if (seen.has(t.id)) return false;
          seen.add(t.id);
          return true;
        });
        setQueue(filtered);
      } else {
        setQueue((prev) => {
          const withoutCurrent = prev.filter((t) => t.id !== track.id);
          if (withoutCurrent.length > 0) return withoutCurrent;
          return songs.filter((s) => s.id !== track.id);
        });
      }
      startStreamingTrack(track);
    },
    [songs, startStreamingTrack]
  );

  const nextTrack = useCallback(() => {
    const pool = queue.length > 0 ? queue : songs.filter((s) => s.id !== currentTrack.id);
    if (pool.length === 0) return;

    const chosen =
      isShuffle && pool.length > 1
        ? pool[Math.floor(Math.random() * pool.length)]
        : pool[0];

    const remaining = pool.filter((t) => t.id !== chosen.id && t.id !== currentTrack.id);
    if (currentTrack.id !== 'placeholder') {
      remaining.push(currentTrack);
    }

    setCurrentTrack(chosen);
    setQueue(remaining);
    startStreamingTrack(chosen);
  }, [currentTrack, isShuffle, queue, songs, startStreamingTrack]);

  const prevTrack = useCallback(() => {
    if ((audioStatus.currentTime || 0) > 3) {
      audioPlayer.seekTo(0).catch(() => {});
      return;
    }

    const pool = songs.length > 0 ? songs : [currentTrack, ...queue];
    if (pool.length === 0) return;
    const idx = pool.findIndex((t) => t.id === currentTrack.id);
    const prev = pool[(idx - 1 + pool.length) % pool.length];
    if (!prev) return;
    playTrack(prev, pool.filter((t) => t.id !== prev.id));
  }, [audioPlayer, audioStatus.currentTime, currentTrack, playTrack, queue, songs]);

  useEffect(() => {
    if (!audioStatus.didJustFinish) {
      handledFinishRef.current = false;
      return;
    }
    if (handledFinishRef.current) return;
    handledFinishRef.current = true;

    if (repeatMode === 'one') {
      audioPlayer
        .seekTo(0)
        .then(() => audioPlayer.play())
        .catch(() => {});
      return;
    }

    if (repeatMode === 'all' || queue.length > 0 || songs.length > 1) {
      nextTrack();
    }
  }, [audioPlayer, audioStatus.didJustFinish, nextTrack, queue.length, repeatMode, songs.length]);

  const playCollection = useCallback(
    (tracks: Track[], shuffle = false) => {
      if (tracks.length === 0) return;
      const deduped: Track[] = [];
      const seen = new Set<string>();
      for (const t of tracks) {
        if (!seen.has(t.id)) {
          seen.add(t.id);
          deduped.push(t);
        }
      }
      const ordered = shuffle ? [...deduped].sort(() => Math.random() - 0.5) : deduped;
      if (shuffle) setIsShuffle(true);
      const [first, ...rest] = ordered;
      playTrack(first, rest);
    },
    [playTrack]
  );

  const togglePlay = useCallback(() => {
    if (currentTrack.id === 'placeholder') {
      if (songs.length > 0) {
        playTrack(songs[0]);
      } else {
        showToast('No tracks available yet');
      }
      return;
    }

    const expectedKey = `${currentTrack.id}:${currentTrack.file_id ?? ''}`;
    if (loadedSourceKeyRef.current !== expectedKey) {
      startStreamingTrack(currentTrack);
      return;
    }

    if (audioStatus.playing) {
      audioPlayer.pause();
    } else {
      audioPlayer.play();
    }
  }, [audioPlayer, audioStatus.playing, currentTrack, playTrack, showToast, songs, startStreamingTrack]);

  const seekTo = useCallback(
    (sec: number) => {
      const total = audioStatus.duration > 0 ? audioStatus.duration : currentTrack.durationSec;
      const clamped = Math.max(0, Math.min(Math.max(1, total), sec));
      setSeekPreviewSec(clamped);
      audioPlayer
        .seekTo(clamped)
        .catch(() => {})
        .finally(() => {
          setTimeout(() => setSeekPreviewSec(null), 300);
        });
    },
    [audioPlayer, audioStatus.duration, currentTrack.durationSec]
  );

  const isTrackLiked = useCallback(
    (trackId: string) => likedTrackIds.includes(trackId),
    [likedTrackIds]
  );

  const isFollowingArtist = useCallback(
    (artistId: string) => followedArtistIds.includes(artistId),
    [followedArtistIds]
  );

  const toggleLike = (trackId?: string) => {
    const targetId = trackId ?? currentTrack.id;
    if (targetId === 'placeholder') return;
    const alreadyLiked = likedTrackIds.includes(targetId);
    setLikedTrackIds((prev) =>
      alreadyLiked ? prev.filter((id) => id !== targetId) : [...prev, targetId]
    );
    showToast(alreadyLiked ? 'Removed from Liked Songs' : 'Added to Liked Songs');
  };

  const toggleFollowArtist = (artistId: string, artistName?: string) => {
    const following = followedArtistIds.includes(artistId);
    setFollowedArtistIds((prev) =>
      following ? prev.filter((id) => id !== artistId) : [...prev, artistId]
    );
    showToast(
      following ? `Unfollowed ${artistName ?? 'artist'}` : `Following ${artistName ?? 'artist'}`
    );
  };

  const createPlaylist = async (name: string): Promise<UserPlaylist | null> => {
    const trimmed = name.trim();
    if (!trimmed || !user?.id) return null;
    try {
      const created = await createPlaylistInSupabase(user.id, trimmed);
      setPlaylists((prev) => [created, ...prev]);
      showToast(`Created playlist "${trimmed}"`);
      return created;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create playlist';
      showToast(msg);
      return null;
    }
  };

  const deletePlaylist = async (playlistId: string) => {
    const previous = playlists;
    setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
    try {
      await deletePlaylistInSupabase(playlistId);
      showToast('Playlist deleted');
    } catch (err) {
      setPlaylists(previous);
      const msg = err instanceof Error ? err.message : 'Failed to delete playlist';
      showToast(msg);
    }
  };

  const addSongToPlaylist = async (playlistId: string, track: Track) => {
    const target = playlists.find((p) => p.id === playlistId);
    if (target?.tracks.some((t) => t.id === track.id)) {
      showToast(`Already in "${target.name}"`);
      return;
    }
    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? { ...p, tracks: [...p.tracks, track] } : p))
    );
    try {
      await addSongToPlaylistInSupabase(playlistId, track.id);
      showToast(`Added "${track.title}" to ${target?.name ?? 'playlist'}`);
    } catch (err) {
      setPlaylists((prev) =>
        prev.map((p) =>
          p.id === playlistId ? { ...p, tracks: p.tracks.filter((t) => t.id !== track.id) } : p
        )
      );
      const msg = err instanceof Error ? err.message : 'Failed to add song';
      showToast(msg);
    }
  };

  const removeSongFromPlaylist = async (playlistId: string, songId: string) => {
    const previous = playlists;
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId ? { ...p, tracks: p.tracks.filter((t) => t.id !== songId) } : p
      )
    );
    try {
      await removeSongFromPlaylistInSupabase(playlistId, songId);
      showToast('Removed from playlist');
    } catch (err) {
      setPlaylists(previous);
      const msg = err instanceof Error ? err.message : 'Failed to remove song';
      showToast(msg);
    }
  };

  const toggleShuffle = () => {
    setIsShuffle((s) => {
      showToast(!s ? 'Shuffle on' : 'Shuffle off');
      return !s;
    });
  };

  const cycleRepeat = () => {
    setRepeatMode((m) => {
      const next = m === 'off' ? 'all' : m === 'all' ? 'one' : 'off';
      showToast(
        next === 'off' ? 'Repeat off' : next === 'all' ? 'Repeat all' : 'Repeat current song'
      );
      return next;
    });
  };

  const playNextInQueue = (track: Track) => {
    setQueue((q) => [track, ...q.filter((item) => item.id !== track.id)]);
    showToast(`Playing "${track.title}" next`);
  };

  const addToQueue = (track: Track) => {
    setQueue((q) => {
      if (q.some((item) => item.id === track.id)) {
        showToast(`"${track.title}" is already in queue`);
        return q;
      }
      showToast(`Added "${track.title}" to queue`);
      return [...q, track];
    });
  };

  const removeFromQueue = (id: string) => {
    setQueue((q) => q.filter((item) => item.id !== id));
  };

  const moveQueueItem = (fromIndex: number, toIndex: number) => {
    setQueue((q) => {
      if (toIndex < 0 || toIndex >= q.length || fromIndex === toIndex) return q;
      const copy = [...q];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  };

  const clearQueue = () => {
    setQueue([]);
    showToast('Queue cleared');
  };

  const setActiveDevice = (device: AudioDevice) => {
    setActiveDeviceState(device);
    showToast(`Connected to ${device.name}`);
  };

  const progressSec =
    seekPreviewSec !== null ? Math.floor(seekPreviewSec) : Math.floor(audioStatus.currentTime || 0);
  const durationSec =
    audioStatus.duration > 0 ? Math.floor(audioStatus.duration) : currentTrack.durationSec;

  const isLiked = likedTrackIds.includes(currentTrack.id);

  return (
    <PlayerContext.Provider
      value={{
        songs,
        playlists,
        loadingSongs,
        loadingPlaylists,
        songsError,
        currentTrack,
        isPlaying: audioStatus.playing,
        isBuffering: audioStatus.isBuffering,
        playbackError: audioStatus.error,
        isLiked,
        likedTrackIds,
        followedArtistIds,
        isShuffle,
        repeatMode,
        progressSec,
        durationSec,
        queue,
        activeDevice,
        audioQuality,
        offlineMode,
        crossfadeSec,
        toastMessage,
        refreshSongs,
        refreshPlaylists,
        isTrackLiked,
        isFollowingArtist,
        playTrack,
        playCollection,
        togglePlay,
        toggleLike,
        toggleFollowArtist,
        createPlaylist,
        deletePlaylist,
        addSongToPlaylist,
        removeSongFromPlaylist,
        toggleShuffle,
        cycleRepeat,
        seekTo,
        nextTrack,
        prevTrack,
        playNextInQueue,
        addToQueue,
        removeFromQueue,
        moveQueueItem,
        clearQueue,
        setActiveDevice,
        setAudioQuality,
        setOfflineMode,
        setCrossfadeSec,
        showToast,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}

export function formatTime(sec: number): string {
  const safe = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

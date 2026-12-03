import React, { createContext, useContext, useState, useRef, useEffect } from 'react';

const PlayerContext = createContext();

export const PlayerProvider = ({ children }) => {
  const audioRef = useRef(new Audio());
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [serverStatus, setServerStatus] = useState('checking'); // 'ready', 'offline', 'checking'

  // Server health status ping on mount
  useEffect(() => {
    const checkServer = async () => {
      try {
        const res = await fetch('/health');
        if (res.ok) {
          const data = await res.json();
          setServerStatus('ready');
          console.log('[Health Check] Server is active:', data);
        } else {
          setServerStatus('offline');
        }
      } catch (err) {
        console.warn('[Health Check] Server unreachable:', err.message);
        setServerStatus('offline');
      }
    };

    checkServer();
    const interval = setInterval(checkServer, 30000); // Silent ping every 30s
    return () => clearInterval(interval);
  }, []);

  // Set audio volume initialization
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  // Audio Event Listeners (Timeupdate, Ended, LoadedMetadata)
  useEffect(() => {
    const audio = audioRef.current;

    const handleTimeUpdate = () => {
      setProgress(audio.currentTime);
    };

    const handleLoadedMetadata = () => {
      setDuration(audio.duration || 0);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      playNext();
    };

    const handleError = (e) => {
      console.error('[Audio Error] Failed to stream audio:', e);
      setIsPlaying(false);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
    };
  }, [currentIndex, queue]);

  // Play a specific track
  const playTrack = async (track, playlistQueue = null) => {
    if (!track) return;

    if (playlistQueue) {
      setQueue(playlistQueue);
      const idx = playlistQueue.findIndex(t => (t.id || t.telegram_file_id) === (track.id || track.telegram_file_id));
      setCurrentIndex(idx >= 0 ? idx : 0);
    } else if (queue.length === 0) {
      setQueue([track]);
      setCurrentIndex(0);
    }

    setCurrentTrack(track);

    // Stream URL pointing to express backend streaming proxy
    const streamUrl = track.telegram_file_id
      ? `/api/stream?file_id=${encodeURIComponent(track.telegram_file_id)}`
      : track.stream_url || 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3';

    audioRef.current.src = streamUrl;
    audioRef.current.load();

    try {
      await audioRef.current.play();
      setIsPlaying(true);
      
      // Update Browser MediaSession API
      updateMediaSession(track);

      // Record Playback in Supabase Backend
      if (track.id && !track.id.startsWith('yt-')) {
        recordPlayback(track.id);
      }
    } catch (err) {
      console.error('[Playback Error]:', err.message);
      setIsPlaying(false);
    }
  };

  // Record play event API call
  const recordPlayback = async (songId) => {
    try {
      await fetch(`/api/songs/${songId}/play`, { method: 'POST' });
    } catch (err) {
      console.warn('[Play Record Warning]:', err.message);
    }
  };

  // Browser MediaSession Integration
  const updateMediaSession = (track) => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album || 'Music Vault',
        artwork: [
          { src: track.cover_url, sizes: '512x512', type: 'image/jpeg' }
        ]
      });

      navigator.mediaSession.setActionHandler('play', togglePlay);
      navigator.mediaSession.setActionHandler('pause', togglePlay);
      navigator.mediaSession.setActionHandler('previoustrack', playPrev);
      navigator.mediaSession.setActionHandler('nexttrack', playNext);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details.seekTime !== undefined) {
          seek(details.seekTime);
        }
      });
    }
  };

  // Toggle Play / Pause
  const togglePlay = () => {
    if (!currentTrack) return;

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch(err => console.error('[Play Error]:', err));
    }
  };

  // Play Next Song in Queue
  const playNext = () => {
    if (queue.length === 0) return;
    const nextIdx = (currentIndex + 1) % queue.length;
    setCurrentIndex(nextIdx);
    playTrack(queue[nextIdx], queue);
  };

  // Play Previous Song in Queue
  const playPrev = () => {
    if (queue.length === 0) return;
    const prevIdx = (currentIndex - 1 + queue.length) % queue.length;
    setCurrentIndex(prevIdx);
    playTrack(queue[prevIdx], queue);
  };

  // Seek time in seconds
  const seek = (timeInSeconds) => {
    if (audioRef.current) {
      audioRef.current.currentTime = timeInSeconds;
      setProgress(timeInSeconds);
    }
  };

  // Set Volume
  const changeVolume = (val) => {
    const newVol = parseFloat(val);
    setVolumeState(newVol);
    if (newVol > 0 && isMuted) setIsMuted(false);
  };

  // Toggle Mute
  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        progress,
        duration,
        volume,
        isMuted,
        queue,
        serverStatus,
        playTrack,
        togglePlay,
        playNext,
        playPrev,
        seek,
        setVolume: changeVolume,
        toggleMute
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
};

export const usePlayer = () => useContext(PlayerContext);

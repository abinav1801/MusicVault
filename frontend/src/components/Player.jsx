import React, { useState } from 'react';
import { 
  Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, 
  Volume2, VolumeX, Heart, ListMusic, Radio, Music
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

// Helper to format duration in MM:SS
const formatTime = (secs) => {
  if (isNaN(secs) || secs === null || secs === undefined) return '0:00';
  const minutes = Math.floor(secs / 60);
  const remainingSeconds = Math.floor(secs % 60);
  return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
};

export default function Player() {
  const {
    currentTrack,
    isPlaying,
    progress,
    duration,
    volume,
    isMuted,
    togglePlay,
    playNext,
    playPrev,
    seek,
    setVolume,
    toggleMute
  } = usePlayer();

  const [isLiked, setIsLiked] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [isRepeat, setIsRepeat] = useState(false);

  if (!currentTrack) {
    return (
      <footer className="h-20 bg-[#000000] border-t border-[#282828] px-6 flex items-center justify-between text-[#b3b3b3] select-none sticky bottom-0 z-30">
        <div className="flex items-center space-x-3">
          <div className="w-14 h-14 rounded bg-[#181818] flex items-center justify-center border border-[#282828]">
            <Music className="w-6 h-6 text-gray-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-400">No track playing</p>
            <p className="text-xs text-gray-600">Select any song from your vault shelves</p>
          </div>
        </div>
      </footer>
    );
  }

  const progressPercent = duration > 0 ? (progress / duration) * 100 : 0;

  return (
    <footer className="h-20 bg-[#000000] border-t border-[#282828] px-4 md:px-6 flex items-center justify-between select-none sticky bottom-0 z-30">
      {/* 1. Left Track Information */}
      <div className="flex items-center space-x-3 w-1/4 min-w-[180px]">
        <img
          src={currentTrack.cover_url || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80'}
          alt={currentTrack.title}
          className="w-14 h-14 rounded object-cover bg-[#282828] shadow shrink-0"
        />
        <div className="truncate pr-2">
          <h4 className="text-sm font-bold text-white hover:underline cursor-pointer truncate">
            {currentTrack.title}
          </h4>
          <p className="text-xs text-[#b3b3b3] hover:underline cursor-pointer truncate">
            {currentTrack.artist}
          </p>
        </div>
        <button
          onClick={() => setIsLiked(!isLiked)}
          className="text-[#b3b3b3] hover:text-white transition-colors p-1"
        >
          <Heart className={`w-5 h-5 ${isLiked ? 'text-[#1db954] fill-[#1db954]' : ''}`} />
        </button>
      </div>

      {/* 2. Center Player Controls & Seek Scrubber */}
      <div className="flex flex-col items-center justify-center max-w-xl w-2/4 px-4 space-y-1.5">
        {/* Playback Buttons */}
        <div className="flex items-center space-x-5">
          <button 
            onClick={() => setIsShuffle(!isShuffle)}
            className={`transition-colors ${isShuffle ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'}`}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button 
            onClick={playPrev} 
            className="text-[#b3b3b3] hover:text-white transition-colors"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>

          <button
            onClick={togglePlay}
            className="w-9 h-9 rounded-full bg-white hover:scale-105 active:scale-95 text-black flex items-center justify-center transition-transform shadow-md"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-black" />
            ) : (
              <Play className="w-5 h-5 fill-black ml-0.5" />
            )}
          </button>

          <button 
            onClick={playNext} 
            className="text-[#b3b3b3] hover:text-white transition-colors"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>

          <button 
            onClick={() => setIsRepeat(!isRepeat)}
            className={`transition-colors ${isRepeat ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'}`}
          >
            <Repeat className="w-4 h-4" />
          </button>
        </div>

        {/* Seek Progress Bar */}
        <div className="w-full flex items-center space-x-2 text-xs text-[#b3b3b3] font-mono">
          <span className="w-10 text-right">{formatTime(progress)}</span>
          
          <div className="relative flex-1 flex items-center group">
            <input
              type="range"
              min="0"
              max={duration || 100}
              value={progress || 0}
              onChange={(e) => seek(parseFloat(e.target.value))}
              className="w-full h-1 bg-[#4d4d4d] group-hover:bg-[#5e5e5e] rounded-lg appearance-none cursor-pointer accent-[#1db954]"
            />
            {/* Filled Progress Highlight */}
            <div
              className="absolute left-0 top-0 h-1 bg-white group-hover:bg-[#1db954] rounded-lg pointer-events-none transition-colors"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <span className="w-10">{formatTime(duration)}</span>
        </div>
      </div>

      {/* 3. Right Volume & Extra Controls */}
      <div className="flex items-center justify-end space-x-3 w-1/4 min-w-[150px]">
        <button className="text-[#b3b3b3] hover:text-white transition-colors">
          <Radio className="w-4 h-4" />
        </button>
        <button className="text-[#b3b3b3] hover:text-white transition-colors">
          <ListMusic className="w-4 h-4" />
        </button>

        {/* Volume Slider */}
        <div className="flex items-center space-x-2 w-28 group">
          <button onClick={toggleMute} className="text-[#b3b3b3] hover:text-white transition-colors">
            {isMuted || volume === 0 ? (
              <VolumeX className="w-5 h-5 text-red-400" />
            ) : (
              <Volume2 className="w-5 h-5" />
            )}
          </button>

          <div className="relative flex-1 flex items-center">
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(e.target.value)}
              className="w-full h-1 bg-[#4d4d4d] group-hover:bg-[#5e5e5e] rounded-lg appearance-none cursor-pointer accent-[#1db954]"
            />
            <div
              className="absolute left-0 top-0 h-1 bg-white group-hover:bg-[#1db954] rounded-lg pointer-events-none transition-colors"
              style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}
            />
          </div>
        </div>
      </div>
    </footer>
  );
}

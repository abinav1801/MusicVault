import React from 'react';
import { Play, Pause } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export default function SongCard({ song, playlistQueue = [] }) {
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer();

  const isCurrentSong = currentTrack && (currentTrack.id === song.id || currentTrack.telegram_file_id === song.telegram_file_id);
  const isThisPlaying = isCurrentSong && isPlaying;

  const handlePlayClick = (e) => {
    e.stopPropagation();
    if (isCurrentSong) {
      togglePlay();
    } else {
      playTrack(song, playlistQueue.length > 0 ? playlistQueue : [song]);
    }
  };

  return (
    <div 
      onClick={handlePlayClick}
      className="group relative bg-[#181818] hover:bg-[#282828] p-4 rounded-lg transition-all duration-300 cursor-pointer shadow-md hover:shadow-2xl flex flex-col justify-between"
    >
      {/* Cover Image Container */}
      <div className="relative aspect-square w-full mb-4 rounded-md overflow-hidden bg-[#282828] shadow-lg">
        <img
          src={song.cover_url || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80'}
          alt={song.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />

        {/* Hover / Playing Green Play Button Overlay */}
        <button
          onClick={handlePlayClick}
          aria-label={isThisPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
          className={`absolute bottom-3 right-3 w-12 h-12 bg-[#1db954] hover:bg-[#1ed760] text-black rounded-full flex items-center justify-center shadow-xl transition-all duration-300 transform ${
            isCurrentSong 
              ? 'opacity-100 translate-y-0 scale-100' 
              : 'opacity-0 group-hover:opacity-100 translate-y-3 group-hover:translate-y-0 scale-95 hover:scale-105'
          }`}
        >
          {isThisPlaying ? (
            <Pause className="w-6 h-6 fill-black" />
          ) : (
            <Play className="w-6 h-6 fill-black ml-0.5" />
          )}
        </button>

        {/* Playing Indicator Equalizer Glow */}
        {isThisPlaying && (
          <div className="absolute top-2 left-2 bg-[#1db954]/90 text-black text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider shadow">
            Playing
          </div>
        )}
      </div>

      {/* Details */}
      <div className="space-y-1">
        <h3 className={`font-bold text-base truncate ${isCurrentSong ? 'text-[#1db954]' : 'text-white'}`}>
          {song.title}
        </h3>
        <p className="text-sm text-[#b3b3b3] truncate line-clamp-2">
          {song.artist}
        </p>
        {song.play_count !== undefined && (
          <p className="text-[11px] text-gray-500 font-medium pt-1">
            {song.play_count} plays
          </p>
        )}
      </div>
    </div>
  );
}

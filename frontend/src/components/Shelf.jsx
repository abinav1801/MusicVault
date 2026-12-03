import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import SongCard from './SongCard';

export default function Shelf({ title, description, songs = [], isMix = false }) {
  const scrollContainerRef = useRef(null);

  const scroll = (direction) => {
    if (scrollContainerRef.current) {
      const scrollAmount = direction === 'left' ? -600 : 600;
      scrollContainerRef.current.scrollBy({
        left: scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  if (!songs || songs.length === 0) return null;

  return (
    <section className="space-y-3 mb-8">
      {/* Shelf Header */}
      <div className="flex items-end justify-between px-2">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight hover:underline cursor-pointer">
            {title}
          </h2>
          {description && (
            <p className="text-sm font-medium text-[#b3b3b3] mt-0.5">
              {description}
            </p>
          )}
        </div>

        {/* Scroll Arrows */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => scroll('left')}
            aria-label="Scroll left"
            className="w-8 h-8 rounded-full bg-[#181818] hover:bg-[#282828] text-[#b3b3b3] hover:text-white flex items-center justify-center transition-colors border border-[#282828]"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => scroll('right')}
            aria-label="Scroll right"
            className="w-8 h-8 rounded-full bg-[#181818] hover:bg-[#282828] text-[#b3b3b3] hover:text-white flex items-center justify-center transition-colors border border-[#282828]"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Horizontal Scroll Shelf Container */}
      <div
        ref={scrollContainerRef}
        className="flex space-x-5 overflow-x-auto no-scrollbar scroll-smooth pb-4 pt-1 px-1 -mx-1"
      >
        {songs.map((song, idx) => (
          <div key={song.id || `${song.telegram_file_id}-${idx}`} className="w-48 shrink-0">
            <SongCard song={song} playlistQueue={songs} />
          </div>
        ))}
      </div>
    </section>
  );
}

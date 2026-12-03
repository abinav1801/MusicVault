import React from 'react';
import { Search, ChevronLeft, ChevronRight, Activity, User, Sparkles } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export default function Header({ searchQuery, setSearchQuery, currentView, setCurrentView }) {
  const { serverStatus } = usePlayer();

  return (
    <header className="h-16 px-8 flex items-center justify-between bg-[#121212]/90 backdrop-blur-md sticky top-0 z-20 border-b border-[#282828]/50">
      {/* Left controls: Nav arrows & Search bar */}
      <div className="flex items-center space-x-4 flex-1 max-w-xl">
        <div className="flex items-center space-x-2">
          <button 
            onClick={() => setCurrentView('home')}
            className="w-8 h-8 rounded-full bg-[#000000]/60 hover:bg-[#282828] flex items-center justify-center text-[#b3b3b3] hover:text-white transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button 
            className="w-8 h-8 rounded-full bg-[#000000]/60 hover:bg-[#282828] flex items-center justify-center text-[#b3b3b3] hover:text-white transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Search Input Bar */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (currentView !== 'search' && e.target.value.trim().length > 0) {
                setCurrentView('search');
              }
            }}
            placeholder="What do you want to play? (Title, Artist, Album)"
            className="w-full bg-[#242424] hover:bg-[#2a2a2a] focus:bg-[#2a2a2a] text-white text-sm rounded-full pl-10 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-white/20 transition-all placeholder-gray-400"
          />
        </div>
      </div>

      {/* Right controls: Health status indicator & Profile */}
      <div className="flex items-center space-x-4">
        {/* Server Status Health Indicator */}
        <div className="flex items-center space-x-2 bg-[#181818] border border-[#282828] px-3 py-1.5 rounded-full shadow-inner">
          <div className="relative flex h-2.5 w-2.5">
            {serverStatus === 'ready' ? (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </>
            ) : serverStatus === 'checking' ? (
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-400 animate-pulse"></span>
            ) : (
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
            )}
          </div>
          <span className="text-xs font-semibold text-gray-300">
            {serverStatus === 'ready' ? 'Server Ready' : serverStatus === 'checking' ? 'Connecting...' : 'Backend Offline'}
          </span>
        </div>

        {/* Premium Badge */}
        <div className="hidden md:flex items-center space-x-1 bg-[#1db954]/10 border border-[#1db954]/30 px-3 py-1.5 rounded-full text-xs font-bold text-[#1db954]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ad-Free Pro</span>
        </div>

        {/* User Profile */}
        <div className="w-9 h-9 rounded-full bg-[#282828] border border-white/10 flex items-center justify-center text-white cursor-pointer hover:scale-105 transition-transform">
          <User className="w-5 h-5 text-gray-300" />
        </div>
      </div>
    </header>
  );
}

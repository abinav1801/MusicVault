import React from 'react';
import { Home, Search, Library, Repeat, PlusCircle, Heart, Disc, Music2 } from 'lucide-react';

export default function Sidebar({ currentView, setCurrentView, onOpenUpload }) {
  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'library', label: 'Your Library', icon: Library },
    { id: 'on-repeat', label: 'On Repeat', icon: Repeat },
  ];

  return (
    <aside className="w-64 bg-[#000000] flex flex-col justify-between p-4 h-full border-r border-[#181818] select-none shrink-0">
      <div className="space-y-6">
        {/* Brand Logo */}
        <div className="flex items-center space-x-3 px-3 py-2 cursor-pointer" onClick={() => setCurrentView('home')}>
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#1db954] to-emerald-300 flex items-center justify-center shadow-lg shadow-emerald-900/30">
            <Music2 className="w-6 h-6 text-black stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white flex items-center gap-1.5">
              Music Vault
            </h1>
            <p className="text-[10px] text-emerald-400 font-semibold tracking-wider uppercase">Ad-Free Streamer</p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentView(item.id)}
                className={`w-full flex items-center space-x-4 px-3 py-3 rounded-md font-semibold text-sm transition-all duration-200 ${
                  isActive
                    ? 'bg-[#282828] text-white shadow-sm'
                    : 'text-[#b3b3b3] hover:text-white hover:bg-[#181818]'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-[#1db954]' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <hr className="border-[#282828] mx-2" />

        {/* Quick Actions & Playlists */}
        <div className="space-y-3 px-1">
          <p className="text-xs font-bold text-[#b3b3b3] uppercase tracking-wider px-2">Telegram Storage</p>
          
          <button
            onClick={onOpenUpload}
            className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-md text-sm font-semibold text-[#b3b3b3] hover:text-white hover:bg-[#181818] transition-colors group"
          >
            <div className="w-8 h-8 rounded bg-[#282828] group-hover:bg-[#1db954] transition-colors flex items-center justify-center">
              <PlusCircle className="w-5 h-5 group-hover:text-black transition-colors" />
            </div>
            <span>Add Telegram Track</span>
          </button>

          <button
            onClick={() => setCurrentView('on-repeat')}
            className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-md text-sm font-semibold text-[#b3b3b3] hover:text-white hover:bg-[#181818] transition-colors group"
          >
            <div className="w-8 h-8 rounded bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center">
              <Heart className="w-4 h-4 text-white fill-white" />
            </div>
            <span>Liked Songs</span>
          </button>
        </div>
      </div>

      {/* Storage Footer Info */}
      <div className="p-3 bg-[#121212] rounded-lg border border-[#282828]/60 space-y-1">
        <div className="flex items-center space-x-2 text-xs text-[#b3b3b3]">
          <Disc className="w-4 h-4 text-[#1db954] animate-spin-slow" />
          <span className="font-semibold text-white">Private Channel ID</span>
        </div>
        <p className="text-[11px] font-mono text-gray-400 text-ellipsis overflow-hidden truncate">
          -1004421998887
        </p>
      </div>
    </aside>
  );
}

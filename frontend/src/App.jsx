import React, { useState, useEffect } from 'react';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Shelf from './components/Shelf';
import SongCard from './components/SongCard';
import Player from './components/Player';
import UploadModal from './components/UploadModal';
import { Sparkles, Music, Play, Radio, Flame } from 'lucide-react';

function AppContent() {
  const [currentView, setCurrentView] = useState('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [shelves, setShelves] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [loadingShelves, setLoadingShelves] = useState(true);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const { playTrack } = usePlayer();

  // Fetch Shelves from Backend API
  const fetchShelves = async () => {
    setLoadingShelves(true);
    try {
      const res = await fetch('/api/shelves');
      if (res.ok) {
        const data = await res.json();
        if (data.shelves) {
          setShelves(data.shelves);
        }
      }
    } catch (err) {
      console.warn('[App] Failed to fetch shelves:', err.message);
    } finally {
      setLoadingShelves(false);
    }
  };

  useEffect(() => {
    fetchShelves();
  }, []);

  // Handle Search Query filtering
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const delaySearch = setTimeout(async () => {
      try {
        const res = await fetch(`/api/songs?q=${encodeURIComponent(searchQuery)}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.songs || []);
        }
      } catch (err) {
        console.error('[Search Error]:', err.message);
      }
    }, 250);

    return () => clearTimeout(delaySearch);
  }, [searchQuery]);

  return (
    <div className="flex flex-col h-screen bg-[#000000] text-white overflow-hidden">
      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <Sidebar
          currentView={currentView}
          setCurrentView={setCurrentView}
          onOpenUpload={() => setIsUploadOpen(true)}
        />

        {/* Main Content Area */}
        <main className="flex-1 flex flex-col overflow-hidden bg-gradient-to-b from-[#1a1a2e] via-[#121212] to-[#121212]">
          {/* Header Bar */}
          <Header
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            currentView={currentView}
            setCurrentView={setCurrentView}
          />

          {/* Scrollable Main Area */}
          <div className="flex-1 overflow-y-auto px-8 py-6 space-y-8 no-scrollbar">
            
            {/* View 1: SEARCH RESULTS */}
            {currentView === 'search' || searchQuery.trim().length > 0 ? (
              <section className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-3xl font-extrabold text-white tracking-tight">
                    Search Results {searchQuery ? `for "${searchQuery}"` : ''}
                  </h2>
                  <span className="text-sm font-medium text-gray-400">
                    {searchResults.length} tracks found
                  </span>
                </div>

                {searchResults.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
                    {searchResults.map((song) => (
                      <SongCard key={song.id || song.telegram_file_id} song={song} playlistQueue={searchResults} />
                    ))}
                  </div>
                ) : (
                  <div className="py-16 text-center space-y-3 bg-[#181818]/60 rounded-2xl border border-[#282828]">
                    <Music className="w-12 h-12 mx-auto text-gray-600" />
                    <p className="text-lg font-semibold text-gray-400">No matching tracks found</p>
                    <p className="text-xs text-gray-500">Try searching for artists like "Anirudh", "A.R. Rahman" or "Jailer"</p>
                  </div>
                )}
              </section>
            ) : currentView === 'on-repeat' ? (
              /* View 2: ON REPEAT / LIKED */
              <section className="space-y-6">
                <div className="flex items-end space-x-6 bg-gradient-to-r from-emerald-900/60 to-black p-8 rounded-3xl border border-emerald-500/20 shadow-2xl">
                  <div className="w-40 h-40 rounded-2xl bg-gradient-to-tr from-[#1db954] to-emerald-300 flex items-center justify-center shadow-2xl shrink-0">
                    <Flame className="w-20 h-20 text-black fill-black" />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">Vault Analytics</p>
                    <h1 className="text-5xl font-black text-white tracking-tight">On Repeat</h1>
                    <p className="text-sm text-gray-300">Your top played tracks calculated dynamically from Supabase play history.</p>
                  </div>
                </div>

                {shelves.find(s => s.id === 'shelf-on-repeat')?.items ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
                    {shelves.find(s => s.id === 'shelf-on-repeat').items.map((song) => (
                      <SongCard key={song.id || song.telegram_file_id} song={song} playlistQueue={shelves.find(s => s.id === 'shelf-on-repeat').items} />
                    ))}
                  </div>
                ) : null}
              </section>
            ) : (
              /* View 3: HOME SPOTIFY SHELVES */
              <>
                {/* Hero Greeting Banner */}
                <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-emerald-950 via-[#181818] to-purple-950 p-8 border border-white/10 shadow-2xl">
                  <div className="relative z-10 max-w-2xl space-y-4">
                    <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Telegram Proxy Streaming Engaged</span>
                    </div>
                    <h1 className="text-4xl md:text-5xl font-extrabold text-white tracking-tight">
                      Good Evening
                    </h1>
                    <p className="text-sm text-gray-300 leading-relaxed">
                      Stream your private Telegram audio vault with full HTTP Range scrubbing support, dynamic YTMusic album art enrichment, and zero audio ads.
                    </p>
                    <div className="flex items-center space-x-4 pt-2">
                      <button
                        onClick={() => {
                          const firstShelf = shelves[0];
                          if (firstShelf && firstShelf.items && firstShelf.items[0]) {
                            playTrack(firstShelf.items[0], firstShelf.items);
                          }
                        }}
                        className="bg-[#1db954] hover:bg-[#1ed760] text-black font-extrabold px-6 py-3 rounded-full flex items-center space-x-2 transition-transform hover:scale-105 shadow-xl"
                      >
                        <Play className="w-5 h-5 fill-black" />
                        <span>Play Vault Hits</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Render Spotify Shelves */}
                {loadingShelves ? (
                  <div className="py-20 text-center space-y-3">
                    <div className="w-10 h-10 border-4 border-[#1db954] border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-sm font-semibold text-gray-400">Loading your Music Vault shelves...</p>
                  </div>
                ) : (
                  shelves.map((shelf) => {
                    if (shelf.type === 'mixes') {
                      return (
                        <section key={shelf.id} className="space-y-3 mb-8">
                          <h2 className="text-2xl font-bold text-white tracking-tight">{shelf.title}</h2>
                          <p className="text-sm text-[#b3b3b3]">{shelf.description}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 pt-2">
                            {shelf.items.map((mix) => (
                              <div
                                key={mix.id}
                                onClick={() => mix.songs && mix.songs[0] && playTrack(mix.songs[0], mix.songs)}
                                className="bg-[#181818] hover:bg-[#282828] p-5 rounded-2xl border border-[#282828] transition-all cursor-pointer flex items-center space-x-4 group shadow-lg"
                              >
                                <img
                                  src={mix.cover_url}
                                  alt={mix.title}
                                  className="w-20 h-20 rounded-xl object-cover shadow-md group-hover:scale-105 transition-transform"
                                />
                                <div className="space-y-1 truncate">
                                  <h3 className="font-bold text-base text-white group-hover:text-[#1db954] transition-colors truncate">
                                    {mix.title}
                                  </h3>
                                  <p className="text-xs text-gray-400 truncate">{mix.subtitle}</p>
                                  <span className="text-[10px] bg-[#282828] text-emerald-400 px-2 py-0.5 rounded-full font-mono inline-block">
                                    {mix.track_count} tracks
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </section>
                      );
                    }

                    return (
                      <Shelf
                        key={shelf.id}
                        title={shelf.title}
                        description={shelf.description}
                        songs={shelf.items}
                      />
                    );
                  })
                )}
              </>
            )}

          </div>
        </main>
      </div>

      {/* Persistent Bottom Sticky Player */}
      <Player />

      {/* Upload Telegram Track Modal */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onSongAdded={() => {
          fetchShelves();
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <PlayerProvider>
      <AppContent />
    </PlayerProvider>
  );
}

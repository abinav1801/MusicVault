import React, { useState } from 'react';
import { X, UploadCloud, Music, Sparkles, CheckCircle2 } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export default function UploadModal({ isOpen, onClose, onSongAdded }) {
  const [fileId, setFileId] = useState('');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fileId.trim() || !title.trim()) {
      setErrorMsg('Telegram File ID and Track Title are required.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/songs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telegram_file_id: fileId.trim(),
          title: title.trim(),
          artist: artist.trim() || 'Unknown Artist',
          album: album.trim() || 'Single'
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMsg(`Successfully cataloged "${data.song.title}" in Supabase!`);
        setTimeout(() => {
          onSongAdded(data.song);
          onClose();
          setFileId('');
          setTitle('');
          setArtist('');
          setAlbum('');
          setSuccessMsg('');
        }, 1200);
      } else {
        setErrorMsg(data.error || 'Failed to catalog song.');
      }
    } catch (err) {
      setErrorMsg(`Network Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#181818] border border-[#282828] w-full max-w-md rounded-2xl p-6 space-y-5 shadow-2xl relative">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[#b3b3b3] hover:text-white p-1 rounded-full hover:bg-[#282828] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full bg-[#1db954]/20 text-[#1db954] flex items-center justify-center">
            <UploadCloud className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-white">Add Telegram Track</h3>
            <p className="text-xs text-[#b3b3b3]">Sync file ID to Supabase catalog</p>
          </div>
        </div>

        {errorMsg && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs p-3 rounded-lg">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs p-3 rounded-lg flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1">
              Telegram File ID *
            </label>
            <input
              type="text"
              value={fileId}
              onChange={(e) => setFileId(e.target.value)}
              placeholder="e.g. BQACAgUAAx0..."
              className="w-full bg-[#242424] border border-[#282828] focus:border-[#1db954] rounded-lg px-3 py-2 text-sm text-white focus:outline-none transition-colors placeholder-gray-500 font-mono"
              required
            />
            <p className="text-[10px] text-gray-500 mt-1">From Telegram Audio object in Chat ID -1004421998887</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1">
              Track Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Leo - Ordinary Person"
              className="w-full bg-[#242424] border border-[#282828] focus:border-[#1db954] rounded-lg px-3 py-2 text-sm text-white focus:outline-none transition-colors placeholder-gray-500"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Artist Name
              </label>
              <input
                type="text"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                placeholder="e.g. Anirudh"
                className="w-full bg-[#242424] border border-[#282828] focus:border-[#1db954] rounded-lg px-3 py-2 text-sm text-white focus:outline-none transition-colors placeholder-gray-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Album
              </label>
              <input
                type="text"
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                placeholder="e.g. Leo OST"
                className="w-full bg-[#242424] border border-[#282828] focus:border-[#1db954] rounded-lg px-3 py-2 text-sm text-white focus:outline-none transition-colors placeholder-gray-500"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#1db954] hover:bg-[#1ed760] text-black font-bold py-3 px-4 rounded-full transition-colors flex items-center justify-center space-x-2 shadow-lg disabled:opacity-50"
            >
              {loading ? (
                <span>Scraping YTMusic & Cataloging...</span>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 fill-black" />
                  <span>Enrich & Save to Supabase</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

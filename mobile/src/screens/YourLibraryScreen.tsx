import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { IMAGES, Track } from '../data/mockData';
import { formatTime, usePlayer } from '../context/PlayerContext';
import { colors, radius, spacing, typography } from '../theme/tokens';

interface YourLibraryScreenProps {
  onOpenSearch: () => void;
  onOpenNowPlaying: () => void;
  onOpenArtist: (artistId: string) => void;
}

type LibFilter = 'all' | 'playlist' | 'liked';

export function YourLibraryScreen({
  onOpenSearch,
  onOpenNowPlaying,
}: YourLibraryScreenProps) {
  const [filter, setFilter] = useState<LibFilter>('all');
  const [sortByAlpha, setSortByAlpha] = useState(false);
  const [isGridView, setIsGridView] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [playlistName, setPlaylistName] = useState('');
  const [creating, setCreating] = useState(false);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [showAddSongModal, setShowAddSongModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const {
    songs,
    playlists,
    loadingPlaylists,
    refreshPlaylists,
    likedTrackIds,
    currentTrack,
    createPlaylist,
    deletePlaylist,
    addSongToPlaylist,
    removeSongFromPlaylist,
    playTrack,
    playCollection,
    showToast,
  } = usePlayer();

  const likedTracks = useMemo(
    () => songs.filter((s) => likedTrackIds.includes(s.id)),
    [likedTrackIds, songs]
  );

  const sortedPlaylists = useMemo(() => {
    return [...playlists].sort((a, b) => {
      if (sortByAlpha) return a.name.localeCompare(b.name);
      return (b.created_at || '').localeCompare(a.created_at || '');
    });
  }, [playlists, sortByAlpha]);

  const activePlaylist = useMemo(() => {
    if (!selectedPlaylistId) return null;
    if (selectedPlaylistId === 'liked-songs') {
      return {
        id: 'liked-songs',
        name: 'Liked Songs',
        user_id: '',
        tracks: likedTracks,
        isLiked: true,
      };
    }
    const found = playlists.find((p) => p.id === selectedPlaylistId);
    return found ? { ...found, isLiked: false } : null;
  }, [likedTracks, playlists, selectedPlaylistId]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshPlaylists();
    } finally {
      setRefreshing(false);
    }
  };

  const handleCreatePlaylist = async () => {
    if (!playlistName.trim() || creating) return;
    setCreating(true);
    try {
      const created = await createPlaylist(playlistName);
      setPlaylistName('');
      setShowCreateModal(false);
      if (created) {
        setSelectedPlaylistId(created.id);
      }
    } finally {
      setCreating(false);
    }
  };

  if (activePlaylist) {
    return (
      <>
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
          <LinearGradient
            colors={[
              activePlaylist.isLiked ? 'rgba(30, 50, 100, 0.7)' : 'rgba(29, 185, 84, 0.25)',
              colors.surface,
            ]}
            style={styles.detailHero}
          >
            <View style={styles.detailTopRow}>
              <Pressable
                style={styles.backBtn}
                onPress={() => setSelectedPlaylistId(null)}
                accessibilityLabel="Back to Library"
              >
                <MaterialIcons name="arrow-back" size={22} color={colors.onSurface} />
              </Pressable>
              {!activePlaylist.isLiked && (
                <Pressable
                  style={styles.backBtn}
                  onPress={async () => {
                    const id = activePlaylist.id;
                    setSelectedPlaylistId(null);
                    await deletePlaylist(id);
                  }}
                  accessibilityLabel="Delete playlist"
                >
                  <MaterialIcons name="delete-outline" size={22} color={colors.error} />
                </Pressable>
              )}
            </View>

            <Text style={styles.detailTitle}>{activePlaylist.name}</Text>
            <Text style={styles.detailSub}>
              {activePlaylist.tracks.length}{' '}
              {activePlaylist.tracks.length === 1 ? 'song' : 'songs'}
            </Text>

            <View style={styles.detailActions}>
              <Pressable
                style={[
                  styles.playAllBtn,
                  activePlaylist.tracks.length === 0 && { opacity: 0.4 },
                ]}
                disabled={activePlaylist.tracks.length === 0}
                onPress={() => {
                  playCollection(activePlaylist.tracks);
                  onOpenNowPlaying();
                }}
              >
                <MaterialIcons name="play-arrow" size={22} color={colors.onPrimary} />
                <Text style={styles.playAllText}>Play</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.shuffleBtn,
                  activePlaylist.tracks.length === 0 && { opacity: 0.4 },
                ]}
                disabled={activePlaylist.tracks.length === 0}
                onPress={() => {
                  playCollection(activePlaylist.tracks, true);
                  onOpenNowPlaying();
                }}
              >
                <MaterialIcons name="shuffle" size={20} color={colors.onSurface} />
                <Text style={styles.shuffleBtnText}>Shuffle</Text>
              </Pressable>

              {!activePlaylist.isLiked && (
                <Pressable
                  style={styles.addSongsBtn}
                  onPress={() => setShowAddSongModal(true)}
                >
                  <MaterialIcons name="add" size={20} color={colors.primary} />
                  <Text style={styles.addSongsText}>Add songs</Text>
                </Pressable>
              )}
            </View>
          </LinearGradient>

          <View style={styles.list}>
            {activePlaylist.tracks.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.rowSub}>
                  {activePlaylist.isLiked
                    ? 'Tap the heart on any song to save it here.'
                    : 'This playlist is empty. Tap "Add songs" to add tracks from your vault.'}
                </Text>
              </View>
            ) : (
              activePlaylist.tracks.map((song, idx) => (
                <View key={`${song.id}-${idx}`} style={styles.playlistSongRow}>
                  <Pressable
                    style={styles.playlistSongMain}
                    onPress={() => {
                      playTrack(song, activePlaylist.tracks);
                      onOpenNowPlaying();
                    }}
                  >
                    <Image source={{ uri: song.image }} style={styles.songThumb} />
                    <View style={styles.rowText}>
                      <Text
                        style={[
                          styles.rowTitle,
                          currentTrack.id === song.id && { color: colors.primary },
                        ]}
                        numberOfLines={1}
                      >
                        {song.title}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {song.artist}
                        {song.durationSec > 0 ? ` • ${formatTime(song.durationSec)}` : ''}
                      </Text>
                    </View>
                  </Pressable>
                  {!activePlaylist.isLiked && (
                    <Pressable
                      style={styles.removeSongBtn}
                      onPress={() => removeSongFromPlaylist(activePlaylist.id, song.id)}
                      accessibilityLabel={`Remove ${song.title}`}
                    >
                      <MaterialIcons name="remove-circle-outline" size={20} color={colors.onSurfaceVariant} />
                    </Pressable>
                  )}
                </View>
              ))
            )}
          </View>
        </ScrollView>

        {/* Add Songs Picker Modal */}
        <Modal
          visible={showAddSongModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowAddSongModal(false)}
        >
          <Pressable style={styles.sheetBackdrop} onPress={() => setShowAddSongModal(false)}>
            <Pressable style={styles.sheetCard} onPress={(e) => e.stopPropagation()}>
              <View style={styles.sheetHandle} />
              <Text style={styles.sheetTitle}>Add to {activePlaylist.name}</Text>
              <ScrollView style={styles.pickerScroll}>
                {songs.length === 0 ? (
                  <Text style={styles.rowSub}>No songs available in your vault yet.</Text>
                ) : (
                  songs.map((s: Track) => {
                    const alreadyIn = activePlaylist.tracks.some((t) => t.id === s.id);
                    return (
                      <Pressable
                        key={s.id}
                        style={styles.pickerRow}
                        onPress={() => {
                          if (alreadyIn) {
                            showToast(`Already in ${activePlaylist.name}`);
                          } else {
                            addSongToPlaylist(activePlaylist.id, s);
                          }
                        }}
                      >
                        <Image source={{ uri: s.image }} style={styles.songThumb} />
                        <View style={styles.rowText}>
                          <Text style={styles.rowTitle} numberOfLines={1}>
                            {s.title}
                          </Text>
                          <Text style={styles.rowSub} numberOfLines={1}>
                            {s.artist}
                          </Text>
                        </View>
                        <MaterialIcons
                          name={alreadyIn ? 'check-circle' : 'add-circle-outline'}
                          size={22}
                          color={alreadyIn ? colors.primary : colors.onSurfaceVariant}
                        />
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>
      </>
    );
  }

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Top Header */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.headerLeft}>
              <Image source={{ uri: IMAGES.profile }} style={styles.avatar} />
              <Text style={styles.title}>Your Library</Text>
            </View>
            <View style={styles.headerIcons}>
              <Pressable
                style={styles.iconBtn}
                onPress={onOpenSearch}
                accessibilityLabel="Search Your Library"
              >
                <MaterialIcons name="search" size={22} color={colors.onSurface} />
              </Pressable>
              <Pressable
                style={styles.iconBtn}
                onPress={() => setShowCreateModal(true)}
                accessibilityLabel="Create playlist"
              >
                <MaterialIcons name="add" size={24} color={colors.onSurface} />
              </Pressable>
            </View>
          </View>

          {/* Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'playlist', label: 'Playlists' },
                { key: 'liked', label: 'Liked Songs' },
              ] as { key: LibFilter; label: string }[]
            ).map((c) => {
              const selected = filter === c.key;
              return (
                <Pressable
                  key={c.key}
                  onPress={() => setFilter(c.key)}
                  style={[styles.chip, selected ? styles.chipSelected : styles.chipDefault]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selected ? styles.chipTextSelected : styles.chipTextDefault,
                    ]}
                  >
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Sort Controls */}
        <View style={styles.sortRow}>
          <Pressable style={styles.sortBtn} onPress={() => setSortByAlpha((s) => !s)}>
            <MaterialIcons name="swap-vert" size={20} color={colors.onSurface} />
            <Text style={styles.sortLabel}>
              {sortByAlpha ? 'Alphabetical' : 'Recently added'}
            </Text>
          </Pressable>
          <Pressable
            style={styles.gridBtn}
            onPress={() => setIsGridView((g) => !g)}
            accessibilityLabel={isGridView ? 'Switch to list view' : 'Switch to grid view'}
          >
            <MaterialIcons
              name={isGridView ? 'view-list' : 'grid-view'}
              size={20}
              color={colors.onSurfaceVariant}
            />
          </Pressable>
        </View>

        {loadingPlaylists && playlists.length === 0 ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        ) : null}

        {isGridView ? (
          <View style={styles.grid}>
            {filter !== 'playlist' && (
              <Pressable
                style={styles.gridCard}
                onPress={() => setSelectedPlaylistId('liked-songs')}
              >
                <LinearGradient
                  colors={[colors.catTamil, colors.primary]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.gridThumbSquare}
                >
                  <MaterialIcons name="favorite" size={36} color={colors.onSurface} />
                </LinearGradient>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  Liked Songs
                </Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  Playlist • {likedTracks.length} songs
                </Text>
              </Pressable>
            )}

            {filter !== 'liked' &&
              sortedPlaylists.map((pl) => (
                <Pressable
                  key={pl.id}
                  style={styles.gridCard}
                  onPress={() => setSelectedPlaylistId(pl.id)}
                >
                  {pl.tracks[0]?.image ? (
                    <Image
                      source={{ uri: pl.tracks[0].image }}
                      style={styles.gridThumbSquare}
                    />
                  ) : (
                    <View style={[styles.gridThumbSquare, styles.emptyPlaylistThumb]}>
                      <MaterialIcons name="library-music" size={36} color={colors.onSurfaceVariant} />
                    </View>
                  )}
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {pl.name}
                  </Text>
                  <Text style={styles.rowSub} numberOfLines={1}>
                    Playlist • {pl.tracks.length} {pl.tracks.length === 1 ? 'song' : 'songs'}
                  </Text>
                </Pressable>
              ))}
          </View>
        ) : (
          <View style={styles.list}>
            {filter !== 'playlist' && (
              <Pressable
                style={styles.listRow}
                onPress={() => setSelectedPlaylistId('liked-songs')}
              >
                <LinearGradient
                  colors={[colors.catTamil, colors.primary]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.thumbSquare}
                >
                  <MaterialIcons name="favorite" size={24} color={colors.onSurface} />
                </LinearGradient>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    Liked Songs
                  </Text>
                  <View style={styles.rowSubWrap}>
                    <MaterialIcons name="push-pin" size={14} color={colors.primary} />
                    <Text style={styles.rowSub} numberOfLines={1}>
                      Playlist • {likedTracks.length} songs
                    </Text>
                  </View>
                </View>
              </Pressable>
            )}

            {filter !== 'liked' &&
              sortedPlaylists.map((pl) => (
                <Pressable
                  key={pl.id}
                  style={styles.listRow}
                  onPress={() => setSelectedPlaylistId(pl.id)}
                >
                  {pl.tracks[0]?.image ? (
                    <Image source={{ uri: pl.tracks[0].image }} style={styles.thumbSquare} />
                  ) : (
                    <View style={[styles.thumbSquare, styles.emptyPlaylistThumb]}>
                      <MaterialIcons name="library-music" size={24} color={colors.onSurfaceVariant} />
                    </View>
                  )}
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {pl.name}
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      Playlist • {pl.tracks.length} {pl.tracks.length === 1 ? 'song' : 'songs'}
                    </Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={22} color={colors.onSurfaceVariant} />
                </Pressable>
              ))}

            {filter !== 'liked' && sortedPlaylists.length === 0 && !loadingPlaylists && (
              <Pressable style={styles.emptyBox} onPress={() => setShowCreateModal(true)}>
                <Text style={styles.rowTitle}>Create your first playlist</Text>
                <Text style={styles.rowSub}>Tap here or + above to create a Supabase playlist.</Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>

      {/* Create Playlist Modal */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCreateModal(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowCreateModal(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Give your playlist a name</Text>
            <TextInput
              value={playlistName}
              onChangeText={setPlaylistName}
              placeholder="My Chill Mix"
              placeholderTextColor={colors.outline}
              autoFocus
              style={styles.modalInput}
              onSubmitEditing={handleCreatePlaylist}
            />
            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancel}
                onPress={() => {
                  setPlaylistName('');
                  setShowCreateModal(false);
                }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.modalCreate,
                  (!playlistName.trim() || creating) && { opacity: 0.4 },
                ]}
                disabled={!playlistName.trim() || creating}
                onPress={handleCreatePlaylist}
              >
                {creating ? (
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                ) : (
                  <Text style={styles.modalCreateText}>Create</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  content: {
    paddingBottom: 150,
  },
  header: {
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.gutterLg,
    paddingBottom: spacing.gutterSm,
    gap: spacing.gutterMd,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  title: {
    ...typography.headlineLg,
    color: colors.onSurface,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterXs,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsRow: {
    gap: spacing.gutterSm,
    paddingBottom: spacing.gutterXs,
  },
  chip: {
    minHeight: 32,
    paddingHorizontal: spacing.gutterMd,
    paddingVertical: spacing.gutterXs,
    borderRadius: radius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipSelected: {
    backgroundColor: colors.primary,
  },
  chipDefault: {
    backgroundColor: colors.surfaceContainer,
  },
  chipText: {
    ...typography.labelMd,
  },
  chipTextSelected: {
    color: colors.onPrimary,
  },
  chipTextDefault: {
    color: colors.onSurface,
  },
  sortRow: {
    paddingHorizontal: spacing.pageMargin,
    paddingVertical: spacing.gutterSm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterXs,
    minHeight: 36,
  },
  sortLabel: {
    ...typography.labelMd,
    color: colors.onSurface,
  },
  gridBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderWrap: {
    paddingVertical: spacing.gutterMd,
    alignItems: 'center',
  },
  list: {
    paddingHorizontal: spacing.pageMargin,
    gap: spacing.gutterSm,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    paddingVertical: spacing.gutterXs,
  },
  thumbSquare: {
    width: 64,
    height: 64,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPlaylistThumb: {
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    gap: spacing.gutterXs,
  },
  rowTitle: {
    ...typography.titleMd,
    color: colors.onSurface,
  },
  rowSubWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterXs,
  },
  rowSub: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  grid: {
    paddingHorizontal: spacing.pageMargin,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.gutterMd,
  },
  gridCard: {
    width: '47%',
    gap: spacing.gutterXs,
  },
  gridThumbSquare: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    marginTop: spacing.gutterSm,
    padding: spacing.gutterMd,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    gap: spacing.gutterXs,
  },
  detailHero: {
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.gutterLg,
    paddingBottom: spacing.gutterLg,
    gap: spacing.gutterSm,
  },
  detailTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: 'rgba(18,18,18,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTitle: {
    ...typography.displayLgMobile,
    color: colors.onSurface,
    marginTop: spacing.gutterXs,
  },
  detailSub: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  detailActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.gutterSm,
    marginTop: spacing.gutterSm,
  },
  playAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.gutterLg,
    minHeight: 40,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  playAllText: {
    ...typography.labelLg,
    color: colors.onPrimary,
  },
  shuffleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.gutterMd,
    minHeight: 40,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.outline,
  },
  shuffleBtnText: {
    ...typography.labelMd,
    color: colors.onSurface,
  },
  addSongsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.gutterMd,
    minHeight: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceContainer,
  },
  addSongsText: {
    ...typography.labelMd,
    color: colors.primary,
  },
  playlistSongRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    minHeight: 56,
  },
  playlistSongMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    flex: 1,
    minWidth: 0,
  },
  songThumb: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
  },
  removeSongBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: colors.surfaceContainerLow,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.gutterSm,
    paddingBottom: spacing.gutterXl,
    maxHeight: '75%',
    gap: spacing.gutterMd,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.outline,
    alignSelf: 'center',
  },
  sheetTitle: {
    ...typography.headlineMd,
    color: colors.onSurface,
  },
  pickerScroll: {
    maxHeight: 380,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    paddingVertical: spacing.gutterSm,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    paddingHorizontal: spacing.gutterLg,
  },
  modalCard: {
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.md,
    padding: spacing.gutterLg,
    gap: spacing.gutterMd,
  },
  modalTitle: {
    ...typography.headlineMd,
    color: colors.onSurface,
    textAlign: 'center',
  },
  modalInput: {
    borderBottomWidth: 1,
    borderBottomColor: colors.primary,
    paddingVertical: spacing.gutterSm,
    ...typography.titleLg,
    color: colors.onSurface,
    textAlign: 'center',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.gutterMd,
    marginTop: spacing.gutterSm,
  },
  modalCancel: {
    paddingHorizontal: spacing.gutterLg,
    paddingVertical: spacing.gutterSm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.outline,
  },
  modalCancelText: {
    ...typography.labelLg,
    color: colors.onSurface,
  },
  modalCreate: {
    paddingHorizontal: spacing.gutterLg,
    paddingVertical: spacing.gutterSm,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  modalCreateText: {
    ...typography.labelLg,
    color: colors.onPrimary,
  },
});

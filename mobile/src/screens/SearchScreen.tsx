import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  BROWSE_CATEGORIES,
  BrowseCategory,
  IMAGES,
  Track,
} from '../data/mockData';
import { usePlayer } from '../context/PlayerContext';
import { fetchSongsFromSupabase } from '../services/musicService';
import { TrackOptionsModal } from '../components/PlayerModals';
import { colors, radius, spacing, typography } from '../theme/tokens';

interface SearchScreenProps {
  onOpenNowPlaying: () => void;
  onOpenArtist: (artistId: string) => void;
  onOpenLibrary: () => void;
}

export function SearchScreen({ onOpenNowPlaying, onOpenArtist, onOpenLibrary }: SearchScreenProps) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<BrowseCategory | null>(null);
  const [recentTerms, setRecentTerms] = useState<string[]>([]);
  const [remoteResults, setRemoteResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);

  const { songs, currentTrack, playTrack, playCollection, showToast } = usePlayer();

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setRemoteResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetchSongsFromSupabase(trimmed);
        if (!cancelled) {
          setRemoteResults(res);
        }
      } catch {
        // Fallback to local filter on error
        if (!cancelled) {
          const q = trimmed.toLowerCase();
          setRemoteResults(
            songs.filter(
              (t) =>
                t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
            )
          );
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, songs]);

  const categoryTracks = useMemo(() => {
    if (!selectedCategory) return [];
    const matched = songs.filter(
      (t) =>
        selectedCategory.genres.some((g) => t.genre.toLowerCase().includes(g.toLowerCase())) ||
        t.title.toLowerCase().includes(selectedCategory.title.toLowerCase())
    );
    return matched.length > 0 ? matched : songs;
  }, [selectedCategory, songs]);

  const uniqueArtists = useMemo(() => {
    const seen = new Set<string>();
    const list: { name: string; artistId: string }[] = [];
    for (const s of songs) {
      if (!seen.has(s.artist)) {
        seen.add(s.artist);
        list.push({ name: s.artist, artistId: s.artistId });
      }
      if (list.length >= 6) break;
    }
    return list;
  }, [songs]);

  const recordSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentTerms((prev) => [clean, ...prev.filter((t) => t !== clean)].slice(0, 6));
  };

  if (selectedCategory) {
    return (
      <>
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
          <View style={[styles.catHeader, { backgroundColor: selectedCategory.color }]}>
            <Pressable
              style={styles.backBtn}
              onPress={() => setSelectedCategory(null)}
              accessibilityLabel="Back to search"
            >
              <MaterialIcons name="arrow-back" size={22} color={colors.onSurface} />
            </Pressable>
            <View style={styles.catHeaderRow}>
              <Text style={styles.catHeaderTitle}>{selectedCategory.title}</Text>
              {categoryTracks.length > 0 && (
                <Pressable
                  style={styles.catPlayAll}
                  onPress={() => {
                    playCollection(categoryTracks);
                    onOpenNowPlaying();
                  }}
                >
                  <MaterialIcons name="play-arrow" size={22} color={colors.onPrimary} />
                  <Text style={styles.catPlayAllText}>Play All</Text>
                </Pressable>
              )}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Songs in {selectedCategory.title}</Text>
            {categoryTracks.length === 0 ? (
              <Text style={styles.emptyText}>No songs found in your vault yet.</Text>
            ) : (
              categoryTracks.map((track) => (
                <View key={track.id} style={styles.recentRow}>
                  <Pressable
                    style={styles.recentMain}
                    onPress={() => {
                      playTrack(track, categoryTracks);
                      onOpenNowPlaying();
                    }}
                  >
                    <Image source={{ uri: track.image }} style={styles.recentImgSquare} />
                    <View style={styles.recentText}>
                      <Text
                        style={[
                          styles.recentTitle,
                          currentTrack.id === track.id && { color: colors.primary },
                        ]}
                        numberOfLines={1}
                      >
                        {track.title}
                      </Text>
                      <Text style={styles.recentSub} numberOfLines={1}>
                        {track.artist} • {track.album}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable style={styles.removeBtn} onPress={() => setMenuTrack(track)}>
                    <MaterialIcons name="more-vert" size={20} color={colors.onSurfaceVariant} />
                  </Pressable>
                </View>
              ))
            )}
          </View>
        </ScrollView>
        <TrackOptionsModal
          track={menuTrack}
          onClose={() => setMenuTrack(null)}
          onOpenArtist={(id) => onOpenArtist(id)}
        />
      </>
    );
  }

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Top Header */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.headerLeft}>
              <Pressable onPress={onOpenLibrary} style={styles.avatarWrap}>
                <Image source={{ uri: IMAGES.profile }} style={styles.avatar} />
              </Pressable>
              <Text style={styles.title}>Search</Text>
            </View>
            <Pressable
              style={styles.iconBtn}
              onPress={() => showToast('Type any song title or artist name to search')}
              accessibilityLabel="Scan audio"
            >
              <MaterialIcons name="photo-camera" size={22} color={colors.onSurface} />
            </Pressable>
          </View>

          {/* Large Search Bar */}
          <View style={styles.searchBar}>
            <MaterialIcons name="search" size={22} color={colors.surface} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search songs or artists..."
              placeholderTextColor={colors.outline}
              style={styles.searchInput}
              onSubmitEditing={() => recordSearch(query)}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <MaterialIcons name="close" size={20} color={colors.surface} />
              </Pressable>
            ) : (
              <Pressable
                onPress={() => {
                  const sample = songs[0]?.title ?? '';
                  if (sample) setQuery(sample.split(' ')[0]);
                }}
                hitSlop={8}
              >
                <MaterialIcons name="mic" size={20} color={colors.surface} />
              </Pressable>
            )}
          </View>
        </View>

        {query.trim().length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Search results</Text>
              {searching && <ActivityIndicator size="small" color={colors.primary} />}
            </View>
            {!searching && remoteResults.length === 0 ? (
              <Text style={styles.emptyText}>No songs found matching &quot;{query}&quot;</Text>
            ) : (
              remoteResults.map((track) => (
                <View key={track.id} style={styles.recentRow}>
                  <Pressable
                    style={styles.recentMain}
                    onPress={() => {
                      recordSearch(track.title);
                      playTrack(track, remoteResults);
                      onOpenNowPlaying();
                    }}
                  >
                    <Image source={{ uri: track.image }} style={styles.recentImgSquare} />
                    <View style={styles.recentText}>
                      <Text
                        style={[
                          styles.recentTitle,
                          currentTrack.id === track.id && { color: colors.primary },
                        ]}
                        numberOfLines={1}
                      >
                        {track.title}
                      </Text>
                      <Text style={styles.recentSub} numberOfLines={1}>
                        Song • {track.artist}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable style={styles.removeBtn} onPress={() => setMenuTrack(track)}>
                    <MaterialIcons name="more-vert" size={20} color={colors.onSurfaceVariant} />
                  </Pressable>
                </View>
              ))
            )}
          </View>
        ) : (
          <>
            {/* Recent Search Terms */}
            {recentTerms.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Recent searches</Text>
                  <Pressable onPress={() => setRecentTerms([])}>
                    <Text style={styles.clearBtn}>Clear</Text>
                  </Pressable>
                </View>
                <View style={styles.trendingWrap}>
                  {recentTerms.map((term) => (
                    <Pressable
                      key={term}
                      style={styles.trendingChip}
                      onPress={() => setQuery(term)}
                    >
                      <MaterialIcons name="history" size={16} color={colors.onSurfaceVariant} />
                      <Text style={styles.trendingText}>{term}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {/* Quick Artist Filters */}
            {uniqueArtists.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Artists in your vault</Text>
                <View style={styles.trendingWrap}>
                  {uniqueArtists.map((a) => (
                    <Pressable
                      key={a.name}
                      style={styles.trendingChip}
                      onPress={() => setQuery(a.name)}
                    >
                      <MaterialIcons name="trending-up" size={16} color={colors.primary} />
                      <Text style={styles.trendingText}>{a.name}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {/* Browse All */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Browse all</Text>
              <View style={styles.browseGrid}>
                {BROWSE_CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat.id}
                    style={[styles.browseCard, { backgroundColor: cat.color }]}
                    onPress={() => setSelectedCategory(cat)}
                  >
                    <Text style={styles.browseTitle}>{cat.title}</Text>
                    <Image source={{ uri: cat.image }} style={styles.browseImg} />
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        )}
      </ScrollView>

      <TrackOptionsModal
        track={menuTrack}
        onClose={() => setMenuTrack(null)}
        onOpenArtist={(id) => onOpenArtist(id)}
      />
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
    paddingBottom: spacing.gutterMd,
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
  avatarWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  title: {
    ...typography.headlineLg,
    color: colors.onSurface,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    minHeight: 48,
    paddingHorizontal: spacing.gutterMd,
    borderRadius: radius.default,
    backgroundColor: colors.onSurface,
  },
  searchInput: {
    flex: 1,
    ...typography.bodyMd,
    color: colors.surface,
    paddingVertical: 0,
  },
  section: {
    paddingHorizontal: spacing.pageMargin,
    marginBottom: spacing.section,
    gap: spacing.gutterSm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.titleLg,
    color: colors.onSurface,
  },
  clearBtn: {
    ...typography.labelMd,
    color: colors.onSurfaceVariant,
  },
  emptyText: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    minHeight: 56,
    paddingVertical: spacing.gutterXs,
  },
  recentMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    flex: 1,
    minWidth: 0,
  },
  recentImgSquare: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
  },
  recentText: {
    flex: 1,
    minWidth: 0,
  },
  recentTitle: {
    ...typography.titleMd,
    color: colors.onSurface,
  },
  recentSub: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  removeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendingWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.gutterSm,
  },
  trendingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterXs,
    minHeight: 36,
    paddingHorizontal: spacing.gutterMd,
    paddingVertical: spacing.gutterXs,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceContainer,
  },
  trendingText: {
    ...typography.labelMd,
    color: colors.onSurface,
  },
  browseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.gutterSm,
  },
  browseCard: {
    width: '48.5%',
    height: 96,
    borderRadius: radius.default,
    padding: spacing.gutterMd,
    overflow: 'hidden',
  },
  browseTitle: {
    ...typography.titleMd,
    color: colors.onSurface,
    zIndex: 1,
  },
  browseImg: {
    width: 64,
    height: 64,
    borderRadius: radius.sm,
    position: 'absolute',
    right: -8,
    bottom: -8,
    transform: [{ rotate: '12deg' }],
  },
  catHeader: {
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.gutterLg,
    paddingBottom: spacing.gutterLg,
    marginBottom: spacing.gutterMd,
    gap: spacing.gutterMd,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catHeaderTitle: {
    ...typography.displayLgMobile,
    color: colors.onSurface,
  },
  catPlayAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.gutterMd,
    paddingVertical: spacing.gutterSm,
    borderRadius: radius.full,
  },
  catPlayAllText: {
    ...typography.labelMd,
    color: colors.onPrimary,
  },
});

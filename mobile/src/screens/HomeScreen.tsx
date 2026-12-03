import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { IMAGES, PODCAST_SHOWS, Track } from '../data/mockData';
import { AudioQuality, formatTime, usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { TrackOptionsModal } from '../components/PlayerModals';
import { colors, radius, spacing, typography } from '../theme/tokens';

interface HomeScreenProps {
  onOpenNowPlaying: () => void;
  onOpenLibrary: () => void;
  onOpenSearch: () => void;
  onOpenArtist: (artistId: string) => void;
}

type HomeFilter = 'all' | 'music' | 'podcasts';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function HomeScreen({
  onOpenNowPlaying,
  onOpenLibrary,
  onOpenSearch,
  onOpenArtist,
}: HomeScreenProps) {
  const [filter, setFilter] = useState<HomeFilter>('all');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const { user, signOut } = useAuth();
  const {
    songs,
    playlists,
    loadingSongs,
    songsError,
    refreshSongs,
    refreshPlaylists,
    currentTrack,
    likedTrackIds,
    playCollection,
    playTrack,
    audioQuality,
    setAudioQuality,
    offlineMode,
    setOfflineMode,
    crossfadeSec,
    setCrossfadeSec,
    showToast,
  } = usePlayer();

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refreshSongs(), refreshPlaylists()]);
    } finally {
      setRefreshing(false);
    }
  };

  const quickSongs = songs.slice(0, 5);
  const recentSongs = songs.slice(0, 10);
  const likedTracks = songs.filter((s) => likedTrackIds.includes(s.id));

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
        <LinearGradient
          colors={['rgba(29, 185, 84, 0.16)', 'rgba(18, 18, 18, 0.6)', colors.surface]}
          style={styles.ambientGradient}
        />

        {/* Top Header */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.headerLeft}>
              <Pressable onPress={onOpenLibrary} style={styles.avatarWrap}>
                <Image source={{ uri: IMAGES.profile }} style={styles.avatar} />
              </Pressable>
              <Text style={styles.greeting} numberOfLines={1}>
                {getGreeting()}
              </Text>
            </View>
            <View style={styles.headerIcons}>
              <Pressable
                style={styles.iconBtn}
                onPress={() => setShowNotifications(true)}
                accessibilityLabel="Notifications"
              >
                <MaterialIcons name="notifications-none" size={22} color={colors.onSurface} />
                <View style={styles.badgeDot} />
              </Pressable>
              <Pressable
                style={styles.iconBtn}
                onPress={() => setShowSettings(true)}
                accessibilityLabel="Settings"
              >
                <MaterialIcons name="settings" size={22} color={colors.onSurface} />
              </Pressable>
            </View>
          </View>

          {/* Category Filter Chips */}
          <View style={styles.chipsRow}>
            {(['all', 'music', 'podcasts'] as HomeFilter[]).map((key) => {
              const selected = filter === key;
              const label = key === 'all' ? 'All' : key === 'music' ? 'Music' : 'Podcasts';
              return (
                <Pressable
                  key={key}
                  onPress={() => setFilter(key)}
                  style={[styles.chip, selected ? styles.chipSelected : styles.chipDefault]}
                >
                  <Text style={[styles.chipText, selected ? styles.chipTextSelected : styles.chipTextDefault]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {songsError ? (
          <View style={styles.errorCard}>
            <MaterialIcons name="error-outline" size={20} color={colors.error} />
            <Text style={styles.errorText}>{songsError}</Text>
            <Pressable style={styles.retryBtn} onPress={refreshSongs}>
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {loadingSongs && songs.length === 0 ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.cardSubtitle}>Loading your Music Vault...</Text>
          </View>
        ) : null}

        {/* Quick Access 2-Column Grid */}
        {filter !== 'podcasts' && songs.length > 0 && (
          <View style={styles.quickGrid}>
            <Pressable
              style={styles.quickCard}
              onPress={() => {
                const list = likedTracks.length > 0 ? likedTracks : songs;
                playCollection(list);
                onOpenNowPlaying();
              }}
            >
              <LinearGradient
                colors={[colors.catTamil, colors.primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.quickImg}
              >
                <MaterialIcons name="favorite" size={20} color={colors.onSurface} />
              </LinearGradient>
              <Text style={styles.quickTitle} numberOfLines={2}>
                Liked Songs
              </Text>
            </Pressable>

            {quickSongs.map((track) => {
              const isActive = track.id === currentTrack.id;
              return (
                <Pressable
                  key={track.id}
                  style={styles.quickCard}
                  onPress={() => {
                    playTrack(track, songs);
                    onOpenNowPlaying();
                  }}
                >
                  <Image source={{ uri: track.image }} style={styles.quickImg} />
                  <Text
                    style={[styles.quickTitle, isActive && { color: colors.primary }]}
                    numberOfLines={2}
                  >
                    {track.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Recently Added Carousel */}
        {filter !== 'podcasts' && recentSongs.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recently added</Text>
              <Pressable onPress={onOpenSearch}>
                <Text style={styles.showAll}>Search all</Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalList}
            >
              {recentSongs.map((track) => (
                <Pressable
                  key={track.id}
                  style={styles.squareCard}
                  onPress={() => {
                    playTrack(track, songs);
                    onOpenNowPlaying();
                  }}
                >
                  <Image source={{ uri: track.image }} style={styles.squareCardImg} />
                  <Text
                    style={[
                      styles.cardTitle,
                      currentTrack.id === track.id && { color: colors.primary },
                    ]}
                    numberOfLines={1}
                  >
                    {track.title}
                  </Text>
                  <Text style={styles.cardSubtitle} numberOfLines={1}>
                    {track.artist}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* User Playlists Carousel */}
        {filter !== 'podcasts' && playlists.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Your playlists</Text>
              <Pressable onPress={onOpenLibrary}>
                <Text style={styles.showAll}>Show all</Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalList}
            >
              {playlists.map((pl) => (
                <Pressable
                  key={pl.id}
                  style={styles.squareCard}
                  onPress={() => {
                    if (pl.tracks.length > 0) {
                      playCollection(pl.tracks);
                      onOpenNowPlaying();
                    } else {
                      onOpenLibrary();
                    }
                  }}
                >
                  {pl.tracks[0]?.image ? (
                    <Image source={{ uri: pl.tracks[0].image }} style={styles.squareCardImg} />
                  ) : (
                    <View style={[styles.squareCardImg, styles.emptyPlaylistThumb]}>
                      <MaterialIcons name="library-music" size={40} color={colors.onSurfaceVariant} />
                    </View>
                  )}
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {pl.name}
                  </Text>
                  <Text style={styles.cardSubtitle} numberOfLines={1}>
                    Playlist • {pl.tracks.length} {pl.tracks.length === 1 ? 'song' : 'songs'}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* All Songs List */}
        {filter !== 'podcasts' && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>All songs</Text>
              <Text style={styles.showAll}>{songs.length} tracks</Text>
            </View>
            {songs.length === 0 && !loadingSongs ? (
              <View style={styles.emptyCard}>
                <MaterialIcons name="music-off" size={32} color={colors.onSurfaceVariant} />
                <Text style={styles.cardTitle}>No songs in vault yet</Text>
                <Text style={styles.cardSubtitle}>
                  Send a Spotify/YouTube link or song name to your Telegram bot to import tracks.
                </Text>
              </View>
            ) : (
              <View style={styles.trackList}>
                {songs.map((track) => {
                  const active = currentTrack.id === track.id;
                  return (
                    <View key={track.id} style={styles.trackRow}>
                      <Pressable
                        style={styles.trackMain}
                        onPress={() => {
                          playTrack(track, songs);
                          onOpenNowPlaying();
                        }}
                      >
                        <Image source={{ uri: track.image }} style={styles.trackImg} />
                        <View style={styles.trackMeta}>
                          <Text
                            style={[styles.cardTitle, active && { color: colors.primary }]}
                            numberOfLines={1}
                          >
                            {track.title}
                          </Text>
                          <Text style={styles.cardSubtitle} numberOfLines={1}>
                            {track.artist}
                            {track.durationSec > 0 ? ` • ${formatTime(track.durationSec)}` : ''}
                          </Text>
                        </View>
                      </Pressable>
                      <Pressable
                        style={styles.moreBtn}
                        onPress={() => setMenuTrack(track)}
                        accessibilityLabel={`Options for ${track.title}`}
                      >
                        <MaterialIcons name="more-vert" size={20} color={colors.onSurfaceVariant} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}

        {filter === 'podcasts' && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Podcasts &amp; Shows</Text>
            </View>
            <View style={styles.podcastList}>
              {PODCAST_SHOWS.map((show) => (
                <Pressable
                  key={show.id}
                  style={styles.podcastCard}
                  onPress={() => showToast(`${show.title} — ${show.episodeTitle}`)}
                >
                  <Image source={{ uri: show.image }} style={styles.podcastImg} />
                  <View style={styles.podcastMeta}>
                    <Text style={styles.podcastShow} numberOfLines={1}>
                      {show.title} • {show.host}
                    </Text>
                    <Text style={styles.cardTitle} numberOfLines={2}>
                      {show.episodeTitle}
                    </Text>
                    <View style={styles.podcastFooter}>
                      <MaterialIcons name="play-circle-filled" size={24} color={colors.primary} />
                      <Text style={styles.cardSubtitle}>{show.duration}</Text>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      <TrackOptionsModal
        track={menuTrack}
        onClose={() => setMenuTrack(null)}
        onOpenArtist={(id) => onOpenArtist(id)}
      />

      {/* Notifications Modal */}
      <Modal
        visible={showNotifications}
        transparent
        animationType="slide"
        onRequestClose={() => setShowNotifications(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowNotifications(false)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>What&apos;s New</Text>
            <Text style={styles.modalSub}>Latest additions to your Music Vault</Text>

            {songs.slice(0, 3).map((s) => (
              <Pressable
                key={s.id}
                style={styles.notifRow}
                onPress={() => {
                  setShowNotifications(false);
                  playTrack(s, songs);
                  onOpenNowPlaying();
                }}
              >
                <Image source={{ uri: s.image }} style={styles.notifImg} />
                <View style={styles.notifText}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {s.title}
                  </Text>
                  <Text style={styles.cardSubtitle} numberOfLines={1}>
                    {s.artist}
                  </Text>
                </View>
                <MaterialIcons name="play-arrow" size={24} color={colors.primary} />
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Settings Modal */}
      <Modal
        visible={showSettings}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSettings(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowSettings(false)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Settings</Text>

            <View style={styles.settingBlock}>
              <Text style={styles.settingLabel}>Audio Streaming Quality</Text>
              <View style={styles.qualityRow}>
                {(['Normal', 'High', 'Lossless'] as AudioQuality[]).map((q) => {
                  const selected = audioQuality === q;
                  return (
                    <Pressable
                      key={q}
                      style={[styles.qualityChip, selected && styles.qualityChipSelected]}
                      onPress={() => {
                        setAudioQuality(q);
                        showToast(`Audio quality set to ${q}`);
                      }}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected ? styles.chipTextSelected : styles.chipTextDefault,
                        ]}
                      >
                        {q}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.settingSwitchRow}>
              <View style={styles.notifText}>
                <Text style={styles.cardTitle}>Offline Mode</Text>
                <Text style={styles.cardSubtitle}>Only play cached tracks</Text>
              </View>
              <Switch
                value={offlineMode}
                onValueChange={(val) => {
                  setOfflineMode(val);
                  showToast(val ? 'Offline mode enabled' : 'Offline mode disabled');
                }}
                trackColor={{ false: colors.surfaceContainerHigh, true: colors.primaryContainer }}
                thumbColor={offlineMode ? colors.primary : colors.onSurfaceVariant}
              />
            </View>

            <View style={styles.settingBlock}>
              <Text style={styles.settingLabel}>Crossfade</Text>
              <View style={styles.qualityRow}>
                {[0, 4, 8].map((sec) => {
                  const selected = crossfadeSec === sec;
                  return (
                    <Pressable
                      key={sec}
                      style={[styles.qualityChip, selected && styles.qualityChipSelected]}
                      onPress={() => {
                        setCrossfadeSec(sec);
                        showToast(sec === 0 ? 'Crossfade off' : `Crossfade set to ${sec}s`);
                      }}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected ? styles.chipTextSelected : styles.chipTextDefault,
                        ]}
                      >
                        {sec === 0 ? 'Off' : `${sec}s`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.accountFooter}>
              <Text style={styles.cardSubtitle} numberOfLines={1}>
                Signed in as {user?.email ?? 'Member'}
              </Text>
              <Pressable
                style={styles.signOutBtn}
                onPress={() => {
                  setShowSettings(false);
                  signOut();
                }}
              >
                <MaterialIcons name="logout" size={18} color={colors.error} />
                <Text style={styles.signOutText}>Sign Out</Text>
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
  ambientGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 220,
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
    gap: spacing.gutterSm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    flex: 1,
    minWidth: 0,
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
  greeting: {
    ...typography.headlineLg,
    color: colors.onSurface,
    flexShrink: 1,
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
    position: 'relative',
  },
  badgeDot: {
    position: 'absolute',
    top: 11,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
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
  errorCard: {
    marginHorizontal: spacing.pageMargin,
    marginBottom: spacing.gutterMd,
    padding: spacing.gutterMd,
    borderRadius: radius.default,
    backgroundColor: 'rgba(255, 84, 73, 0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
  },
  errorText: {
    ...typography.bodySm,
    color: colors.error,
    flex: 1,
  },
  retryBtn: {
    paddingHorizontal: spacing.gutterSm,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceContainer,
  },
  retryText: {
    ...typography.labelMd,
    color: colors.onSurface,
  },
  loadingWrap: {
    paddingVertical: spacing.gutterXl,
    alignItems: 'center',
    gap: spacing.gutterSm,
  },
  quickGrid: {
    paddingHorizontal: spacing.pageMargin,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.gutterSm,
    marginBottom: spacing.section,
  },
  quickCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    borderRadius: radius.default,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
  },
  quickImg: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTitle: {
    ...typography.labelMd,
    color: colors.onSurface,
    flex: 1,
    paddingRight: spacing.gutterSm,
  },
  section: {
    marginBottom: spacing.section,
    gap: spacing.gutterMd,
  },
  sectionHeader: {
    paddingHorizontal: spacing.pageMargin,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.headlineMd,
    color: colors.onSurface,
  },
  showAll: {
    ...typography.labelMd,
    color: colors.onSurfaceVariant,
  },
  horizontalList: {
    paddingHorizontal: spacing.pageMargin,
    gap: spacing.gutterMd,
  },
  squareCard: {
    width: 144,
    gap: spacing.gutterSm,
  },
  squareCardImg: {
    width: 144,
    height: 144,
    borderRadius: radius.default,
  },
  emptyPlaylistThumb: {
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    ...typography.titleMd,
    color: colors.onSurface,
  },
  cardSubtitle: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  trackList: {
    paddingHorizontal: spacing.pageMargin,
    gap: spacing.gutterXs,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    minHeight: 60,
  },
  trackMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    flex: 1,
    minWidth: 0,
  },
  trackImg: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
  },
  trackMeta: {
    flex: 1,
    minWidth: 0,
  },
  moreBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    marginHorizontal: spacing.pageMargin,
    padding: spacing.gutterLg,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceContainerLow,
    alignItems: 'center',
    gap: spacing.gutterSm,
  },
  podcastList: {
    paddingHorizontal: spacing.pageMargin,
    gap: spacing.gutterSm,
  },
  podcastCard: {
    flexDirection: 'row',
    gap: spacing.gutterMd,
    padding: spacing.gutterMd,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceContainerLow,
  },
  podcastImg: {
    width: 84,
    height: 84,
    borderRadius: radius.default,
  },
  podcastMeta: {
    flex: 1,
    minWidth: 0,
    gap: spacing.gutterXs,
  },
  podcastShow: {
    ...typography.labelSm,
    color: colors.primary,
  },
  podcastFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    marginTop: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surfaceContainerLow,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.gutterSm,
    paddingBottom: spacing.gutterXl,
    gap: spacing.gutterMd,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.outline,
    alignSelf: 'center',
  },
  modalTitle: {
    ...typography.headlineMd,
    color: colors.onSurface,
  },
  modalSub: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
    marginTop: -spacing.gutterSm,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    paddingVertical: spacing.gutterXs,
  },
  notifImg: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
  },
  notifText: {
    flex: 1,
    minWidth: 0,
  },
  settingBlock: {
    gap: spacing.gutterSm,
  },
  settingLabel: {
    ...typography.labelLg,
    color: colors.onSurface,
  },
  qualityRow: {
    flexDirection: 'row',
    gap: spacing.gutterSm,
  },
  qualityChip: {
    flex: 1,
    minHeight: 36,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qualityChipSelected: {
    backgroundColor: colors.primary,
  },
  settingSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.gutterMd,
  },
  accountFooter: {
    paddingTop: spacing.gutterSm,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
    gap: spacing.gutterSm,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.gutterSm,
    minHeight: 44,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 84, 73, 0.45)',
    backgroundColor: 'rgba(255, 84, 73, 0.08)',
  },
  signOutText: {
    ...typography.labelLg,
    color: colors.error,
  },
});

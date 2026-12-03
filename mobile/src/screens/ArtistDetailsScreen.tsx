import React, { useState } from 'react';
import { Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { ARTISTS, IMAGES, Track } from '../data/mockData';
import { usePlayer } from '../context/PlayerContext';
import { TrackOptionsModal } from '../components/PlayerModals';
import { colors, radius, spacing, typography } from '../theme/tokens';

interface ArtistDetailsScreenProps {
  artistId: string;
  onBack: () => void;
  onOpenNowPlaying: () => void;
}

export function ArtistDetailsScreen({
  artistId,
  onBack,
  onOpenNowPlaying,
}: ArtistDetailsScreenProps) {
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);
  const {
    songs,
    currentTrack,
    playTrack,
    playCollection,
    isFollowingArtist,
    toggleFollowArtist,
    showToast,
  } = usePlayer();

  const matchedLiveSongs = songs.filter(
    (s) => s.artistId === artistId || s.artist.toLowerCase() === artistId.toLowerCase()
  );
  const preset = ARTISTS[artistId];
  const artistName =
    preset?.name ?? matchedLiveSongs[0]?.artist ?? 'Artist';
  const heroImage =
    preset?.heroImage ?? matchedLiveSongs[0]?.image ?? IMAGES.kairoHero;
  const monthlyListeners =
    preset?.monthlyListeners ?? `${matchedLiveSongs.length} tracks in vault`;
  const popularSongs = matchedLiveSongs.length > 0 ? matchedLiveSongs : songs.slice(0, 5);
  const following = isFollowingArtist(artistId);

  const handleShareArtist = async () => {
    try {
      await Share.share({
        message: `Check out ${artistName} on Music Vault — ${monthlyListeners}`,
      });
    } catch {
      showToast(`Shared ${artistName}`);
    }
  };

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Hero Artist Cover Image */}
        <View style={styles.hero}>
          <Image source={{ uri: heroImage }} style={styles.heroImg} />
          <LinearGradient
            colors={['rgba(18,18,18,0.2)', 'rgba(18,18,18,0.45)', colors.surface]}
            style={styles.heroGradient}
          />

          <Pressable style={styles.backBtn} onPress={onBack} accessibilityLabel="Back">
            <MaterialIcons name="arrow-back" size={22} color={colors.onSurface} />
          </Pressable>

          <View style={styles.heroMeta}>
            <View style={styles.verifiedRow}>
              <MaterialIcons name="verified" size={18} color={colors.primary} />
              <Text style={styles.verifiedText}>Verified Artist</Text>
            </View>
            <Text style={styles.artistName}>{artistName}</Text>
            <Text style={styles.listeners}>{monthlyListeners}</Text>
          </View>
        </View>

        <View style={styles.body}>
          {/* Action Bar */}
          <View style={styles.actionBar}>
            <View style={styles.actionLeft}>
              <Pressable
                onPress={() => toggleFollowArtist(artistId, artistName)}
                style={[styles.followBtn, following && styles.followingBtn]}
              >
                <Text style={styles.followText}>{following ? 'Following' : 'Follow'}</Text>
              </Pressable>
              <Pressable
                style={styles.moreBtn}
                onPress={handleShareArtist}
                accessibilityLabel="Share artist"
              >
                <MaterialIcons name="share" size={22} color={colors.onSurfaceVariant} />
              </Pressable>
            </View>

            <Pressable
              style={[styles.shuffleBtn, popularSongs.length === 0 && { opacity: 0.4 }]}
              disabled={popularSongs.length === 0}
              onPress={() => {
                playCollection(popularSongs, true);
                onOpenNowPlaying();
              }}
            >
              <MaterialIcons name="shuffle" size={20} color={colors.onPrimary} />
              <Text style={styles.shuffleText}>Shuffle Play</Text>
            </Pressable>
          </View>

          {/* Popular Songs */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Songs</Text>
            {popularSongs.map((song, idx) => {
              const isCurrent = currentTrack.id === song.id;
              return (
                <View key={song.id} style={styles.songRow}>
                  <Pressable
                    style={styles.songMain}
                    onPress={() => {
                      playTrack(song, popularSongs);
                      onOpenNowPlaying();
                    }}
                  >
                    <Text style={styles.rank}>{idx + 1}</Text>
                    <Image source={{ uri: song.image }} style={styles.songImg} />
                    <View style={styles.songText}>
                      <Text
                        style={[styles.songTitle, isCurrent && { color: colors.primary }]}
                        numberOfLines={1}
                      >
                        {song.title}
                      </Text>
                      <Text style={styles.songPlays}>{song.plays}</Text>
                    </View>
                  </Pressable>
                  <Pressable style={styles.moreBtn} onPress={() => setMenuTrack(song)}>
                    <MaterialIcons name="more-vert" size={20} color={colors.onSurfaceVariant} />
                  </Pressable>
                </View>
              );
            })}
          </View>

          {preset ? (
            <>
              {/* Popular Albums */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Popular albums</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalList}
                >
                  {preset.albums.map((alb) => (
                    <Pressable
                      key={alb.id}
                      style={styles.albumCard}
                      onPress={() => {
                        if (popularSongs.length > 0) {
                          playTrack(popularSongs[0], popularSongs);
                          onOpenNowPlaying();
                        }
                      }}
                    >
                      <Image source={{ uri: alb.image }} style={styles.albumImg} />
                      <Text style={styles.albumTitle} numberOfLines={1}>
                        {alb.title}
                      </Text>
                      <Text style={styles.albumSub}>{alb.sub}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              {/* About */}
              <View style={styles.aboutCard}>
                <Text style={styles.sectionTitle}>About</Text>
                <Text style={styles.aboutBio}>{preset.bio}</Text>
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>

      <TrackOptionsModal track={menuTrack} onClose={() => setMenuTrack(null)} />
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
  hero: {
    height: 288,
    position: 'relative',
    justifyContent: 'flex-end',
  },
  heroImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  heroGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  backBtn: {
    position: 'absolute',
    top: spacing.gutterMd,
    left: spacing.pageMargin,
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: 'rgba(18,18,18,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroMeta: {
    paddingHorizontal: spacing.pageMargin,
    paddingBottom: spacing.gutterMd,
    gap: spacing.gutterXs,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterXs,
  },
  verifiedText: {
    ...typography.labelMd,
    color: colors.onSurface,
  },
  artistName: {
    ...typography.displayLgMobile,
    color: colors.onSurface,
  },
  listeners: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  body: {
    paddingHorizontal: spacing.pageMargin,
    gap: spacing.section,
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.gutterSm,
  },
  actionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
  },
  followBtn: {
    minHeight: 40,
    paddingHorizontal: spacing.gutterMd,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.outline,
    justifyContent: 'center',
    alignItems: 'center',
  },
  followingBtn: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(29, 185, 84, 0.14)',
  },
  followText: {
    ...typography.labelLg,
    color: colors.onSurface,
  },
  moreBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shuffleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    minHeight: 48,
    paddingHorizontal: spacing.gutterLg,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  shuffleText: {
    ...typography.labelLg,
    color: colors.onPrimary,
  },
  section: {
    gap: spacing.gutterMd,
  },
  sectionTitle: {
    ...typography.headlineMd,
    color: colors.onSurface,
  },
  songRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    minHeight: 56,
  },
  songMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    flex: 1,
    minWidth: 0,
  },
  rank: {
    ...typography.labelLg,
    color: colors.onSurfaceVariant,
    width: 16,
    textAlign: 'center',
  },
  songImg: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
  },
  songText: {
    flex: 1,
    minWidth: 0,
  },
  songTitle: {
    ...typography.titleMd,
    color: colors.onSurface,
  },
  songPlays: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  horizontalList: {
    gap: spacing.gutterMd,
  },
  albumCard: {
    width: 144,
    gap: spacing.gutterSm,
  },
  albumImg: {
    width: 144,
    height: 144,
    borderRadius: radius.default,
  },
  albumTitle: {
    ...typography.titleMd,
    color: colors.onSurface,
  },
  albumSub: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  aboutCard: {
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.md,
    padding: spacing.gutterMd,
    gap: spacing.gutterSm,
  },
  aboutBio: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
  },
});

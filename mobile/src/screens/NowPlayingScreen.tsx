import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  PanResponder,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { formatTime, usePlayer } from '../context/PlayerContext';
import { DevicePickerModal, LyricsModal, TrackOptionsModal } from '../components/PlayerModals';
import { Track } from '../data/mockData';
import { colors, radius, spacing, typography } from '../theme/tokens';

interface NowPlayingScreenProps {
  onClose: () => void;
  onOpenQueue: () => void;
  onOpenArtist: (artistId: string) => void;
}

export function NowPlayingScreen({ onClose, onOpenQueue, onOpenArtist }: NowPlayingScreenProps) {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    playbackError,
    isLiked,
    isShuffle,
    repeatMode,
    progressSec,
    durationSec,
    activeDevice,
    togglePlay,
    toggleLike,
    toggleShuffle,
    cycleRepeat,
    nextTrack,
    prevTrack,
    seekTo,
    showToast,
  } = usePlayer();

  const [sliderWidth, setSliderWidth] = useState(320);
  const sliderWidthRef = useRef(320);
  const durationRef = useRef(durationSec);
  durationRef.current = durationSec;

  const [showDevices, setShowDevices] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const x = evt.nativeEvent.locationX;
          const ratio = Math.max(0, Math.min(1, x / Math.max(1, sliderWidthRef.current)));
          seekTo(ratio * Math.max(1, durationRef.current));
        },
        onPanResponderMove: (evt) => {
          const x = evt.nativeEvent.locationX;
          const ratio = Math.max(0, Math.min(1, x / Math.max(1, sliderWidthRef.current)));
          seekTo(ratio * Math.max(1, durationRef.current));
        },
      }),
    [seekTo]
  );

  const safeDuration = Math.max(1, durationSec);
  const progressPct = Math.min(100, (progressSec / safeDuration) * 100);
  const remaining = Math.max(0, durationSec - progressSec);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Listening to "${currentTrack.title}" by ${currentTrack.artist} on Music Vault`,
      });
    } catch {
      showToast(`Shared "${currentTrack.title}"`);
    }
  };

  return (
    <>
      <LinearGradient
        colors={['rgba(53, 96, 115, 0.5)', colors.surfaceContainerLow, colors.surface]}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <Pressable style={styles.topBtn} onPress={onClose} accessibilityLabel="Minimize player">
              <MaterialIcons name="keyboard-arrow-down" size={28} color={colors.onSurface} />
            </Pressable>
            <View style={styles.topCenter}>
              <Text style={styles.playingFrom}>PLAYING FROM VAULT</Text>
              <Text style={styles.playlistName} numberOfLines={1}>
                {currentTrack.album}
              </Text>
            </View>
            <Pressable
              style={styles.topBtn}
              onPress={() => setMenuTrack(currentTrack)}
              accessibilityLabel="More options"
            >
              <MaterialIcons name="more-vert" size={22} color={colors.onSurface} />
            </Pressable>
          </View>

          {/* Central Square Album Artwork */}
          <View style={styles.artworkWrap}>
            <Image source={{ uri: currentTrack.image }} style={styles.artwork} />
          </View>

          {playbackError ? (
            <View style={styles.errorPill}>
              <MaterialIcons name="warning-amber" size={16} color={colors.error} />
              <Text style={styles.errorText} numberOfLines={2}>
                Stream unavailable ({playbackError})
              </Text>
            </View>
          ) : null}

          {/* Track Title, Artist & Like */}
          <View style={styles.trackHeader}>
            <View style={styles.trackMeta}>
              <Text style={styles.trackTitle} numberOfLines={1}>
                {currentTrack.title}
              </Text>
              <Pressable onPress={() => onOpenArtist(currentTrack.artistId)}>
                <Text style={styles.trackArtist} numberOfLines={1}>
                  {currentTrack.artist}
                </Text>
              </Pressable>
            </View>
            <Pressable
              style={styles.likeBtn}
              onPress={() => toggleLike(currentTrack.id)}
              accessibilityLabel={isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
            >
              <MaterialIcons
                name={isLiked ? 'favorite' : 'favorite-border'}
                size={26}
                color={isLiked ? colors.primary : colors.onSurfaceVariant}
              />
            </Pressable>
          </View>

          {/* Progress Bar & Timestamps */}
          <View style={styles.progressSection}>
            <View
              style={styles.sliderHitArea}
              onLayout={(e) => {
                const w = e.nativeEvent.layout.width;
                setSliderWidth(w);
                sliderWidthRef.current = w;
              }}
              {...panResponder.panHandlers}
            >
              <View style={styles.sliderTrack}>
                <View style={[styles.sliderFill, { width: `${progressPct}%` }]} />
                <View
                  style={[
                    styles.sliderThumb,
                    { left: Math.max(0, Math.min(sliderWidth - 12, (progressPct / 100) * sliderWidth - 6)) },
                  ]}
                />
              </View>
            </View>
            <View style={styles.timeRow}>
              <Text style={styles.timeText}>{formatTime(progressSec)}</Text>
              <Text style={styles.timeText}>-{formatTime(remaining)}</Text>
            </View>
          </View>

          {/* Primary Playback Controls */}
          <View style={styles.controlsRow}>
            <Pressable style={styles.smallCtrl} onPress={toggleShuffle} accessibilityLabel="Shuffle">
              <MaterialIcons
                name="shuffle"
                size={24}
                color={isShuffle ? colors.primary : colors.onSurfaceVariant}
              />
            </Pressable>
            <Pressable style={styles.medCtrl} onPress={prevTrack} accessibilityLabel="Previous track">
              <MaterialIcons name="skip-previous" size={34} color={colors.onSurface} />
            </Pressable>
            <Pressable
              style={styles.playBtn}
              onPress={togglePlay}
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            >
              {isBuffering ? (
                <ActivityIndicator size="small" color={colors.surface} />
              ) : (
                <MaterialIcons
                  name={isPlaying ? 'pause' : 'play-arrow'}
                  size={36}
                  color={colors.surface}
                />
              )}
            </Pressable>
            <Pressable style={styles.medCtrl} onPress={nextTrack} accessibilityLabel="Next track">
              <MaterialIcons name="skip-next" size={34} color={colors.onSurface} />
            </Pressable>
            <Pressable style={styles.smallCtrl} onPress={cycleRepeat} accessibilityLabel="Repeat">
              <MaterialIcons
                name={repeatMode === 'one' ? 'repeat-one' : 'repeat'}
                size={24}
                color={repeatMode !== 'off' ? colors.primary : colors.onSurfaceVariant}
              />
            </Pressable>
          </View>

          {/* Bottom Actions & Lyrics Teaser */}
          <View style={styles.footer}>
            <View style={styles.footerActions}>
              <Pressable style={styles.deviceBtn} onPress={() => setShowDevices(true)}>
                <MaterialIcons name="speaker-group" size={18} color={colors.primary} />
                <Text style={styles.deviceText}>{activeDevice.name}</Text>
              </Pressable>
              <View style={styles.footerRight}>
                <Pressable
                  style={styles.footerIconBtn}
                  onPress={() => setShowLyrics(true)}
                  accessibilityLabel="Lyrics"
                >
                  <MaterialIcons name="lyrics" size={20} color={colors.onSurfaceVariant} />
                </Pressable>
                <Pressable
                  style={styles.footerIconBtn}
                  onPress={handleShare}
                  accessibilityLabel="Share"
                >
                  <MaterialIcons name="share" size={20} color={colors.onSurfaceVariant} />
                </Pressable>
                <Pressable
                  style={styles.footerIconBtn}
                  onPress={onOpenQueue}
                  accessibilityLabel="Open queue"
                >
                  <MaterialIcons name="queue-music" size={22} color={colors.onSurfaceVariant} />
                </Pressable>
              </View>
            </View>

            <Pressable style={styles.lyricsCard} onPress={() => setShowLyrics(true)}>
              <View style={styles.lyricsHeader}>
                <Text style={styles.lyricsLabel}>Track Info &amp; Lyrics</Text>
                <MaterialIcons name="open-in-full" size={18} color={colors.onSurface} />
              </View>
              <Text style={styles.lyricsBody} numberOfLines={3}>
                {currentTrack.lyrics.slice(0, 2).join('\n')}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </LinearGradient>

      <DevicePickerModal visible={showDevices} onClose={() => setShowDevices(false)} />
      <LyricsModal visible={showLyrics} onClose={() => setShowLyrics(false)} />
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
    paddingHorizontal: spacing.gutterLg,
    paddingTop: spacing.gutterLg,
    paddingBottom: spacing.gutterLg,
    gap: spacing.gutterLg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.gutterSm,
  },
  topBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topCenter: {
    flex: 1,
    alignItems: 'center',
    minWidth: 0,
  },
  playingFrom: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    letterSpacing: 0.8,
  },
  playlistName: {
    ...typography.labelMd,
    color: colors.onSurface,
  },
  artworkWrap: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceContainer,
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
  errorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    paddingHorizontal: spacing.gutterMd,
    paddingVertical: spacing.gutterSm,
    borderRadius: radius.default,
    backgroundColor: 'rgba(255, 84, 73, 0.14)',
  },
  errorText: {
    ...typography.bodySm,
    color: colors.error,
    flex: 1,
  },
  trackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.gutterMd,
  },
  trackMeta: {
    flex: 1,
    minWidth: 0,
  },
  trackTitle: {
    ...typography.headlineLg,
    color: colors.onSurface,
  },
  trackArtist: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
  },
  likeBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressSection: {
    gap: spacing.gutterXs,
  },
  sliderHitArea: {
    paddingVertical: 10,
    justifyContent: 'center',
  },
  sliderTrack: {
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceContainerHigh,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderFill: {
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  sliderThumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: radius.full,
    backgroundColor: colors.onSurface,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  smallCtrl: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medCtrl: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: colors.onSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    gap: spacing.gutterMd,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  deviceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterXs,
    minHeight: 40,
    paddingHorizontal: spacing.gutterSm,
  },
  deviceText: {
    ...typography.labelSm,
    color: colors.primary,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
  },
  footerIconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lyricsCard: {
    borderRadius: radius.md,
    backgroundColor: colors.catLofi,
    padding: spacing.gutterMd,
    gap: spacing.gutterXs,
  },
  lyricsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lyricsLabel: {
    ...typography.labelLg,
    color: colors.onSurface,
  },
  lyricsBody: {
    ...typography.titleMd,
    color: colors.onSurface,
    lineHeight: 22,
  },
});

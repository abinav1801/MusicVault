import React, { useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { AUDIO_DEVICES, Track } from '../data/mockData';
import { usePlayer } from '../context/PlayerContext';
import { colors, radius, spacing, typography } from '../theme/tokens';

interface TrackOptionsModalProps {
  track: Track | null;
  onClose: () => void;
  onOpenArtist?: (artistId: string) => void;
}

export function TrackOptionsModal({ track, onClose, onOpenArtist }: TrackOptionsModalProps) {
  const {
    playlists,
    isTrackLiked,
    toggleLike,
    playNextInQueue,
    addToQueue,
    addSongToPlaylist,
    showToast,
  } = usePlayer();

  const [pickingPlaylist, setPickingPlaylist] = useState(false);

  if (!track) return null;
  const liked = isTrackLiked(track.id);

  const closeAll = () => {
    setPickingPlaylist(false);
    onClose();
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Listening to "${track.title}" by ${track.artist} on Music Vault`,
      });
    } catch {
      showToast(`Shared "${track.title}"`);
    }
    closeAll();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={closeAll}>
      <Pressable style={styles.backdrop} onPress={closeAll}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.handle} />
          <View style={styles.trackBanner}>
            <Image source={{ uri: track.image }} style={styles.bannerImg} />
            <View style={styles.bannerMeta}>
              <Text style={styles.bannerTitle} numberOfLines={1}>
                {track.title}
              </Text>
              <Text style={styles.bannerSub} numberOfLines={1}>
                {track.artist} • {track.album}
              </Text>
            </View>
          </View>

          {pickingPlaylist ? (
            <View style={styles.playlistPicker}>
              <View style={styles.pickerHeader}>
                <Pressable onPress={() => setPickingPlaylist(false)} style={styles.pickerBack}>
                  <MaterialIcons name="arrow-back" size={20} color={colors.onSurface} />
                </Pressable>
                <Text style={styles.sheetTitle}>Add to playlist</Text>
              </View>

              {playlists.length === 0 ? (
                <Text style={styles.emptyPlaylistText}>
                  No playlists yet. Create one in Your Library!
                </Text>
              ) : (
                <ScrollView style={styles.playlistList}>
                  {playlists.map((pl) => (
                    <Pressable
                      key={pl.id}
                      style={styles.optionRow}
                      onPress={async () => {
                        await addSongToPlaylist(pl.id, track);
                        closeAll();
                      }}
                    >
                      <MaterialIcons name="queue-music" size={22} color={colors.primary} />
                      <View style={styles.bannerMeta}>
                        <Text style={styles.optionText} numberOfLines={1}>
                          {pl.name}
                        </Text>
                        <Text style={styles.bannerSub}>
                          {pl.tracks.length} {pl.tracks.length === 1 ? 'song' : 'songs'}
                        </Text>
                      </View>
                      <MaterialIcons name="add" size={20} color={colors.onSurfaceVariant} />
                    </Pressable>
                  ))}
                </ScrollView>
              )}
            </View>
          ) : (
            <>
              <Pressable
                style={styles.optionRow}
                onPress={() => {
                  toggleLike(track.id);
                  closeAll();
                }}
              >
                <MaterialIcons
                  name={liked ? 'favorite' : 'favorite-border'}
                  size={22}
                  color={liked ? colors.primary : colors.onSurface}
                />
                <Text style={styles.optionText}>
                  {liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
                </Text>
              </Pressable>

              <Pressable
                style={styles.optionRow}
                onPress={() => setPickingPlaylist(true)}
              >
                <MaterialIcons name="playlist-add" size={24} color={colors.onSurface} />
                <Text style={styles.optionText}>Add to playlist</Text>
              </Pressable>

              <Pressable
                style={styles.optionRow}
                onPress={() => {
                  playNextInQueue(track);
                  closeAll();
                }}
              >
                <MaterialIcons name="playlist-play" size={24} color={colors.onSurface} />
                <Text style={styles.optionText}>Play next</Text>
              </Pressable>

              <Pressable
                style={styles.optionRow}
                onPress={() => {
                  addToQueue(track);
                  closeAll();
                }}
              >
                <MaterialIcons name="queue-music" size={22} color={colors.onSurface} />
                <Text style={styles.optionText}>Add to queue</Text>
              </Pressable>

              {onOpenArtist ? (
                <Pressable
                  style={styles.optionRow}
                  onPress={() => {
                    closeAll();
                    onOpenArtist(track.artistId);
                  }}
                >
                  <MaterialIcons name="person" size={22} color={colors.onSurface} />
                  <Text style={styles.optionText}>View artist ({track.artist})</Text>
                </Pressable>
              ) : null}

              <Pressable style={styles.optionRow} onPress={handleShare}>
                <MaterialIcons name="share" size={22} color={colors.onSurface} />
                <Text style={styles.optionText}>Share</Text>
              </Pressable>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function DevicePickerModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { activeDevice, setActiveDevice } = usePlayer();

  const iconFor = (type: string): keyof typeof MaterialIcons.glyphMap => {
    switch (type) {
      case 'earbuds':
        return 'headphones';
      case 'speaker':
        return 'speaker-group';
      case 'car':
        return 'directions-car';
      default:
        return 'smartphone';
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>Connect to a device</Text>
          <Text style={styles.sheetSub}>Select an output device for playback</Text>

          {AUDIO_DEVICES.map((dev) => {
            const selected = dev.id === activeDevice.id;
            return (
              <Pressable
                key={dev.id}
                style={[styles.deviceRow, selected && styles.deviceRowSelected]}
                onPress={() => {
                  setActiveDevice(dev);
                  onClose();
                }}
              >
                <MaterialIcons
                  name={iconFor(dev.type)}
                  size={24}
                  color={selected ? colors.primary : colors.onSurfaceVariant}
                />
                <View style={styles.bannerMeta}>
                  <Text style={[styles.optionText, selected && { color: colors.primary }]}>
                    {dev.name}
                  </Text>
                  <Text style={styles.bannerSub}>{dev.detail}</Text>
                </View>
                {selected ? (
                  <MaterialIcons name="graphic-eq" size={20} color={colors.primary} />
                ) : null}
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function LyricsModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { currentTrack, progressSec, durationSec, isPlaying, togglePlay } = usePlayer();
  const lines = currentTrack.lyrics;
  const activeIdx = Math.min(
    Math.max(0, lines.length - 1),
    Math.floor((progressSec / Math.max(1, durationSec)) * lines.length)
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.lyricsModal}>
        <View style={styles.lyricsTop}>
          <Pressable style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close lyrics">
            <MaterialIcons name="keyboard-arrow-down" size={28} color={colors.onSurface} />
          </Pressable>
          <View style={styles.lyricsTitleWrap}>
            <Text style={styles.bannerTitle} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <Text style={styles.lyricsArtist} numberOfLines={1}>
              {currentTrack.artist}
            </Text>
          </View>
          <Pressable style={styles.closeBtn} onPress={togglePlay} accessibilityLabel={isPlaying ? 'Pause' : 'Play'}>
            <MaterialIcons
              name={isPlaying ? 'pause-circle-filled' : 'play-circle-filled'}
              size={32}
              color={colors.onSurface}
            />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.lyricsScroll}>
          {lines.map((line, i) => {
            const active = i === activeIdx;
            const past = i < activeIdx;
            return (
              <Text
                key={`${i}-${line}`}
                style={[
                  styles.lyricLine,
                  active && styles.lyricLineActive,
                  past && styles.lyricLinePast,
                ]}
              >
                {line}
              </Text>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surfaceContainerLow,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.gutterSm,
    paddingBottom: spacing.gutterXl,
    gap: spacing.gutterXs,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.outline,
    alignSelf: 'center',
    marginBottom: spacing.gutterSm,
  },
  trackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    paddingBottom: spacing.gutterMd,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
    marginBottom: spacing.gutterXs,
  },
  bannerImg: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
  },
  bannerMeta: {
    flex: 1,
    minWidth: 0,
  },
  bannerTitle: {
    ...typography.titleMd,
    color: colors.onSurface,
  },
  bannerSub: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    minHeight: 48,
    paddingHorizontal: spacing.gutterXs,
  },
  optionText: {
    ...typography.bodyMd,
    color: colors.onSurface,
    fontWeight: '500',
  },
  playlistPicker: {
    gap: spacing.gutterSm,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
  },
  pickerBack: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playlistList: {
    maxHeight: 240,
  },
  emptyPlaylistText: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    paddingVertical: spacing.gutterMd,
  },
  sheetTitle: {
    ...typography.headlineMd,
    color: colors.onSurface,
  },
  sheetSub: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
    marginBottom: spacing.gutterSm,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    padding: spacing.gutterMd,
    borderRadius: radius.default,
    backgroundColor: colors.surfaceContainer,
    marginTop: spacing.gutterXs,
  },
  deviceRowSelected: {
    borderWidth: 1,
    borderColor: colors.primary,
  },
  lyricsModal: {
    flex: 1,
    backgroundColor: colors.catLofi,
    paddingTop: spacing.gutterXl,
    paddingHorizontal: spacing.gutterLg,
  },
  lyricsTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.gutterMd,
  },
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lyricsTitleWrap: {
    flex: 1,
    alignItems: 'center',
    minWidth: 0,
  },
  lyricsArtist: {
    ...typography.bodySm,
    color: 'rgba(255,255,255,0.8)',
  },
  lyricsScroll: {
    paddingVertical: spacing.gutterLg,
    gap: spacing.gutterLg,
  },
  lyricLine: {
    ...typography.headlineLg,
    color: 'rgba(255,255,255,0.45)',
    lineHeight: 34,
  },
  lyricLineActive: {
    color: colors.onSurface,
  },
  lyricLinePast: {
    color: 'rgba(255,255,255,0.75)',
  },
});

import React from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { usePlayer } from '../context/PlayerContext';
import { colors, radius, spacing, typography } from '../theme/tokens';

interface MiniPlayerProps {
  onOpenNowPlaying: () => void;
}

export function MiniPlayer({ onOpenNowPlaying }: MiniPlayerProps) {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    isLiked,
    progressSec,
    durationSec,
    togglePlay,
    toggleLike,
  } = usePlayer();

  const progressPct =
    durationSec > 0 ? Math.min(100, (progressSec / durationSec) * 100) : 0;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Pressable style={styles.trackInfo} onPress={onOpenNowPlaying}>
          <Image source={{ uri: currentTrack.image }} style={styles.artwork} />
          <View style={styles.textWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <Text style={styles.artist} numberOfLines={1}>
              {currentTrack.artist}
            </Text>
          </View>
        </Pressable>

        <View style={styles.actions}>
          <Pressable
            onPress={() => toggleLike(currentTrack.id)}
            hitSlop={8}
            accessibilityLabel={isLiked ? 'Unlike song' : 'Like song'}
            style={styles.iconBtn}
          >
            <MaterialIcons
              name={isLiked ? 'favorite' : 'favorite-border'}
              size={22}
              color={isLiked ? colors.primary : colors.onSurfaceVariant}
            />
          </Pressable>
          <Pressable
            onPress={togglePlay}
            hitSlop={8}
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            style={styles.iconBtn}
          >
            {isBuffering ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <MaterialIcons
                name={isPlaying ? 'pause' : 'play-arrow'}
                size={26}
                color={colors.onSurface}
              />
            )}
          </Pressable>
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: spacing.gutterSm,
    marginBottom: spacing.gutterXs,
    borderRadius: radius.default,
    backgroundColor: colors.secondary,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.gutterSm,
    gap: spacing.gutterSm,
  },
  trackInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    flex: 1,
    minWidth: 0,
  },
  artwork: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    ...typography.labelLg,
    color: colors.onSurface,
  },
  artist: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterXs,
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 2,
    backgroundColor: colors.outlineVariant,
    width: '100%',
  },
  progressFill: {
    height: 2,
    backgroundColor: colors.primary,
  },
});

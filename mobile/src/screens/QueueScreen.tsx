import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { usePlayer } from '../context/PlayerContext';
import { colors, radius, spacing, typography } from '../theme/tokens';

interface QueueScreenProps {
  onBack: () => void;
}

export function QueueScreen({ onBack }: QueueScreenProps) {
  const {
    songs,
    currentTrack,
    queue,
    playTrack,
    addToQueue,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
  } = usePlayer();

  const suggestions = songs.filter(
    (t) => t.id !== currentTrack.id && !queue.some((q) => q.id === t.id)
  ).slice(0, 4);

  return (
    <View style={styles.container}>
      {/* Top Contextual Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable style={styles.backBtn} onPress={onBack} accessibilityLabel="Back to Now Playing">
            <MaterialIcons name="arrow-back" size={22} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.headerTitle}>Queue</Text>
        </View>
        <Pressable
          style={[styles.clearBtn, queue.length === 0 && { opacity: 0.4 }]}
          disabled={queue.length === 0}
          onPress={clearQueue}
        >
          <Text style={styles.clearBtnText}>Clear queue</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Now Playing */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Now playing</Text>
          <Pressable style={styles.nowPlayingCard} onPress={onBack}>
            <Image source={{ uri: currentTrack.image }} style={styles.thumb} />
            <View style={styles.trackMeta}>
              <Text style={[styles.trackTitle, { color: colors.primary }]} numberOfLines={1}>
                {currentTrack.title}
              </Text>
              <Text style={styles.trackArtist} numberOfLines={1}>
                {currentTrack.artist}
              </Text>
            </View>
            <MaterialIcons name="graphic-eq" size={20} color={colors.primary} />
          </Pressable>
        </View>

        {/* Next in Queue */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>Next in queue</Text>
            <Text style={styles.countText}>
              {queue.length} {queue.length === 1 ? 'song' : 'songs'}
            </Text>
          </View>

          {queue.length === 0 ? (
            <Text style={styles.emptyText}>Your queue is empty. Add tracks below.</Text>
          ) : (
            queue.map((item, index) => (
              <View key={`queue-${item.id}-${index}`} style={styles.queueRow}>
                <View style={styles.reorderGroup}>
                  <Pressable
                    onPress={() => moveQueueItem(index, index - 1)}
                    disabled={index === 0}
                    style={[styles.reorderBtn, index === 0 && { opacity: 0.25 }]}
                    accessibilityLabel={`Move ${item.title} up`}
                  >
                    <MaterialIcons name="keyboard-arrow-up" size={20} color={colors.onSurfaceVariant} />
                  </Pressable>
                  <Pressable
                    onPress={() => moveQueueItem(index, index + 1)}
                    disabled={index === queue.length - 1}
                    style={[styles.reorderBtn, index === queue.length - 1 && { opacity: 0.25 }]}
                    accessibilityLabel={`Move ${item.title} down`}
                  >
                    <MaterialIcons name="keyboard-arrow-down" size={20} color={colors.onSurfaceVariant} />
                  </Pressable>
                </View>

                <Pressable
                  style={styles.queueMain}
                  onPress={() => {
                    removeFromQueue(item.id);
                    playTrack(item);
                  }}
                >
                  <Image source={{ uri: item.image }} style={styles.thumb} />
                  <View style={styles.trackMeta}>
                    <Text style={styles.trackTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.trackArtist} numberOfLines={1}>
                      {item.artist}
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  onPress={() => removeFromQueue(item.id)}
                  style={styles.actionBtn}
                  accessibilityLabel={`Remove ${item.title}`}
                >
                  <MaterialIcons name="close" size={20} color={colors.onSurfaceVariant} />
                </Pressable>
              </View>
            ))
          )}
        </View>

        {/* Add to Queue Suggestions */}
        {suggestions.length > 0 && (
          <View style={[styles.section, styles.suggestionsSection]}>
            <Text style={styles.suggestionsTitle}>Add to queue</Text>
            <Text style={styles.suggestionsSub}>Quickly append tracks from your current session.</Text>
            {suggestions.map((track) => (
              <View key={track.id} style={styles.suggestionRow}>
                <Image source={{ uri: track.image }} style={styles.thumb} />
                <View style={styles.trackMeta}>
                  <Text style={styles.trackTitle} numberOfLines={1}>
                    {track.title}
                  </Text>
                  <Text style={styles.trackArtist} numberOfLines={1}>
                    {track.artist}
                  </Text>
                </View>
                <Pressable
                  onPress={() => addToQueue(track)}
                  style={styles.addBtn}
                  accessibilityLabel={`Add ${track.title} to queue`}
                >
                  <MaterialIcons name="add" size={20} color={colors.primary} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  header: {
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.gutterLg,
    paddingBottom: spacing.gutterMd,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.headlineMd,
    color: colors.onSurface,
  },
  clearBtn: {
    minHeight: 36,
    paddingHorizontal: spacing.gutterMd,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.outline,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearBtnText: {
    ...typography.labelMd,
    color: colors.onSurface,
  },
  content: {
    paddingHorizontal: spacing.pageMargin,
    paddingVertical: spacing.gutterLg,
    gap: spacing.section,
  },
  section: {
    gap: spacing.gutterSm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    ...typography.titleMd,
    color: colors.onSurfaceVariant,
  },
  countText: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
  },
  nowPlayingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    padding: spacing.gutterSm,
    borderRadius: radius.default,
    backgroundColor: colors.surfaceContainerLow,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
  },
  trackMeta: {
    flex: 1,
    minWidth: 0,
  },
  trackTitle: {
    ...typography.titleMd,
    color: colors.onSurface,
  },
  trackArtist: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  emptyText: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    paddingVertical: spacing.gutterSm,
  },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    minHeight: 56,
    paddingVertical: spacing.gutterXs,
  },
  reorderGroup: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  reorderBtn: {
    width: 26,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    flex: 1,
    minWidth: 0,
  },
  actionBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionsSection: {
    paddingTop: spacing.gutterSm,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  suggestionsTitle: {
    ...typography.titleMd,
    color: colors.onSurface,
  },
  suggestionsSub: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
    minHeight: 56,
    paddingVertical: spacing.gutterXs,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

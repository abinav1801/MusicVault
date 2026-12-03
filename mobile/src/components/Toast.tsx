import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { usePlayer } from '../context/PlayerContext';
import { colors, radius, spacing, typography } from '../theme/tokens';

export function Toast({ bottomOffset = 148 }: { bottomOffset?: number }) {
  const { toastMessage } = usePlayer();
  if (!toastMessage) return null;

  return (
    <View pointerEvents="none" style={[styles.wrapper, { bottom: bottomOffset }]}>
      <View style={styles.pill}>
        <MaterialIcons name="check-circle" size={16} color={colors.primary} />
        <Text style={styles.text} numberOfLines={1}>
          {toastMessage}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.pageMargin,
    right: spacing.pageMargin,
    alignItems: 'center',
    zIndex: 100,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    backgroundColor: colors.surfaceContainerHigh,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    paddingHorizontal: spacing.gutterMd,
    paddingVertical: 10,
    borderRadius: radius.full,
    maxWidth: '92%',
  },
  text: {
    ...typography.labelMd,
    color: colors.onSurface,
  },
});

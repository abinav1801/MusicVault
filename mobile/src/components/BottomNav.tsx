import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { colors, spacing, typography } from '../theme/tokens';

export type TabRoute = 'Home' | 'Search' | 'YourLibrary';

interface BottomNavProps {
  activeTab: TabRoute;
  onSelectTab: (tab: TabRoute) => void;
}

const TABS: { key: TabRoute; label: string; icon: keyof typeof MaterialIcons.glyphMap }[] = [
  { key: 'Home', label: 'Home', icon: 'home' },
  { key: 'Search', label: 'Search', icon: 'search' },
  { key: 'YourLibrary', label: 'Your Library', icon: 'library-music' },
];

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <View style={styles.container}>
      {TABS.map((tab) => {
        const active = activeTab === tab.key;
        return (
          <Pressable
            key={tab.key}
            style={styles.tab}
            onPress={() => onSelectTab(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <MaterialIcons
              name={tab.icon}
              size={24}
              color={active ? colors.onSurface : colors.onSurfaceVariant}
            />
            <Text style={[styles.label, active ? styles.labelActive : styles.labelInactive]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: 'rgba(18, 18, 18, 0.96)',
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
    paddingTop: spacing.gutterSm,
    paddingBottom: spacing.gutterMd,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: {
    ...typography.labelSm,
  },
  labelActive: {
    color: colors.onSurface,
    fontWeight: '600',
  },
  labelInactive: {
    color: colors.onSurfaceVariant,
  },
});

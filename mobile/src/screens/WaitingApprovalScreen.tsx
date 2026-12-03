import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { colors, radius, spacing, typography } from '../theme/tokens';

export function WaitingApprovalScreen() {
  const { user, profile, refreshingProfile, profileError, refreshProfile, signOut } = useAuth();
  const isRejected = profile?.status === 'rejected';
  const email = profile?.email || user?.email || 'Unknown email';

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[
          isRejected ? 'rgba(255, 84, 73, 0.16)' : 'rgba(29, 185, 84, 0.16)',
          'rgba(18, 18, 18, 0.6)',
          colors.surface,
        ]}
        style={styles.ambientGradient}
      />

      <View style={styles.card}>
        <View style={[styles.iconCircle, isRejected ? styles.iconRejected : styles.iconPending]}>
          <MaterialIcons
            name={isRejected ? 'block' : 'hourglass-top'}
            size={36}
            color={isRejected ? colors.error : colors.primary}
          />
        </View>

        <View
          style={[
            styles.statusPill,
            isRejected ? styles.statusPillRejected : styles.statusPillPending,
          ]}
        >
          <Text
            style={[
              styles.statusPillText,
              { color: isRejected ? colors.error : colors.primary },
            ]}
          >
            {isRejected ? 'ACCESS REVOKED' : 'PENDING APPROVAL'}
          </Text>
        </View>

        <Text style={styles.title}>
          {isRejected ? 'Account Access Denied' : 'Waiting for Admin Approval'}
        </Text>

        <Text style={styles.subtitle}>
          {isRejected
            ? 'Your account does not currently have access to Music Vault. Contact an administrator if you believe this is a mistake.'
            : 'Your account has been created and is awaiting review by an administrator. Tap Refresh Status once approved.'}
        </Text>

        <View style={styles.emailBox}>
          <MaterialIcons name="alternate-email" size={18} color={colors.onSurfaceVariant} />
          <Text style={styles.emailText} numberOfLines={1}>
            {email}
          </Text>
        </View>

        {profileError ? (
          <View style={styles.errorBox}>
            <MaterialIcons name="warning-amber" size={18} color={colors.error} />
            <Text style={styles.errorText}>{profileError}</Text>
          </View>
        ) : null}

        <Pressable
          style={[styles.primaryBtn, refreshingProfile && styles.btnDisabled]}
          onPress={refreshProfile}
          disabled={refreshingProfile}
        >
          {refreshingProfile ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <View style={styles.btnInner}>
              <MaterialIcons name="refresh" size={20} color={colors.onPrimary} />
              <Text style={styles.primaryBtnText}>Refresh Status</Text>
            </View>
          )}
        </Pressable>

        <Pressable style={styles.secondaryBtn} onPress={signOut}>
          <MaterialIcons name="logout" size={18} color={colors.onSurface} />
          <Text style={styles.secondaryBtnText}>Sign Out</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    paddingHorizontal: spacing.gutterLg,
  },
  ambientGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 260,
  },
  card: {
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: spacing.gutterLg,
    alignItems: 'center',
    gap: spacing.gutterMd,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPending: {
    backgroundColor: 'rgba(29, 185, 84, 0.14)',
  },
  iconRejected: {
    backgroundColor: 'rgba(255, 84, 73, 0.14)',
  },
  statusPill: {
    paddingHorizontal: spacing.gutterMd,
    paddingVertical: spacing.gutterXs,
    borderRadius: radius.full,
  },
  statusPillPending: {
    backgroundColor: 'rgba(29, 185, 84, 0.14)',
  },
  statusPillRejected: {
    backgroundColor: 'rgba(255, 84, 73, 0.14)',
  },
  statusPillText: {
    ...typography.labelSm,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  title: {
    ...typography.headlineLg,
    color: colors.onSurface,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
  },
  emailBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.gutterSm,
    paddingHorizontal: spacing.gutterMd,
    paddingVertical: 12,
    borderRadius: radius.default,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  emailText: {
    ...typography.labelLg,
    color: colors.onSurface,
  },
  errorBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    padding: spacing.gutterSm,
    borderRadius: radius.default,
    backgroundColor: 'rgba(255, 84, 73, 0.14)',
  },
  errorText: {
    ...typography.bodySm,
    color: colors.error,
    flex: 1,
  },
  primaryBtn: {
    width: '100%',
    minHeight: 48,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.gutterXs,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
  },
  primaryBtnText: {
    ...typography.labelLg,
    color: colors.onPrimary,
    fontWeight: '700',
  },
  secondaryBtn: {
    width: '100%',
    minHeight: 46,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.outline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.gutterSm,
  },
  secondaryBtnText: {
    ...typography.labelLg,
    color: colors.onSurface,
  },
});

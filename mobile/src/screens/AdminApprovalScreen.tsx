import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { ProfileStatus, UserProfile, useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { supabase } from '../lib/supabase';
import { colors, radius, spacing, typography } from '../theme/tokens';

export function AdminApprovalScreen() {
  const { user: currentUser, signOut } = useAuth();
  const { showToast } = usePlayer();
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadProfiles = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);

    try {
      const { data: sessionCheck } = await supabase.auth.getSession();
      if (!sessionCheck.session?.access_token) {
        setErrorMsg('Session not active. Please sign in again.');
        return;
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, status, is_admin, created_at')
        .order('created_at', { ascending: false });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      const mapped: UserProfile[] = (data ?? []).map((row) => ({
        id: row.id,
        email: row.email ?? null,
        status: (row.status as ProfileStatus) || 'pending',
        is_admin: Boolean(row.is_admin),
        created_at: row.created_at,
      }));
      setProfiles(mapped);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  const handleUpdateStatus = async (target: UserProfile, nextStatus: 'approved' | 'rejected') => {
    const previous = profiles;
    setUpdatingId(target.id);
    // Optimistically update UI immediately
    setProfiles((prev) =>
      prev.map((p) => (p.id === target.id ? { ...p, status: nextStatus } : p))
    );

    const { error } = await supabase
      .from('profiles')
      .update({ status: nextStatus })
      .eq('id', target.id);

    setUpdatingId(null);

    if (error) {
      setProfiles(previous);
      setErrorMsg(error.message);
      showToast(`Failed to update ${target.email ?? 'user'}`);
      return;
    }

    showToast(
      nextStatus === 'approved'
        ? `Approved ${target.email ?? 'user'}`
        : `Revoked ${target.email ?? 'user'}`
    );
  };

  const pendingUsers = profiles.filter((p) => p.status === 'pending');
  const approvedUsers = profiles.filter((p) => p.status === 'approved');
  const rejectedUsers = profiles.filter((p) => p.status === 'rejected');

  const formatDate = (iso?: string) => {
    if (!iso) return 'Recently';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Recently';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const renderUserCard = (item: UserProfile, mode: 'pending' | 'approved' | 'rejected') => {
    const busy = updatingId === item.id;
    const isSelf = item.id === currentUser?.id;

    return (
      <View key={item.id} style={styles.userCard}>
        <View style={styles.userTop}>
          <View style={styles.avatarCircle}>
            <MaterialIcons
              name={item.is_admin ? 'admin-panel-settings' : 'person'}
              size={20}
              color={item.is_admin ? colors.primary : colors.onSurfaceVariant}
            />
          </View>
          <View style={styles.userMeta}>
            <View style={styles.emailRow}>
              <Text style={styles.userEmail} numberOfLines={1}>
                {item.email || item.id}
              </Text>
              {item.is_admin ? (
                <View style={styles.adminBadge}>
                  <Text style={styles.adminBadgeText}>ADMIN</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.userDate}>Requested {formatDate(item.created_at)}</Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          {mode !== 'approved' ? (
            <Pressable
              style={[styles.approveBtn, busy && styles.btnDisabled]}
              disabled={busy}
              onPress={() => handleUpdateStatus(item, 'approved')}
            >
              {busy ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <>
                  <MaterialIcons name="check" size={16} color={colors.onPrimary} />
                  <Text style={styles.approveText}>Approve</Text>
                </>
              )}
            </Pressable>
          ) : null}

          {mode !== 'rejected' ? (
            <Pressable
              style={[
                styles.revokeBtn,
                (busy || isSelf) && styles.btnDisabled,
              ]}
              disabled={busy || isSelf}
              onPress={() => handleUpdateStatus(item, 'rejected')}
            >
              <MaterialIcons name="block" size={16} color={colors.error} />
              <Text style={styles.revokeText}>{isSelf ? 'Current Admin' : 'Revoke'}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadProfiles(true)}
          tintColor={colors.primary}
        />
      }
    >
      <LinearGradient
        colors={['rgba(29, 185, 84, 0.16)', 'rgba(18, 18, 18, 0.6)', colors.surface]}
        style={styles.ambientGradient}
      />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Admin Approvals</Text>
          <Text style={styles.subtitle}>Manage user access to Music Vault</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            style={styles.iconBtn}
            onPress={() => loadProfiles(true)}
            accessibilityLabel="Refresh users"
          >
            <MaterialIcons name="refresh" size={22} color={colors.onSurface} />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={signOut} accessibilityLabel="Sign out">
            <MaterialIcons name="logout" size={22} color={colors.onSurfaceVariant} />
          </Pressable>
        </View>
      </View>

      {/* Summary Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={[styles.statNumber, { color: colors.primary }]}>{pendingUsers.length}</Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{approvedUsers.length}</Text>
          <Text style={styles.statLabel}>Approved</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statNumber, { color: colors.error }]}>{rejectedUsers.length}</Text>
          <Text style={styles.statLabel}>Revoked</Text>
        </View>
      </View>

      {errorMsg ? (
        <View style={styles.errorBox}>
          <MaterialIcons name="error-outline" size={18} color={colors.error} />
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.emptyText}>Loading profiles...</Text>
        </View>
      ) : (
        <>
          {/* Pending Requests */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Pending Requests</Text>
              <Text style={styles.countText}>{pendingUsers.length}</Text>
            </View>
            {pendingUsers.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>No pending access requests.</Text>
              </View>
            ) : (
              pendingUsers.map((item) => renderUserCard(item, 'pending'))
            )}
          </View>

          {/* Approved Users */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Approved Users</Text>
              <Text style={styles.countText}>{approvedUsers.length}</Text>
            </View>
            {approvedUsers.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>No approved users yet.</Text>
              </View>
            ) : (
              approvedUsers.map((item) => renderUserCard(item, 'approved'))
            )}
          </View>

          {/* Revoked Users */}
          {rejectedUsers.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Revoked / Rejected</Text>
                <Text style={styles.countText}>{rejectedUsers.length}</Text>
              </View>
              {rejectedUsers.map((item) => renderUserCard(item, 'rejected'))}
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  content: {
    paddingBottom: 40,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.gutterSm,
  },
  headerLeft: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.headlineLg,
    color: colors.onSurface,
  },
  subtitle: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  headerActions: {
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
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.pageMargin,
    gap: spacing.gutterSm,
    marginBottom: spacing.section,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    paddingVertical: spacing.gutterMd,
    alignItems: 'center',
    gap: 2,
  },
  statNumber: {
    ...typography.headlineLg,
    color: colors.onSurface,
  },
  statLabel: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
  },
  errorBox: {
    marginHorizontal: spacing.pageMargin,
    marginBottom: spacing.gutterMd,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    padding: spacing.gutterMd,
    borderRadius: radius.default,
    backgroundColor: 'rgba(255, 84, 73, 0.14)',
  },
  errorText: {
    ...typography.bodySm,
    color: colors.error,
    flex: 1,
  },
  loaderWrap: {
    paddingVertical: spacing.gutterXl,
    alignItems: 'center',
    gap: spacing.gutterSm,
  },
  section: {
    paddingHorizontal: spacing.pageMargin,
    marginBottom: spacing.section,
    gap: spacing.gutterSm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.titleLg,
    color: colors.onSurface,
  },
  countText: {
    ...typography.labelMd,
    color: colors.onSurfaceVariant,
  },
  emptyBox: {
    padding: spacing.gutterMd,
    borderRadius: radius.default,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  emptyText: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  userCard: {
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: spacing.gutterMd,
    gap: spacing.gutterMd,
  },
  userTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterMd,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
  },
  userEmail: {
    ...typography.titleMd,
    color: colors.onSurface,
    flexShrink: 1,
  },
  adminBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(29, 185, 84, 0.16)',
  },
  adminBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  userDate: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.gutterSm,
  },
  approveBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  approveText: {
    ...typography.labelMd,
    color: colors.onPrimary,
    fontWeight: '700',
  },
  revokeBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 84, 73, 0.5)',
    backgroundColor: 'rgba(255, 84, 73, 0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  revokeText: {
    ...typography.labelMd,
    color: colors.error,
    fontWeight: '600',
  },
  btnDisabled: {
    opacity: 0.45,
  },
});

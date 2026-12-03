import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { colors, radius, spacing, typography } from '../theme/tokens';

interface LoginScreenProps {
  onGoToRegister: () => void;
}

export function LoginScreen({ onGoToRegister }: LoginScreenProps) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignIn = async () => {
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await signIn(email, password);
      if (res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <LinearGradient
          colors={['rgba(29, 185, 84, 0.2)', 'rgba(18, 18, 18, 0.6)', colors.surface]}
          style={styles.ambientGradient}
        />

        {/* Brand Header */}
        <View style={styles.brandBlock}>
          <View style={styles.logoBadge}>
            <MaterialIcons name="graphic-eq" size={32} color={colors.onPrimary} />
          </View>
          <Text style={styles.brandTitle}>Music Vault</Text>
          <Text style={styles.brandSubtitle}>Sign in to access your music vault</Text>
        </View>

        {/* Auth Card */}
        <View style={styles.card}>
          {errorMsg ? (
            <View style={styles.errorBox}>
              <MaterialIcons name="error-outline" size={18} color={colors.error} />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email</Text>
            <View style={styles.inputWrap}>
              <MaterialIcons name="mail-outline" size={20} color={colors.onSurfaceVariant} />
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.outline}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.inputWrap}>
              <MaterialIcons name="lock-outline" size={20} color={colors.onSurfaceVariant} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                placeholderTextColor={colors.outline}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                style={styles.input}
                onSubmitEditing={handleSignIn}
              />
              <Pressable
                onPress={() => setShowPassword((s) => !s)}
                hitSlop={8}
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                <MaterialIcons
                  name={showPassword ? 'visibility-off' : 'visibility'}
                  size={20}
                  color={colors.onSurfaceVariant}
                />
              </Pressable>
            </View>
          </View>

          <Pressable
            style={[styles.primaryBtn, submitting && styles.btnDisabled]}
            onPress={handleSignIn}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={styles.primaryBtnText}>Sign In</Text>
            )}
          </Pressable>
        </View>

        {/* Link to Register */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Don&apos;t have access yet?</Text>
          <Pressable onPress={onGoToRegister}>
            <Text style={styles.footerLink}>Request Access / Register</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.gutterLg,
    paddingVertical: spacing.gutterXl,
    gap: spacing.gutterLg,
  },
  ambientGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 260,
  },
  brandBlock: {
    alignItems: 'center',
    gap: spacing.gutterSm,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.gutterXs,
  },
  brandTitle: {
    ...typography.displayLgMobile,
    color: colors.onSurface,
  },
  brandSubtitle: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: spacing.gutterLg,
    gap: spacing.gutterMd,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    padding: spacing.gutterMd,
    borderRadius: radius.default,
    backgroundColor: 'rgba(255, 84, 73, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 84, 73, 0.35)',
  },
  errorText: {
    ...typography.bodySm,
    color: colors.error,
    flex: 1,
  },
  fieldGroup: {
    gap: spacing.gutterXs,
  },
  label: {
    ...typography.labelMd,
    color: colors.onSurfaceVariant,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutterSm,
    minHeight: 48,
    paddingHorizontal: spacing.gutterMd,
    borderRadius: radius.default,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  input: {
    flex: 1,
    ...typography.bodyMd,
    color: colors.onSurface,
    paddingVertical: 10,
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.gutterXs,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  primaryBtnText: {
    ...typography.labelLg,
    color: colors.onPrimary,
    fontWeight: '700',
  },
  footerRow: {
    alignItems: 'center',
    gap: spacing.gutterXs,
  },
  footerText: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  footerLink: {
    ...typography.labelLg,
    color: colors.primary,
  },
});

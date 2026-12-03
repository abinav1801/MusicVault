import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

export type ProfileStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  id: string;
  email: string | null;
  status: ProfileStatus;
  is_admin: boolean;
  created_at?: string;
}

interface AuthResult {
  error: string | null;
  needsEmailConfirmation?: boolean;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  initializing: boolean;
  loadingProfile: boolean;
  refreshingProfile: boolean;
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string) => Promise<AuthResult>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [initializing, setInitializing] = useState<boolean>(true);
  const [loadingProfile, setLoadingProfile] = useState<boolean>(false);
  const [refreshingProfile, setRefreshingProfile] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const fetchProfile = useCallback(async (user: User): Promise<UserProfile | null> => {
    setProfileError(null);
    const { data: sessionCheck } = await supabase.auth.getSession();
    if (!sessionCheck.session?.access_token) {
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, status, is_admin, created_at')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      setProfileError(error.message);
      return null;
    }

    if (data) {
      const normalized: UserProfile = {
        id: data.id,
        email: data.email ?? user.email ?? null,
        status: (data.status as ProfileStatus) || 'pending',
        is_admin: Boolean(data.is_admin),
        created_at: data.created_at,
      };
      setProfile(normalized);
      return normalized;
    }

    // Fallback: create a pending profile row if no DB trigger created one
    const { data: inserted, error: insertError } = await supabase
      .from('profiles')
      .insert({
        id: user.id,
        email: user.email ?? '',
        status: 'pending',
        is_admin: false,
      })
      .select('id, email, status, is_admin, created_at')
      .maybeSingle();

    if (insertError) {
      setProfileError(insertError.message);
      const fallback: UserProfile = {
        id: user.id,
        email: user.email ?? null,
        status: 'pending',
        is_admin: false,
      };
      setProfile(fallback);
      return fallback;
    }

    const created: UserProfile = {
      id: inserted?.id ?? user.id,
      email: inserted?.email ?? user.email ?? null,
      status: (inserted?.status as ProfileStatus) || 'pending',
      is_admin: Boolean(inserted?.is_admin),
      created_at: inserted?.created_at,
    };
    setProfile(created);
    return created;
  }, []);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        const activeSession = data.session ?? null;
        setSession(activeSession);
        if (activeSession?.user) {
          await fetchProfile(activeSession.user);
        } else {
          setProfile(null);
        }
      } finally {
        if (mounted) setInitializing(false);
      }
    }

    bootstrap();

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      if (nextSession?.user) {
        setLoadingProfile(true);
        setSession(nextSession);
        try {
          await fetchProfile(nextSession.user);
        } finally {
          if (mounted) setLoadingProfile(false);
        }
      } else {
        setSession(null);
        setProfile(null);
        setProfileError(null);
        setLoadingProfile(false);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    const cleanEmail = email.trim().toLowerCase();
    setLoadingProfile(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) {
      setLoadingProfile(false);
      return { error: error.message };
    }
    try {
      if (data.user) {
        await fetchProfile(data.user);
      }
      setSession(data.session);
    } finally {
      setLoadingProfile(false);
    }
    return { error: null };
  };

  const signUp = async (email: string, password: string): Promise<AuthResult> => {
    const cleanEmail = email.trim().toLowerCase();
    setLoadingProfile(true);
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
    });
    if (error) {
      setLoadingProfile(false);
      return { error: error.message };
    }
    if (data.session && data.user) {
      try {
        await fetchProfile(data.user);
        setSession(data.session);
      } finally {
        setLoadingProfile(false);
      }
      return { error: null, needsEmailConfirmation: false };
    }
    setLoadingProfile(false);
    return { error: null, needsEmailConfirmation: true };
  };

  const refreshProfile = async () => {
    if (!session?.user) return;
    setRefreshingProfile(true);
    try {
      await fetchProfile(session.user);
    } finally {
      setRefreshingProfile(false);
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setProfileError(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        initializing,
        loadingProfile,
        refreshingProfile,
        profileError,
        signIn,
        signUp,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

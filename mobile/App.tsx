import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { PlayerProvider } from './src/context/PlayerContext';
import { MiniPlayer } from './src/components/MiniPlayer';
import { BottomNav, TabRoute } from './src/components/BottomNav';
import { Toast } from './src/components/Toast';
import { HomeScreen } from './src/screens/HomeScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { YourLibraryScreen } from './src/screens/YourLibraryScreen';
import { ArtistDetailsScreen } from './src/screens/ArtistDetailsScreen';
import { NowPlayingScreen } from './src/screens/NowPlayingScreen';
import { QueueScreen } from './src/screens/QueueScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { WaitingApprovalScreen } from './src/screens/WaitingApprovalScreen';
import { AdminApprovalScreen } from './src/screens/AdminApprovalScreen';
import { colors, spacing, typography } from './src/theme/tokens';

type OverlayRoute =
  | { type: 'none' }
  | { type: 'ArtistDetails'; artistId: string }
  | { type: 'NowPlaying' }
  | { type: 'Queue' };

function AuthenticatedMusicApp() {
  const [activeTab, setActiveTab] = useState<TabRoute>('Home');
  const [overlayStack, setOverlayStack] = useState<OverlayRoute[]>([]);

  const currentOverlay: OverlayRoute =
    overlayStack.length > 0 ? overlayStack[overlayStack.length - 1] : { type: 'none' };

  const pushOverlay = useCallback((next: OverlayRoute) => {
    setOverlayStack((stack) => [...stack, next]);
  }, []);

  const popOverlay = useCallback(() => {
    setOverlayStack((stack) => (stack.length > 0 ? stack.slice(0, -1) : stack));
  }, []);

  const openArtist = useCallback(
    (artistId: string) => {
      pushOverlay({ type: 'ArtistDetails', artistId });
    },
    [pushOverlay]
  );

  const openNowPlaying = useCallback(() => {
    pushOverlay({ type: 'NowPlaying' });
  }, [pushOverlay]);

  const openQueue = useCallback(() => {
    pushOverlay({ type: 'Queue' });
  }, [pushOverlay]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (overlayStack.length > 0) {
        popOverlay();
        return true;
      }
      if (activeTab !== 'Home') {
        setActiveTab('Home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeTab, overlayStack.length, popOverlay]);

  const renderMainScreen = () => {
    if (currentOverlay.type === 'ArtistDetails') {
      return (
        <ArtistDetailsScreen
          artistId={currentOverlay.artistId}
          onBack={popOverlay}
          onOpenNowPlaying={openNowPlaying}
        />
      );
    }

    switch (activeTab) {
      case 'Home':
        return (
          <HomeScreen
            onOpenNowPlaying={openNowPlaying}
            onOpenLibrary={() => {
              setOverlayStack([]);
              setActiveTab('YourLibrary');
            }}
            onOpenSearch={() => {
              setOverlayStack([]);
              setActiveTab('Search');
            }}
            onOpenArtist={openArtist}
          />
        );
      case 'Search':
        return (
          <SearchScreen
            onOpenNowPlaying={openNowPlaying}
            onOpenArtist={openArtist}
            onOpenLibrary={() => {
              setOverlayStack([]);
              setActiveTab('YourLibrary');
            }}
          />
        );
      case 'YourLibrary':
        return (
          <YourLibraryScreen
            onOpenSearch={() => {
              setOverlayStack([]);
              setActiveTab('Search');
            }}
            onOpenNowPlaying={openNowPlaying}
            onOpenArtist={openArtist}
          />
        );
    }
  };

  if (currentOverlay.type === 'NowPlaying') {
    return (
      <>
        <NowPlayingScreen
          onClose={popOverlay}
          onOpenQueue={openQueue}
          onOpenArtist={openArtist}
        />
        <Toast bottomOffset={32} />
      </>
    );
  }

  if (currentOverlay.type === 'Queue') {
    return (
      <>
        <QueueScreen onBack={popOverlay} />
        <Toast bottomOffset={32} />
      </>
    );
  }

  return (
    <View style={styles.mainWrap}>
      {renderMainScreen()}
      <Toast bottomOffset={146} />
      <View style={styles.bottomDock}>
        <MiniPlayer onOpenNowPlaying={openNowPlaying} />
        <BottomNav
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setOverlayStack([]);
            setActiveTab(tab);
          }}
        />
      </View>
    </View>
  );
}

function RootRouter() {
  const { session, profile, initializing, loadingProfile } = useAuth();
  const [authScreen, setAuthScreen] = useState<'login' | 'register'>('login');

  const awaitingProfileForSession =
    Boolean(session) && loadingProfile && profile?.id !== session?.user?.id;

  if (initializing || awaitingProfileForSession) {
    return (
      <View style={styles.splashWrap}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.splashText}>Loading Music Vault...</Text>
      </View>
    );
  }

  if (!session) {
    return authScreen === 'login' ? (
      <LoginScreen onGoToRegister={() => setAuthScreen('register')} />
    ) : (
      <RegisterScreen onGoToLogin={() => setAuthScreen('login')} />
    );
  }

  if (profile?.status === 'approved' && profile?.is_admin) {
    return (
      <View style={styles.mainWrap}>
        <AdminApprovalScreen />
        <Toast bottomOffset={32} />
      </View>
    );
  }

  if (!profile || profile.status === 'pending' || profile.status === 'rejected') {
    return <WaitingApprovalScreen />;
  }

  return <AuthenticatedMusicApp />;
}

export default function App() {
  return (
    <AuthProvider>
      <PlayerProvider>
        <View style={styles.safeArea}>
          <StatusBar style="light" />
          <RootRouter />
        </View>
      </PlayerProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 24 : 0,
  },
  mainWrap: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  bottomDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  splashWrap: {
    flex: 1,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.gutterMd,
  },
  splashText: {
    ...typography.labelLg,
    color: colors.onSurfaceVariant,
  },
});

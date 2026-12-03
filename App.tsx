import { StatusBar } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '@/state/AuthProvider';
import { PreferencesProvider, usePreferences } from '@/state/PreferencesProvider';
import { WorkspacesProvider } from '@/state/WorkspacesProvider';
import { AppLockProvider } from '@/state/AppLockProvider';
import { AiSettingsProvider } from '@/state/AiSettingsProvider';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';
import {
  BottomSheetModalProvider,
  ConfirmProvider,
  SheetRegistryProvider,
  ToastProvider,
} from '@/components';
import { SheetsProvider } from '@/features/shell/SheetsContext';
import { LockOverlay } from '@/features/lock/LockScreen';
import { RootNavigator } from '@/navigation/RootNavigator';
import { SyncMonitor } from '@/features/shell/SyncMonitor';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <PreferencesProvider>
            <ThemedApp />
          </PreferencesProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function ThemedApp() {
  const { theme } = usePreferences();
  return (
    <ThemeProvider preference={theme}>
      <AppShell />
    </ThemeProvider>
  );
}

function AppShell() {
  const theme = useTheme();
  return (
    <>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
      <BottomSheetModalProvider>
        <SheetRegistryProvider>
          <AiSettingsProvider>
            <WorkspacesProvider>
              <AppLockProvider>
                <SheetsProvider>
                  <ToastProvider>
                    <ConfirmProvider>
                      <RootNavigator />
                      <SyncMonitor />
                      <LockOverlay />
                    </ConfirmProvider>
                  </ToastProvider>
                </SheetsProvider>
              </AppLockProvider>
            </WorkspacesProvider>
          </AiSettingsProvider>
        </SheetRegistryProvider>
      </BottomSheetModalProvider>
    </>
  );
}

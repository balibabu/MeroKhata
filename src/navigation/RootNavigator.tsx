import { useMemo } from 'react';
import { View } from 'react-native';
import {
  DarkTheme as NavigationDarkTheme,
  DefaultTheme as NavigationDefaultTheme,
  NavigationContainer,
  ThemeProvider as NavigationThemeProvider,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Logo, Spinner } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { useAuth } from '@/state/AuthProvider';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { AskScreen } from '@/features/ask/AskScreen';
import { AppTabs } from '@/features/shell/AppTabs';
import { navigationRef } from './refs';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { status } = useAuth();
  const theme = useTheme();

  const navigationTheme = useMemo(() => {
    const base = theme.isDark ? NavigationDarkTheme : NavigationDefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.colors.accent,
        background: theme.colors.bg,
        card: theme.colors.card,
        text: theme.colors.ink,
        border: theme.colors.line,
      },
    };
  }, [theme]);

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <NavigationContainer ref={navigationRef} theme={navigationTheme}>
        <Stack.Navigator
          screenOptions={{ headerShown: false, animation: 'fade' }}
        >
          {status === 'signedIn' ? (
            <>
              <Stack.Screen name="Main" component={AppTabs} />
              <Stack.Screen
                name="Ask"
                component={AskScreen}
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
            </>
          ) : status === 'signedOut' ? (
            <Stack.Screen name="Auth" component={AuthScreen} />
          ) : (
            <Stack.Screen name="Splash" component={SplashScreen} />
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </NavigationThemeProvider>
  );
}

function SplashScreen() {
  const theme = useTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.colors.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Logo />
      <Spinner />
    </View>
  );
}

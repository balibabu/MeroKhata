import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export function goToDashboard(): void {
  if (navigationRef.isReady()) {
    navigationRef.navigate('Main', { screen: 'Dashboard' });
  }
}

export function goToTab(screen: 'Dashboard' | 'Entries' | 'Workspace' | 'Settings'): void {
  if (navigationRef.isReady()) {
    navigationRef.navigate('Main', { screen });
  }
}

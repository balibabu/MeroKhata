import { useSyncExternalStore } from 'react';
import { useNetInfo } from '@react-native-community/netinfo';
import { pendingWrites, subscribePendingWrites } from '@/services/firestore/writes';

export type Connectivity = 'online' | 'offline' | 'unknown';
export type SyncMode = 'offline' | 'syncing' | 'settled';

export function usePendingWrites(): number {
  return useSyncExternalStore(subscribePendingWrites, pendingWrites);
}

export function useConnectivity(): Connectivity {
  const { isConnected, isInternetReachable } = useNetInfo();
  if (isConnected === false || isInternetReachable === false) {
    return 'offline';
  }
  return isConnected === true ? 'online' : 'unknown';
}

export function useSyncStatus(): { connectivity: Connectivity; pending: number; mode: SyncMode } {
  const connectivity = useConnectivity();
  const pending = usePendingWrites();
  const mode: SyncMode = connectivity === 'offline' ? 'offline' : pending > 0 ? 'syncing' : 'settled';
  return { connectivity, pending, mode };
}

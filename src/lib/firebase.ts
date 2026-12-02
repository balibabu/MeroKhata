import { getAuth } from '@react-native-firebase/auth';
import {
  enablePersistentCacheIndexAutoCreation,
  getFirestore,
  getPersistentCacheIndexManager,
} from '@react-native-firebase/firestore';

let offlineIndexesConfigured = false;

export function auth(): ReturnType<typeof getAuth> {
  return getAuth();
}

export function db(): ReturnType<typeof getFirestore> {
  const firestore = getFirestore();
  if (!offlineIndexesConfigured) {
    offlineIndexesConfigured = true;
    const indexManager = getPersistentCacheIndexManager(firestore);
    if (indexManager) {
      enablePersistentCacheIndexAutoCreation(indexManager).catch(error => {
        console.warn(`[firestore] offline index auto-creation unavailable: ${String(error)}`);
      });
    }
  }
  return firestore;
}

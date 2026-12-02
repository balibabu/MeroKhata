import { useEffect } from 'react';
import { waitForPendingWrites } from '@react-native-firebase/firestore';
import { useToast } from '@/components';
import { db } from '@/lib/firebase';
import {
  formatWriteFailure,
  subscribeWriteFailures,
  trackRestoredWrites,
} from '@/services/firestore/writes';
import { useAuth } from '@/state/AuthProvider';

let restoredOnce = false;

export function SyncMonitor() {
  const { user } = useAuth();
  const toast = useToast();

  useEffect(
    () => subscribeWriteFailures(failure => toast.show(formatWriteFailure(failure))),
    [toast],
  );

  useEffect(() => {
    if (!user || restoredOnce) {
      return;
    }
    restoredOnce = true;
    trackRestoredWrites(waitForPendingWrites(db()));
  }, [user]);

  return null;
}

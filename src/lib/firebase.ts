import { getAuth } from '@react-native-firebase/auth';
import { getFirestore } from '@react-native-firebase/firestore';

export function auth(): ReturnType<typeof getAuth> {
  return getAuth();
}

export function db(): ReturnType<typeof getFirestore> {
  return getFirestore();
}

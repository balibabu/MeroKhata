import type { ThemePreference } from '../theme/theme';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  theme: ThemePreference;
  lastWorkspaceId: string | null;
  createdAt: Date;
}

export type UserProfileInput = Pick<UserProfile, 'displayName' | 'email'>;

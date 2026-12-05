import type { PeriodKey } from './period';
import type { ThemePreference } from '../theme/theme';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  theme: ThemePreference;
  dashboardPeriod: PeriodKey;
  lastWorkspaceId: string | null;
  createdAt: Date;
}

export type UserProfileInput = Pick<UserProfile, 'displayName' | 'email'>;

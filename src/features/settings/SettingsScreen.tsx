import { Pressable, View } from 'react-native';
import { AppText, Avatar, Button, Card, Screen, useConfirm, useToast } from '@/components';
import { useAuth } from '@/state/AuthProvider';
import { useTheme } from '@/theme/ThemeContext';
import { describeError } from '@/lib/errors';
import { deleteAccount, logout } from '@/services/auth';
import { useSheets } from '@/features/shell/SheetsContext';
import { SyncBanner } from '@/features/shell/SyncBanner';
import { AppLockSection } from './AppLockSection';
import { AppearanceSection } from './AppearanceSection';
import { ChangePasswordSection } from './ChangePasswordSection';
import { AiSection } from './AiSection';

export function SettingsScreen() {
  const { colors } = useTheme();
  const { user, profile } = useAuth();
  const { openEditProfile } = useSheets();
  const toast = useToast();
  const dialogs = useConfirm();
  const name = profile?.displayName || user?.displayName || '';

  const signOut = async () => {
    try {
      await logout();
      toast.show('Logged out');
    } catch (error) {
      toast.show(describeError(error));
    }
  };

  const removeAccount = async () => {
    const password = await dialogs.promptSecret({
      title: 'Delete your account?',
      message:
        'Your profile and every workspace you own will be permanently deleted. Enter your password to confirm.',
      confirmLabel: 'Delete account',
      danger: true,
    });
    if (!password) {
      return;
    }
    try {
      await deleteAccount(password);
      toast.show('Account deleted');
    } catch (error) {
      toast.show(describeError(error));
    }
  };

  return (
    <Screen>
      <SyncBanner style={{ marginBottom: 12 }} />
      <AppText variant="h2">Settings</AppText>

      <Card
        onPress={openEditProfile}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 }}
      >
        <Avatar name={name} email={user?.email ?? ''} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {name || 'Your name'}
          </AppText>
          <AppText variant="label" color="muted" numberOfLines={1}>
            {user?.email ?? ''}
          </AppText>
        </View>
        <AppText variant="label" color="accent">
          Edit
        </AppText>
      </Card>

      <Card style={{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 4 }}>
        <ChangePasswordSection />
        <View style={{ height: 1, backgroundColor: colors.line }} />
        <AppLockSection />
      </Card>

      <Card style={{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 4 }}>
        <AiSection />
      </Card>

      <Card style={{ marginTop: 12 }}>
        <AppearanceSection />
      </Card>

      <Button
        label="Log out"
        variant="danger"
        icon="logout"
        onPress={signOut}
        style={{ marginTop: 20 }}
      />

      <Pressable
        accessibilityRole="button"
        onPress={removeAccount}
        style={({ pressed }) => ({
          marginTop: 16,
          alignItems: 'center',
          paddingVertical: 10,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <AppText variant="label" color="muted">
          Delete account
        </AppText>
      </Pressable>
    </Screen>
  );
}

import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { AppText, Avatar, Icon } from '@/components';
import { useAuth } from '@/state/AuthProvider';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import type { MainTabParamList } from '@/navigation/types';

export function DashboardHeader() {
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const { active } = useWorkspaces();
  const { user, profile } = useAuth();
  const name = profile?.displayName || user?.displayName || user?.email || '';

  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Switch workspace"
        onPress={() => navigation.navigate('Workspace')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
      >
        <AppText variant="title" numberOfLines={1} style={{ maxWidth: 240 }}>
          {active?.emoji ? `${active.emoji} ` : ''}
          {active?.name ?? 'MeroKhata'}
        </AppText>
        <Icon name="chevronDown" size={20} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open settings"
        onPress={() => navigation.navigate('Settings')}
      >
        <Avatar name={name} email={user?.email ?? ''} />
      </Pressable>
    </View>
  );
}

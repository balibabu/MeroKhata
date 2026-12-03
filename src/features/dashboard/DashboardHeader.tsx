import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppText, Avatar, Icon, IconButton } from '@/components';
import { useAuth } from '@/state/AuthProvider';
import { useAiSettings } from '@/state/AiSettingsProvider';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import type { MainTabParamList, RootStackParamList } from '@/navigation/types';

export function DashboardHeader() {
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { active } = useWorkspaces();
  const { user, profile } = useAuth();
  const { enabled: aiEnabled } = useAiSettings();
  const name = profile?.displayName || user?.displayName || user?.email || '';

  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Switch workspace"
        onPress={() => navigation.navigate('Workspace')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
      >
        <AppText variant="title" numberOfLines={1} style={{ maxWidth: 200 }}>
          {active?.emoji ? `${active.emoji} ` : ''}
          {active?.name ?? 'MeroKhata'}
        </AppText>
        <Icon name="chevronDown" size={20} />
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {aiEnabled ? (
          <IconButton
            icon="sparkle"
            label="Ask AI"
            onPress={() => rootNavigation.navigate('Ask')}
            style={{ backgroundColor: 'accentSoft', borderColor: 'accentSoft' }}
          />
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open settings"
          onPress={() => navigation.navigate('Settings')}
        >
          <Avatar name={name} email={user?.email ?? ''} />
        </Pressable>
      </View>
    </View>
  );
}

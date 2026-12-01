import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View } from 'react-native';
import { Logo, Spinner } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import type { MainTabParamList } from '@/navigation/types';
import { DashboardScreen } from '@/features/dashboard/DashboardScreen';
import { EntriesScreen } from '@/features/entries/EntriesScreen';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import { WorkspaceScreen } from '@/features/workspace/WorkspaceScreen';
import { AppSheets } from './AppSheets';
import { TabBar } from './TabBar';

const Tab = createBottomTabNavigator<MainTabParamList>();

export function AppTabs() {
  const { status, workspaces } = useWorkspaces();
  const theme = useTheme();

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Logo />
        <Spinner />
      </View>
    );
  }

  return (
    <>
      <Tab.Navigator
        tabBar={props => <TabBar {...props} />}
        screenOptions={{ headerShown: false }}
        initialRouteName={workspaces.length === 0 ? 'Workspace' : 'Dashboard'}
      >
        <Tab.Screen name="Dashboard" component={DashboardScreen} />
        <Tab.Screen name="Entries" component={EntriesScreen} />
        <Tab.Screen name="Workspace" component={WorkspaceScreen} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>
      <AppSheets />
    </>
  );
}

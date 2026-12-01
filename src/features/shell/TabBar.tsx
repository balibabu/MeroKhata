import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { AppText, Icon } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { useSheets } from '@/features/shell/SheetsContext';
import type { MainTabParamList } from '@/navigation/types';
import type { IconName } from '@/icons/paths';

interface TabDef {
  name: keyof MainTabParamList;
  label: string;
  icon: IconName;
}

const leftTabs: TabDef[] = [
  { name: 'Dashboard', label: 'Dashboard', icon: 'dashboard' },
  { name: 'Entries', label: 'Entries', icon: 'entries' },
];

const rightTabs: TabDef[] = [
  { name: 'Workspace', label: 'Workspace', icon: 'workspace' },
  { name: 'Settings', label: 'Settings', icon: 'settings' },
];

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, radius, space } = useTheme();
  const { openCreateEntry } = useSheets();
  const activeName = state.routeNames[state.index];

  const renderTab = (tab: TabDef) => {
    const route = state.routes.find(item => item.name === tab.name);
    if (!route) {
      return null;
    }
    const focused = activeName === tab.name;
    const color = focused ? colors.accent : colors.muted;
    return (
      <Pressable
        key={tab.name}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        onPress={() => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(tab.name);
          }
        }}
        style={{ width: 68, alignItems: 'center', gap: 2 }}
      >
        <Icon name={tab.icon} color={color} />
        <AppText variant="tab" color={color} numberOfLines={1}>
          {tab.label}
        </AppText>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        position: 'absolute',
        left: 14,
        right: 14,
        bottom: insets.bottom + space.tabBarOffset,
        height: space.tabBarHeight,
        borderRadius: radius.tabBar,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.line,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingHorizontal: 6,
        boxShadow: `0 12px 30px ${colors.shadow}`,
      }}
    >
      {leftTabs.map(renderTab)}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New entry"
        onPress={openCreateEntry}
        style={({ pressed }) => ({
          width: 54,
          height: 54,
          borderRadius: radius.fab,
          backgroundColor: colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: -22,
          opacity: pressed ? 0.85 : 1,
          boxShadow: `0 10px 22px ${colors.accent}`,
        })}
      >
        <Icon name="plus" color={colors.accentOn} />
      </Pressable>
      {rightTabs.map(renderTab)}
    </View>
  );
}

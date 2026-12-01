import { Pressable, View } from 'react-native';
import type { Workspace } from '@/models/workspace';
import { useTheme } from '@/theme/ThemeContext';
import { formatMoney } from '@/lib/money';
import { describeMembers } from '@/utils/members';
import { useSheets } from '@/features/shell/SheetsContext';
import { AppText, Card, EmojiBadge, Icon } from '@/components';

interface WorkspaceCardProps {
  workspace: Workspace;
  active: boolean;
  onOpen: (workspace: Workspace) => void;
}

export function WorkspaceCard({ workspace, active, onOpen }: WorkspaceCardProps) {
  const theme = useTheme();
  const { openWorkspaceMenu } = useSheets();

  return (
    <Card
      onPress={() => onOpen(workspace)}
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: 12 },
        active && {
          borderColor: theme.colors.accent,
          boxShadow: `0 0 0 1px ${theme.colors.accent}`,
        },
      ]}
    >
      <EmojiBadge emoji={workspace.emoji} color={theme.colors.accent} size={34} radius={12} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {workspace.name}
        </AppText>
        <AppText variant="label" color="muted" numberOfLines={1}>
          {describeMembers(workspace)}
        </AppText>
      </View>
      <AppText variant="bodyStrong" numberOfLines={1}>
        {formatMoney(workspace.stats.balance, workspace.currency)}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Options for ${workspace.name}`}
        hitSlop={10}
        onPress={() => openWorkspaceMenu(workspace)}
      >
        <Icon name={active ? 'check' : 'more'} size={20} color={theme.colors.accent} />
      </Pressable>
    </Card>
  );
}

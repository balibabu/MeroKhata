import { Pressable, View } from 'react-native';
import type { Workspace } from '@/models/workspace';
import { useTheme } from '@/theme/ThemeContext';
import { formatMoney } from '@/lib/money';
import { describeMembers, isOwner } from '@/utils/members';
import { useAuth } from '@/state/AuthProvider';
import { useSheets } from '@/features/shell/SheetsContext';
import { AppText, Card, EmojiBadge, Icon } from '@/components';

interface WorkspaceCardProps {
  workspace: Workspace;
  active: boolean;
  onOpen: (workspace: Workspace) => void;
}

export function WorkspaceCard({ workspace, active, onOpen }: WorkspaceCardProps) {
  const theme = useTheme();
  const { user } = useAuth();
  const { openWorkspaceMenu } = useSheets();
  const owned = user ? isOwner(workspace, user.uid) : false;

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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <AppText variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {workspace.name}
          </AppText>
          {owned ? (
            <View accessible accessibilityLabel="You own this workspace">
              <Icon name="crown" size={14} color="accent" />
            </View>
          ) : null}
          {active ? <Icon name="check" size={16} color="accent" /> : null}
        </View>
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
        accessibilityHint="Rename, members, delete or leave"
        hitSlop={8}
        onPress={() => openWorkspaceMenu(workspace)}
        style={({ pressed }) => ({
          width: 36,
          height: 36,
          borderRadius: 18,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.accentSoft,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Icon name="more" size={20} color="accent" />
      </Pressable>
    </Card>
  );
}

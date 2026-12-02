import { useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { AppText, Button, EmptyState, Screen, Spinner, useToast } from '@/components';
import { useAuth } from '@/state/AuthProvider';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import { describeError } from '@/lib/errors';
import { acceptInvite, removeInvite } from '@/services/firestore/workspaces';
import type { MainTabParamList } from '@/navigation/types';
import { useSheets } from '@/features/shell/SheetsContext';
import { SyncBanner } from '@/features/shell/SyncBanner';
import { WorkspaceCard } from './WorkspaceCard';

export function WorkspaceScreen() {
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const { workspaces, invites, status, error, active, selectWorkspace, retryWorkspaces } = useWorkspaces();
  const { user } = useAuth();
  const { openCreateWorkspace } = useSheets();
  const toast = useToast();
  const [busyInvite, setBusyInvite] = useState<string | null>(null);

  const open = (workspaceId: string) => {
    selectWorkspace(workspaceId);
    navigation.navigate('Dashboard');
  };

  const accept = async (workspaceId: string) => {
    if (!user) {
      return;
    }
    setBusyInvite(workspaceId);
    try {
      await acceptInvite(workspaceId, {
        uid: user.uid,
        displayName: user.displayName ?? user.email ?? 'Member',
        email: user.email ?? '',
      });
      toast.show('You joined the workspace');
    } catch (err) {
      toast.show(describeError(err));
    } finally {
      setBusyInvite(null);
    }
  };

  const decline = async (workspaceId: string, email: string) => {
    try {
      await removeInvite(workspaceId, email);
      toast.show('Invitation declined');
    } catch (err) {
      toast.show(describeError(err));
    }
  };

  return (
    <Screen>
      <SyncBanner style={{ marginBottom: 12 }} />
      <AppText variant="h2">Pick a workspace</AppText>
      <AppText variant="body" color="muted" style={{ marginTop: 6 }}>
        Tap a workspace to open it. Use its menu to rename it, manage members or delete it.
      </AppText>

      <View style={{ marginTop: 16, gap: 12 }}>
        {status === 'loading' ? (
          <Spinner label="Loading workspaces" />
        ) : status === 'error' ? (
          <EmptyState
            icon="alert"
            title="Could not load workspaces"
            hint={error ?? undefined}
            action={{ label: 'Try again', onPress: retryWorkspaces }}
          />
        ) : workspaces.length === 0 ? (
          <EmptyState
            emoji="🏡"
            title="No workspaces yet"
            hint="Create one to start tracking your money."
            action={{ label: 'Create workspace', onPress: openCreateWorkspace }}
          />
        ) : (
          workspaces.map(workspace => (
            <WorkspaceCard
              key={workspace.id}
              workspace={workspace}
              active={active?.id === workspace.id}
              onOpen={ws => open(ws.id)}
            />
          ))
        )}
      </View>

      {workspaces.length > 0 ? (
        <Button
          label="Create workspace"
          variant="ghost"
          onPress={openCreateWorkspace}
          style={{ marginTop: 14 }}
        />
      ) : null}

      {invites.length > 0 ? (
        <View style={{ marginTop: 28, gap: 12 }}>
          <AppText variant="bodyStrong">Invitations</AppText>
          {invites.map(workspace => (
            <View key={workspace.id} style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {workspace.name}
                  </AppText>
                  <AppText variant="label" color="muted" numberOfLines={1}>
                    Invited by{' '}
                    {workspace.members.find(member => member.uid === workspace.ownerId)?.displayName ??
                      'the owner'}
                  </AppText>
                </View>
                <Button
                  label="Decline"
                  variant="text"
                  size="small"
                  onPress={() => decline(workspace.id, user?.email ?? '')}
                />
              </View>
              <Button
                label="Join workspace"
                loading={busyInvite === workspace.id}
                onPress={() => accept(workspace.id)}
              />
            </View>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

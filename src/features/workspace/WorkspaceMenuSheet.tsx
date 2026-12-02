import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import { AppText, Button, Icon, Input, Sheet, useConfirm, useToast } from '@/components';
import { useAuth } from '@/state/AuthProvider';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import { deleteWorkspace, removeMember, renameWorkspace } from '@/services/firestore/workspaces';
import { reauthenticate } from '@/services/auth';
import { isOwner } from '@/utils/members';
import { describeError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeContext';
import type { IconName } from '@/icons/paths';
import { SHEET_NAMES, useSheets } from '@/features/shell/SheetsContext';
import { describeWorkspaceDeletion } from './workspaceMessages';

export function WorkspaceMenuSheet() {
  const { state, openMembers } = useSheets();
  const { dismiss } = useBottomSheetModal();
  const dialogs = useConfirm();
  const toast = useToast();
  const { user } = useAuth();
  const { workspaces } = useWorkspaces();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const requested = state.kind === 'workspaceMenu' ? state.workspace : null;
  const workspace = workspaces.find(item => item.id === requested?.id) ?? requested;
  const owner = workspace && user ? isOwner(workspace, user.uid) : false;

  const startRename = () => {
    if (!workspace) {
      return;
    }
    setName(workspace.name);
    setRenaming(true);
  };

  const saveRename = async () => {
    if (!workspace || !name.trim()) {
      return;
    }
    setBusy(true);
    try {
      await renameWorkspace(workspace.id, name);
      setRenaming(false);
      toast.show('Workspace renamed');
    } catch (err) {
      toast.show(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    if (!workspace || !user) {
      return;
    }
    const ok = await dialogs.confirm({
      title: 'Leave workspace?',
      message: `You will no longer see ${workspace.name} or its entries.`,
      confirmLabel: 'Leave',
      danger: true,
    });
    if (!ok) {
      return;
    }
    setBusy(true);
    try {
      await removeMember(workspace.id, user.uid);
      dismiss(SHEET_NAMES.workspaceMenu);
      toast.show('You left the workspace');
    } catch (err) {
      toast.show(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!workspace) {
      return;
    }
    const password = await dialogs.promptSecret({
      title: 'Delete workspace?',
      message: describeWorkspaceDeletion(workspace),
      confirmLabel: 'Delete',
      danger: true,
      validate: async candidate => {
        try {
          await reauthenticate(candidate);
          return null;
        } catch (err) {
          return describeError(err);
        }
      },
    });
    if (!password) {
      return;
    }
    setBusy(true);
    try {
      await deleteWorkspace(workspace.id);
      dismiss(SHEET_NAMES.workspaceMenu);
      toast.show('Workspace deleted');
    } catch (err) {
      toast.show(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  const openMembersSheet = () => {
    if (!workspace) {
      return;
    }
    dismiss(SHEET_NAMES.workspaceMenu);
    openMembers(workspace);
  };

  return (
    <Sheet
      name={SHEET_NAMES.workspaceMenu}
      title={renaming ? 'Rename workspace' : workspace?.name}
      scroll={false}
      onDismiss={() => setRenaming(false)}
    >
      {workspace ? (
        renaming ? (
          <>
            <Input
              label="Workspace name"
              value={name}
              onChangeText={setName}
              autoFocus
              selectTextOnFocus
              returnKeyType="done"
              onSubmitEditing={saveRename}
              maxLength={40}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label="Cancel" variant="ghost" onPress={() => setRenaming(false)} style={{ flex: 1 }} />
              <Button
                label="Save"
                onPress={saveRename}
                loading={busy}
                disabled={!name.trim() || name.trim() === workspace.name}
                style={{ flex: 1 }}
              />
            </View>
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <AppText style={{ fontSize: 30, lineHeight: 36 }}>{workspace.emoji}</AppText>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong" numberOfLines={1}>
                  {workspace.members.length === 1 ? 'Only you' : `${workspace.members.length} members`}
                </AppText>
                <AppText variant="label" color="muted">
                  {owner ? 'You own this workspace' : 'Shared with you'}
                </AppText>
              </View>
            </View>
            <MenuRow icon="edit" label="Rename" onPress={startRename} />
            <MenuRow icon="users" label="Members" onPress={openMembersSheet} />
            {owner ? (
              <MenuRow icon="trash" label="Delete workspace" danger onPress={remove} disabled={busy} />
            ) : (
              <MenuRow icon="logout" label="Leave workspace" danger onPress={leave} disabled={busy} />
            )}
          </>
        )
      ) : null}
    </Sheet>
  );
}

function MenuRow({
  icon,
  label,
  onPress,
  danger,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const color = danger ? theme.colors.expense : theme.colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 14,
        paddingHorizontal: 4,
        opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={20} color={color} />
      <AppText variant="bodyStrong" color={color} style={{ flex: 1 }}>
        {label}
      </AppText>
    </Pressable>
  );
}

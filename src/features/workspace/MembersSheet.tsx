import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import { AppText, Avatar, Button, Input, Sheet, useConfirm, useToast } from '@/components';
import { Icon } from '@/components/ui/Icon';
import { useAuth } from '@/state/AuthProvider';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import { useTheme } from '@/theme/ThemeContext';
import { describeError, isValidEmail } from '@/lib/errors';
import { inviteMember, removeInvite, removeMember } from '@/services/firestore/workspaces';
import { isOwner } from '@/utils/members';
import type { Workspace } from '@/models/workspace';
import { SHEET_NAMES, useSheets } from '@/features/shell/SheetsContext';

export function MembersSheet() {
  const { state } = useSheets();
  const { dismiss } = useBottomSheetModal();
  const toast = useToast();
  const dialogs = useConfirm();
  const { user } = useAuth();
  const { workspaces } = useWorkspaces();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const requested = state.kind === 'members' ? state.workspace : null;
  const workspace = workspaces.find(item => item.id === requested?.id) ?? requested;
  const owner = workspace && user ? isOwner(workspace, user.uid) : false;

  const invite = async () => {
    if (!workspace || !user) {
      return;
    }
    const trimmed = email.trim().toLowerCase();
    if (!isValidEmail(trimmed)) {
      toast.show('Enter a valid email address');
      return;
    }
    if (trimmed === user.email?.toLowerCase()) {
      toast.show('That is your own email');
      return;
    }
    setBusy(true);
    try {
      await inviteMember(workspace.id, trimmed);
      setEmail('');
      toast.show('Invitation sent');
    } catch (err) {
      toast.show(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (target: string) => {
    if (!workspace) {
      return;
    }
    try {
      await removeInvite(workspace.id, target);
      toast.show('Invitation removed');
    } catch (err) {
      toast.show(describeError(err));
    }
  };

  const remove = async (memberUid: string, name: string) => {
    if (!workspace) {
      return;
    }
    const ok = await dialogs.confirm({
      title: `Remove ${name}?`,
      message: 'They will lose access to this workspace and its entries.',
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await removeMember(workspace.id, memberUid);
      toast.show('Member removed');
    } catch (err) {
      toast.show(describeError(err));
    }
  };

  return (
    <Sheet name={SHEET_NAMES.members} title="Members">
      {workspace && user ? (
        <MembersBody
          workspace={workspace}
          currentUserUid={user.uid}
          owner={owner}
          email={email}
          setEmail={setEmail}
          busy={busy}
          invite={invite}
          revoke={revoke}
          remove={remove}
          dismiss={() => dismiss(SHEET_NAMES.members)}
        />
      ) : null}
    </Sheet>
  );
}

function MembersBody({
  workspace,
  currentUserUid,
  owner,
  email,
  setEmail,
  busy,
  invite,
  revoke,
  remove,
  dismiss,
}: {
  workspace: Workspace;
  currentUserUid: string;
  owner: boolean;
  email: string;
  setEmail: (value: string) => void;
  busy: boolean;
  invite: () => void;
  revoke: (target: string) => void;
  remove: (memberUid: string, name: string) => void;
  dismiss: () => void;
}) {
  const theme = useTheme();
  return (
    <>
      <View style={{ gap: 4 }}>
        {workspace.members.map(member => (
          <View key={member.uid} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
            <Avatar name={member.displayName} size={38} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText variant="bodyStrong" numberOfLines={1}>
                {member.displayName}
                {member.uid === currentUserUid ? ' (you)' : ''}
              </AppText>
              <AppText variant="label" color="muted">
                {member.role === 'owner' ? 'Owner' : 'Member'}
              </AppText>
            </View>
            {owner && member.uid !== currentUserUid ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${member.displayName}`}
                hitSlop={10}
                onPress={() => remove(member.uid, member.displayName)}
              >
                <Icon name="close" size={18} color="expense" />
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>

      {workspace.invitedEmails.length > 0 ? (
        <View style={{ gap: 4 }}>
          <AppText variant="label" color="muted" style={{ marginTop: 8 }}>
            Pending invitations
          </AppText>
          {workspace.invitedEmails.map(invited => (
            <View key={invited} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: theme.colors.accentSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="mail" size={18} color="accent" />
              </View>
              <AppText variant="body" numberOfLines={1} style={{ flex: 1 }}>
                {invited}
              </AppText>
              {owner ? (
                <Button label="Remove" variant="text" size="small" onPress={() => revoke(invited)} />
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      {owner ? (
        <View style={{ gap: 10, marginTop: 8 }}>
          <Input
            placeholder="Invite by email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={invite}
            leftIcon="mail"
          />
          <Button label="Send invitation" onPress={invite} loading={busy} />
        </View>
      ) : null}
      {!owner ? (
        <AppText variant="label" color="muted">
          Only the owner can invite or remove members.
        </AppText>
      ) : null}
      <Button label="Done" variant="ghost" onPress={dismiss} />
    </>
  );
}

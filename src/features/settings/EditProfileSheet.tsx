import { useEffect, useState } from 'react';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import { Button, Input, Sheet, useToast } from '@/components';
import { useAuth } from '@/state/AuthProvider';
import { describeError } from '@/lib/errors';
import { updateDisplayName } from '@/services/auth';
import { updateUserProfile } from '@/services/firestore/users';
import { SHEET_NAMES } from '@/features/shell/SheetsContext';

export function EditProfileSheet() {
  const { user, profile } = useAuth();
  const { dismiss } = useBottomSheetModal();
  const toast = useToast();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(profile?.displayName || user?.displayName || '');
  }, [profile?.displayName, user?.displayName]);

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast.show('Enter your name');
      return;
    }
    if (!user) {
      return;
    }
    setBusy(true);
    try {
      await Promise.all([
        updateDisplayName(trimmed),
        updateUserProfile(user.uid, { displayName: trimmed }),
      ]);
      dismiss(SHEET_NAMES.editProfile);
      toast.show('Profile updated');
    } catch (error) {
      toast.show(describeError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet name={SHEET_NAMES.editProfile} title="Edit profile">
      <Input
        sheet
        label="Full name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        returnKeyType="done"
        onSubmitEditing={save}
        maxLength={60}
      />
      <Input label="Email" value={user?.email ?? ''} editable={false} autoCapitalize="none" />
      <Button label="Save changes" onPress={save} loading={busy} />
    </Sheet>
  );
}

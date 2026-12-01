import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AppText, Button, Icon, Input, useToast } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { describeError, isStrongPassword } from '@/lib/errors';
import { changePassword } from '@/services/auth';

interface FormErrors {
  current?: string | null;
  next?: string | null;
  confirm?: string | null;
}

export function ChangePasswordSection() {
  const { colors } = useTheme();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setCurrent('');
    setNext('');
    setConfirm('');
    setErrors({});
  };

  const toggle = () => {
    if (open) {
      reset();
    }
    setOpen(value => !value);
  };

  const submit = async () => {
    const nextErrors: FormErrors = {};
    if (!current) {
      nextErrors.current = 'Enter your current password.';
    }
    if (!isStrongPassword(next)) {
      nextErrors.next = 'Use at least 8 characters.';
    }
    if (next !== confirm) {
      nextErrors.confirm = 'New passwords do not match.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    setBusy(true);
    try {
      await changePassword(current, next);
      reset();
      setOpen(false);
      toast.show('Password updated');
    } catch (error) {
      toast.show(describeError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 }}
      >
        <Icon name="key" color="accent" />
        <AppText variant="bodyStrong" style={{ flex: 1 }}>
          Change password
        </AppText>
        <Icon name={open ? 'chevronDown' : 'chevronRight'} size={20} color="ink" />
      </Pressable>
      {open ? (
        <View style={{ paddingBottom: 14, gap: 10, backgroundColor: colors.bg }}>
          <Input
            placeholder="Current password"
            value={current}
            onChangeText={setCurrent}
            secureTextEntry
            toggleSecure
            autoComplete="current-password"
            error={errors.current}
          />
          <Input
            placeholder="New password (8+ characters)"
            value={next}
            onChangeText={setNext}
            secureTextEntry
            toggleSecure
            autoComplete="new-password"
            error={errors.next}
          />
          <Input
            placeholder="Confirm new password"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            toggleSecure
            autoComplete="new-password"
            onSubmitEditing={submit}
            returnKeyType="done"
            error={errors.confirm}
          />
          <Button label="Update password" onPress={submit} loading={busy} />
        </View>
      ) : null}
    </View>
  );
}

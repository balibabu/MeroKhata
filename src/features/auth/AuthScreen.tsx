import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, Input, Logo, Screen, Segment, useToast } from '@/components';
import { describeError, isValidEmail, isStrongPassword } from '@/lib/errors';
import { loginWithEmail, registerWithEmail, sendPasswordReset } from '@/services/auth';

type Mode = 'login' | 'register';

interface FormErrors {
  name?: string | null;
  email?: string | null;
  password?: string | null;
  confirm?: string | null;
}

const noErrors: FormErrors = {};

export function AuthScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FormErrors>(noErrors);
  const [busy, setBusy] = useState(false);

  const validate = (): boolean => {
    const next: FormErrors = {};
    if (mode === 'register' && !name.trim()) {
      next.name = 'Enter your name.';
    }
    if (!isValidEmail(email)) {
      next.email = 'Enter a valid email address.';
    }
    if (mode === 'register' && !isStrongPassword(password)) {
      next.password = 'Use at least 8 characters.';
    }
    if (mode === 'register' && password !== confirm) {
      next.confirm = 'Passwords do not match.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (!validate()) {
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail({ displayName: name, email, password });
      }
    } catch (error) {
      toast.show(describeError(error));
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    if (!isValidEmail(email)) {
      setErrors({ email: 'Enter your email to get a reset link.' });
      return;
    }
    try {
      await sendPasswordReset(email);
      toast.show('Reset link sent to your email');
    } catch (error) {
      toast.show(describeError(error));
    }
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setErrors(noErrors);
    setConfirm('');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <Screen contentStyle={{ paddingTop: insets.top + 44 }}>
        <Logo />
        <AppText variant="h1">Know where your money goes.</AppText>
        <AppText variant="body" color="muted" style={{ marginTop: 10, marginBottom: 22 }}>
          Track income and spending on your own or with your household.
        </AppText>
        <Segment<Mode>
          options={[
            { value: 'login', label: 'Log in' },
            { value: 'register', label: 'Register' },
          ]}
          value={mode}
          onChange={switchMode}
        />
        <View style={{ marginTop: 16, gap: 10 }}>
          {mode === 'register' ? (
            <Input
              placeholder="Full name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              returnKeyType="next"
              error={errors.name}
              textContentType="name"
            />
          ) : null}
          <Input
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            returnKeyType="next"
            error={errors.email}
          />
          <Input
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            toggleSecure
            autoComplete="password"
            returnKeyType={mode === 'login' ? 'done' : 'next'}
            onSubmitEditing={mode === 'login' ? submit : undefined}
            error={errors.password}
          />
          {mode === 'register' ? (
            <Input
              placeholder="Confirm password"
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry
              toggleSecure
              autoComplete="password-new"
              returnKeyType="done"
              onSubmitEditing={submit}
              error={errors.confirm}
            />
          ) : (
            <Pressable onPress={resetPassword} hitSlop={8} accessibilityRole="button" style={{ marginTop: 2 }}>
              <AppText variant="label" color="muted">
                Forgot password?
              </AppText>
            </Pressable>
          )}
          <Button
            label={mode === 'login' ? 'Log in' : 'Create account'}
            onPress={submit}
            loading={busy}
            style={{ marginTop: 4 }}
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

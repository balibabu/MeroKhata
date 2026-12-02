import { forwardRef, useState, type ComponentType, type ReactNode, type Ref } from 'react';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import {
  Pressable,
  TextInput,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
  View,
} from 'react-native';
import type { IconName } from '@/icons/paths';
import { fontFamily } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { useInsideSheet } from './SheetInputContext';

export interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string | null;
  leftIcon?: IconName;
  toggleSecure?: boolean;
  sheet?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  trailing?: ReactNode;
}

export const Input = forwardRef<TextInput, InputProps>(function Input(
  {
    label,
    error,
    leftIcon,
    toggleSecure,
    sheet = false,
    containerStyle,
    inputStyle,
    trailing,
    secureTextEntry,
    ...rest
  },
  ref,
) {
  const theme = useTheme();
  const insideSheet = useInsideSheet();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const hidden = secureTextEntry && !revealed;
  const Component = (sheet || insideSheet ? BottomSheetTextInput : TextInput) as ComponentType<
    TextInputProps & { ref?: Ref<unknown> }
  >;
  const borderColor = error
    ? theme.colors.expense
    : focused
      ? theme.colors.accent
      : theme.colors.line;

  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? (
        <AppText variant="label" color={theme.colors.muted}>
          {label}
        </AppText>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          minHeight: 50,
          borderRadius: theme.radius.input,
          borderWidth: 1,
          borderColor,
          backgroundColor: theme.colors.card,
          paddingHorizontal: 16,
          boxShadow: focused ? `0 0 0 3px ${theme.colors.accentSoft}` : undefined,
        }}
      >
        {leftIcon ? <Icon name={leftIcon} color={theme.colors.muted} /> : null}
        <Component
          {...rest}
          ref={ref as Ref<unknown>}
          secureTextEntry={hidden}
          placeholderTextColor={theme.colors.muted}
          onFocus={event => {
            setFocused(true);
            rest.onFocus?.(event);
          }}
          onBlur={event => {
            setFocused(false);
            rest.onBlur?.(event);
          }}
          style={[
            {
              flex: 1,
              minWidth: 0,
              paddingVertical: 14,
              fontFamily,
              fontSize: 15,
              lineHeight: 20,
              color: theme.colors.ink,
            },
            inputStyle,
          ]}
        />
        {toggleSecure ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            onPress={() => setRevealed(value => !value)}
            hitSlop={8}
          >
            <Icon name={revealed ? 'eyeOff' : 'eye'} size={20} color={theme.colors.muted} />
          </Pressable>
        ) : trailing ? (
          trailing
        ) : null}
      </View>
      {error ? (
        <AppText variant="label" color={theme.colors.expense}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
});

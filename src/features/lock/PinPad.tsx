import { Pressable, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { PIN_LENGTH } from './pin';

interface PinPadProps {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  disabled?: boolean;
}

const KEYS: string[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'];

export function PinPad({ onDigit, onBackspace, disabled }: PinPadProps) {
  const theme = useTheme();
  const buttonSize = Math.min(72, 80);

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 14 }}>
      {KEYS.map(key => {
        if (key === '') {
          return <View key="blank" style={{ width: buttonSize, height: buttonSize }} />;
        }
        const isBack = key === 'back';
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={isBack ? 'Delete' : key}
            disabled={disabled}
            onPress={isBack ? onBackspace : () => onDigit(key)}
            style={({ pressed }) => ({
              width: buttonSize,
              height: buttonSize,
              borderRadius: buttonSize / 2,
              backgroundColor: theme.colors.card,
              borderWidth: 1,
              borderColor: theme.colors.line,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
            })}
          >
            {isBack ? (
              <Icon name="backspace" size={24} color="ink" />
            ) : (
              <AppText style={{ fontSize: 24, fontWeight: '600' }}>{key}</AppText>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export function PinDots({ count, error }: { count: number; error?: boolean }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 14, marginVertical: 12 }}>
      {Array.from({ length: PIN_LENGTH }, (_, index) => {
        const filled = index < count;
        return (
          <View
            key={index}
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              borderWidth: 2,
              borderColor: error ? theme.colors.expense : theme.colors.accent,
              backgroundColor: filled ? (error ? theme.colors.expense : theme.colors.accent) : 'transparent',
            }}
          />
        );
      })}
    </View>
  );
}

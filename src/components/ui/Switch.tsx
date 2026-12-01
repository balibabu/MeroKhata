import { useEffect } from 'react';
import { Pressable } from 'react-native';
import Reanimated, { useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeContext';

interface SwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

const KNOB_TRAVEL = 20;

export function Switch({ value, onValueChange, disabled, accessibilityLabel }: SwitchProps) {
  const theme = useTheme();
  const knob = useSharedValue(value ? KNOB_TRAVEL : 0);
  const track = useSharedValue(value ? theme.colors.accent : theme.colors.line);

  useEffect(() => {
    knob.value = withTiming(value ? KNOB_TRAVEL : 0, { duration: 200 });
    track.value = withTiming(value ? theme.colors.accent : theme.colors.line, { duration: 200 });
  }, [value, knob, track, theme.colors.accent, theme.colors.line]);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={{ width: 48, height: 28, opacity: disabled ? 0.5 : 1 }}
    >
      <Reanimated.View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          borderRadius: 999,
          backgroundColor: track,
        }}
      />
      <Reanimated.View
        style={{
          position: 'absolute',
          top: 3,
          left: 3,
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: '#ffffff',
          transform: [{ translateX: knob }],
        }}
      />
    </Pressable>
  );
}

import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { View } from 'react-native';
import { AppText } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamily } from '@/theme/typography';

interface AmountFieldProps {
  symbol: string;
  value: string;
  onChangeText: (value: string) => void;
  autoFocus?: boolean;
}

export function AmountField({ symbol, value, onChangeText, autoFocus }: AmountFieldProps) {
  const theme = useTheme();
  const amountStyle = {
    fontFamily,
    fontSize: 44,
    fontWeight: '800' as const,
    letterSpacing: -1.7,
    lineHeight: 50,
    color: theme.colors.ink,
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: 18 }}>
      <AppText variant="amount" numberOfLines={1}>
        {symbol}
      </AppText>
      <BottomSheetTextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType="decimal-pad"
        placeholder="0"
        placeholderTextColor={theme.colors.muted}
        selectionColor={theme.colors.accent}
        maxLength={14}
        autoFocus={autoFocus}
        accessibilityLabel="Amount"
        returnKeyType="done"
        style={[amountStyle, { flex: 1, minWidth: 0, padding: 0 }]}
      />
    </View>
  );
}

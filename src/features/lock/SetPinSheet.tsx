import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import { AppText, Button, Sheet } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { PIN_LENGTH, PinDots, PinPad } from './PinPad';
import { SHEET_NAMES, useSheets } from '@/features/shell/SheetsContext';

export function SetPinSheet() {
  const { pinSetup } = useSheets();
  const { dismiss } = useBottomSheetModal();
  const { colors } = useTheme();
  const [first, setFirst] = useState('');
  const [pin, setPin] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const confirming = first.length === PIN_LENGTH;

  useEffect(() => {
    setFirst('');
    setPin('');
    setMismatch(false);
  }, [pinSetup]);

  const pushDigit = (digit: string) => {
    if (pin.length >= PIN_LENGTH) {
      return;
    }
    const next = pin + digit;
    setPin(next);
    if (next.length < PIN_LENGTH) {
      return;
    }
    if (!confirming) {
      setFirst(next);
      setPin('');
      return;
    }
    if (next === first) {
      pinSetup?.onComplete(next);
      dismiss(SHEET_NAMES.setPin);
      return;
    }
    setMismatch(true);
    setTimeout(() => {
      setPin('');
      setMismatch(false);
    }, 400);
  };

  return (
    <Sheet name={SHEET_NAMES.setPin} title={confirming ? 'Confirm your PIN' : 'Set a PIN'} scroll={false}>
      <AppText variant="label" color="muted" align="center">
        {confirming
          ? mismatch
            ? 'PINs did not match. Enter it again.'
            : 'Enter the same PIN once more.'
          : 'Choose a 4-digit PIN to protect MeroKhata.'}
      </AppText>
      <View style={{ alignItems: 'center', backgroundColor: colors.bg }}>
        <PinDots count={pin.length} error={mismatch} />
        <PinPad onDigit={pushDigit} onBackspace={() => setPin(current => current.slice(0, -1))} />
      </View>
      <Button label="Cancel" variant="ghost" onPress={() => dismiss(SHEET_NAMES.setPin)} />
    </Sheet>
  );
}

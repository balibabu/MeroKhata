import { useEffect, useState } from 'react';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import { AppText, Button, Input, Sheet } from '@/components';
import { SHEET_NAMES, useSheets } from '@/features/shell/SheetsContext';
import { PIN_LENGTH, isCompletePin, onlyDigits } from './pin';

const MISMATCH_RESET_MS = 400;

export function SetPinSheet() {
  const { pinSetup } = useSheets();
  const { dismiss } = useBottomSheetModal();
  const [first, setFirst] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const confirming = first !== null;

  useEffect(() => {
    setFirst(null);
    setValue('');
    setMismatch(false);
  }, [pinSetup]);

  const handleChange = (text: string) => {
    const digits = onlyDigits(text).slice(0, PIN_LENGTH);
    setValue(digits);
    if (!isCompletePin(digits)) {
      return;
    }
    if (first === null) {
      setFirst(digits);
      setValue('');
      return;
    }
    if (digits === first) {
      pinSetup?.onComplete(digits);
      dismiss(SHEET_NAMES.setPin);
      return;
    }
    setMismatch(true);
    setTimeout(() => {
      setValue('');
      setMismatch(false);
    }, MISMATCH_RESET_MS);
  };

  return (
    <Sheet name={SHEET_NAMES.setPin} title={confirming ? 'Confirm your PIN' : 'Set a PIN'} scroll={false}>
      <AppText variant="label" color="muted" align="center">
        {confirming ? 'Enter the same PIN once more.' : 'Choose a 4-digit PIN to protect MeroKhata.'}
      </AppText>
      <Input
        sheet
        value={value}
        onChangeText={handleChange}
        keyboardType="number-pad"
        maxLength={PIN_LENGTH}
        secureTextEntry
        autoComplete="off"
        importantForAutofill="no"
        autoFocus
        error={mismatch ? 'PINs did not match. Try again.' : null}
        accessibilityLabel="PIN"
        accessibilityHint={confirming ? 'Repeat the 4-digit PIN' : 'Enter a 4-digit PIN'}
        inputStyle={{
          textAlign: 'center',
          fontSize: 28,
          fontWeight: '600',
          letterSpacing: 14,
          height: 56,
          paddingVertical: 0,
        }}
      />
      <Button label="Cancel" variant="ghost" onPress={() => dismiss(SHEET_NAMES.setPin)} />
    </Sheet>
  );
}

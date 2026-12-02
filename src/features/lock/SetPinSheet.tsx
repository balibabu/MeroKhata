import { useEffect, useState } from 'react';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import { AppText, Button, Sheet } from '@/components';
import { SHEET_NAMES, useSheets } from '@/features/shell/SheetsContext';
import { isCompletePin } from './pin';
import { PinField } from './PinField';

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

  const handleChange = (digits: string) => {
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
      <PinField
        value={value}
        onValueChange={handleChange}
        autoFocus
        error={mismatch ? 'PINs did not match. Try again.' : null}
        accessibilityHint={confirming ? 'Repeat the 4-digit PIN' : 'Enter a 4-digit PIN'}
      />
      <Button label="Cancel" variant="ghost" onPress={() => dismiss(SHEET_NAMES.setPin)} />
    </Sheet>
  );
}

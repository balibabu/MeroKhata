import { Input, type InputProps } from '@/components/ui/Input';
import { PIN_LENGTH, onlyDigits } from './pin';

export type PinFieldProps = Omit<
  InputProps,
  'value' | 'onChangeText' | 'inputStyle' | 'keyboardType' | 'maxLength' | 'secureTextEntry' | 'multiline'
> & {
  value: string;
  onValueChange: (digits: string) => void;
};

export function PinField({ value, onValueChange, ...rest }: PinFieldProps) {
  return (
    <Input
      {...rest}
      value={value}
      onChangeText={text => onValueChange(onlyDigits(text).slice(0, PIN_LENGTH))}
      keyboardType="number-pad"
      maxLength={PIN_LENGTH}
      secureTextEntry
      autoComplete="off"
      importantForAutofill="no"
      accessibilityLabel="PIN"
      inputStyle={{
        textAlign: 'center',
        fontSize: 28,
        fontWeight: '600',
        letterSpacing: 14,
        height: 56,
        paddingVertical: 0,
      }}
    />
  );
}

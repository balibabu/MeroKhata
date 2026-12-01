import { useEffect, useState } from 'react';
import { Pressable, ScrollView } from 'react-native';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import {
  AppText,
  Button,
  Chip,
  Icon,
  Input,
  Segment,
  Sheet,
  useConfirm,
  useToast,
} from '@/components';
import { useAuth } from '@/state/AuthProvider';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import { useTheme } from '@/theme/ThemeContext';
import { getCategories, getCategory } from '@/data/categories';
import { defaultCurrency, getCurrency } from '@/data/currencies';
import { startOfDay, formatShortDate, isSameDay } from '@/lib/dates';
import { isValidAmount, parseAmount } from '@/lib/money';
import { describeError } from '@/lib/errors';
import type { EntryType } from '@/models/entry';
import { addEntry, deleteEntry, updateEntry } from '@/services/firestore/entries';
import { SHEET_NAMES, useSheets } from '@/features/shell/SheetsContext';
import { AmountField } from './AmountField';

const typeOptions: { value: EntryType; label: string }[] = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
];

export function EntrySheet() {
  const { state, session, pickDate } = useSheets();
  const { active } = useWorkspaces();
  const { user } = useAuth();
  const { dismiss } = useBottomSheetModal();
  const toast = useToast();
  const dialogs = useConfirm();
  const { colors } = useTheme();

  const isOpen = state.kind === 'entry';
  const editing = isOpen ? state.entry : undefined;
  const [type, setType] = useState<EntryType>('expense');
  const [amountText, setAmountText] = useState('');
  const [category, setCategory] = useState('Food');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => new Date());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    if (editing) {
      setType(editing.type);
      setAmountText(String(editing.amount));
      setCategory(editing.category);
      setNote(editing.note);
      setDate(editing.date);
    } else {
      setType('expense');
      setAmountText('');
      setCategory('Food');
      setNote('');
      setDate(new Date());
    }
    setError(null);
    setBusy(false);
  }, [session, isOpen, editing]);

  const currency = getCurrency(active?.currency ?? defaultCurrency);
  const categoryOptions = getCategories(type);

  const switchType = (next: EntryType) => {
    setType(next);
    setCategory(getCategories(next)[0].key);
  };

  const save = async () => {
    if (!active || !user) {
      return;
    }
    const amount = parseAmount(amountText);
    if (!isValidAmount(amount)) {
      setError('Enter an amount above 0');
      return;
    }
    const input = { type, amount, category, note, date: startOfDay(date) };
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        await updateEntry(active.id, editing, input);
        toast.show('Entry updated');
      } else {
        await addEntry(active.id, input, user.uid);
        toast.show('Entry added');
      }
      dismiss(SHEET_NAMES.entry);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!editing || !active) {
      return;
    }
    const ok = await dialogs.confirm({
      title: 'Delete this entry?',
      message: `${getCategory(editing.category, editing.type).label} · ${formatShortDate(editing.date)}`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) {
      return;
    }
    setBusy(true);
    try {
      await deleteEntry(active.id, editing);
      dismiss(SHEET_NAMES.entry);
      toast.show('Entry deleted');
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  const isToday = isSameDay(date, new Date());

  return (
    <Sheet name={SHEET_NAMES.entry} title={editing ? 'Edit entry' : 'New entry'}>
      {active && user ? (
        <>
      <Segment<EntryType> options={typeOptions} value={type} onChange={switchType} />
      <AmountField
        symbol={currency.symbol}
        value={amountText}
        onChangeText={setAmountText}
        autoFocus={!editing}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
      >
        {categoryOptions.map(option => (
          <Chip
            key={option.key}
            label={option.label}
            emoji={option.emoji}
            selected={option.key === category}
            onPress={() => setCategory(option.key)}
          />
        ))}
      </ScrollView>
      <Input
        sheet
        placeholder="Note (optional)"
        value={note}
        onChangeText={setNote}
        returnKeyType="done"
        maxLength={120}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Change date"
        onPress={() => pickDate(date, setDate)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          minHeight: 48,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: colors.line,
          backgroundColor: colors.card,
          paddingHorizontal: 14,
        }}
      >
        <Icon name="calendar" size={20} color="muted" />
        <AppText variant="body" style={{ flex: 1 }}>
          {isToday ? 'Today' : formatShortDate(date)}
        </AppText>
        <AppText variant="label" color="muted">
          Change date
        </AppText>
      </Pressable>
      {error ? (
        <AppText variant="label" color="expense">
          {error}
        </AppText>
      ) : null}
      <Button label={editing ? 'Save changes' : 'Save entry'} onPress={save} loading={busy} />
      {editing ? (
        <Button label="Delete entry" variant="danger" onPress={remove} disabled={busy} />
      ) : null}
        </>
      ) : null}
    </Sheet>
  );
}

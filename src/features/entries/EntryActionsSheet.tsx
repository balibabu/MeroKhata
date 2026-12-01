import { View } from 'react-native';
import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import { AppText, Button, EmojiBadge, Sheet, useConfirm, useToast } from '@/components';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import { useTheme } from '@/theme/ThemeContext';
import { getCategory } from '@/data/categories';
import { formatLongDate, isSameDay } from '@/lib/dates';
import { describeError } from '@/lib/errors';
import { formatMoney } from '@/lib/money';
import { deleteEntry } from '@/services/firestore/entries';
import { memberName } from '@/utils/members';
import { SHEET_NAMES, useSheets } from '@/features/shell/SheetsContext';

export function EntryActionsSheet() {
  const { state, openEditEntry } = useSheets();
  const { active } = useWorkspaces();
  const { dismiss } = useBottomSheetModal();
  const toast = useToast();
  const dialogs = useConfirm();
  const { colors } = useTheme();

  const entry = state.kind === 'actions' ? state.entry : null;
  const category = entry ? getCategory(entry.category, entry.type) : null;

  const edit = () => {
    if (!entry) {
      return;
    }
    dismiss(SHEET_NAMES.actions);
    openEditEntry(entry);
  };

  const remove = async () => {
    if (!entry || !active) {
      return;
    }
    const ok = await dialogs.confirm({
      title: 'Delete this entry?',
      message: 'This cannot be undone.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await deleteEntry(active.id, entry);
      dismiss(SHEET_NAMES.actions);
      toast.show('Entry deleted');
    } catch (err) {
      toast.show(describeError(err));
    }
  };

  return (
    <Sheet
      name={SHEET_NAMES.actions}
      title={entry && category ? entry.note.trim() || category.label : undefined}
      scroll={false}
    >
      {entry && category && active ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <EmojiBadge emoji={category.emoji} color={category.color} size={54} radius={18} />
            <AppText
              variant="amount"
              color={entry.type === 'income' ? colors.income : colors.expense}
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.1}
            >
              {formatMoney(entry.amount, active.currency, { sign: 'always' })}
            </AppText>
          </View>
          <View style={{ gap: 10 }}>
            <DetailRow label="Type" value={entry.type === 'income' ? 'Income' : 'Expense'} />
            <DetailRow label="Category" value={`${category.emoji} ${category.label}`} />
            <DetailRow label="Date" value={isSameDay(entry.date, new Date()) ? 'Today' : formatLongDate(entry.date)} />
            {active.members.length > 1 ? (
              <DetailRow label="Added by" value={memberName(active, entry.createdBy) ?? 'Unknown'} />
            ) : null}
          </View>
          <Button label="Edit entry" variant="ghost" icon="edit" onPress={edit} />
          <Button label="Delete entry" variant="danger" icon="trash" onPress={remove} />
        </>
      ) : null}
    </Sheet>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      <AppText variant="label" color="muted">
        {label}
      </AppText>
      <AppText variant="bodyStrong" style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </AppText>
    </View>
  );
}

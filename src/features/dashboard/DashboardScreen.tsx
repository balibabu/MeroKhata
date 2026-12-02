import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { AppText, Card, EmptyState, Screen, Segment, Spinner } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import { periodOptions, type PeriodKey } from '@/models/period';
import { summarize } from '@/utils/aggregate';
import { useSheets } from '@/features/shell/SheetsContext';
import { SyncBanner } from '@/features/shell/SyncBanner';
import { BalanceHero } from './BalanceHero';
import { CategoryBreakdown } from './CategoryBreakdown';
import { CashflowChart } from './CashflowChart';
import { DashboardHeader } from './DashboardHeader';
import { IncomeExpenseCards } from './IncomeExpenseCards';
import { StatTiles } from './StatTiles';

export function DashboardScreen() {
  const { active, entries, entriesStatus, entriesError, workspaces, retryEntries } = useWorkspaces();
  const { openCreateEntry, openCreateWorkspace } = useSheets();
  const { colors } = useTheme();
  const [period, setPeriod] = useState<PeriodKey>('month');
  const summary = useMemo(() => summarize(entries, period), [entries, period]);

  if (!active) {
    return (
      <Screen>
        <AppText variant="h2">Dashboard</AppText>
        <EmptyState
          emoji="🏡"
          title="No workspace selected"
          hint={workspaces.length === 0 ? 'Create a workspace to start tracking.' : 'Pick one from the Workspace tab.'}
          action={
            workspaces.length === 0
              ? { label: 'Create workspace', onPress: openCreateWorkspace }
              : undefined
          }
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <SyncBanner style={{ marginBottom: 12 }} />
      <DashboardHeader />
      <View style={{ marginVertical: 16 }}>
        <Segment<PeriodKey> options={periodOptions} value={period} onChange={setPeriod} />
      </View>
      {entriesStatus === 'loading' ? (
        <Spinner label="Loading entries" />
      ) : entriesStatus === 'error' ? (
        <EmptyState
          icon="alert"
          title="Could not load entries"
          hint={entriesError ?? undefined}
          action={{ label: 'Try again', onPress: retryEntries }}
        />
      ) : (
        <View style={{ gap: 12 }}>
          <BalanceHero summary={summary} currency={active.currency} />
          <IncomeExpenseCards summary={summary} currency={active.currency} />
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText variant="bodyStrong">Income and expense</AppText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: colors.income }} />
                <AppText variant="label" color="muted">
                  Income
                </AppText>
                <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: colors.expense, marginLeft: 6 }} />
                <AppText variant="label" color="muted">
                  Expense
                </AppText>
              </View>
            </View>
            <CashflowChart buckets={summary.buckets} currency={active.currency} />
          </Card>
          <StatTiles summary={summary} currency={active.currency} />
          {summary.isEmpty ? (
            <EmptyState
              emoji="📝"
              title="Nothing in this period yet"
              hint="Add an entry to see your numbers move."
              action={{ label: 'Add entry', onPress: openCreateEntry }}
            />
          ) : (
            <Card>
              <CategoryBreakdown
                categories={summary.categories}
                total={summary.expense}
                currency={active.currency}
              />
            </Card>
          )}
        </View>
      )}
    </Screen>
  );
}

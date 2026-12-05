import { View } from 'react-native';
import { AppText, Card, EmptyState, Screen, Segment, Spinner } from '@/components';
import { useTheme } from '@/theme/ThemeContext';
import { useWorkspaces } from '@/state/WorkspacesProvider';
import { usePreferences } from '@/state/PreferencesProvider';
import { periodOptions, type PeriodKey } from '@/models/period';
import { useSheets } from '@/features/shell/SheetsContext';
import { SyncBanner } from '@/features/shell/SyncBanner';
import { BalanceHero } from './BalanceHero';
import { CategoryBreakdown } from './CategoryBreakdown';
import { CashflowChart } from './CashflowChart';
import { DashboardHeader } from './DashboardHeader';
import { IncomeExpenseCards } from './IncomeExpenseCards';
import { StatTiles } from './StatTiles';
import { usePeriodSummary } from './usePeriodSummary';

export function DashboardScreen() {
  const { active, resolving } = useWorkspaces();
  const { openCreateEntry, openCreateWorkspace } = useSheets();
  const { colors } = useTheme();
  const { dashboardPeriod, setDashboardPeriod } = usePreferences();
  const { summary, status, error, retry } = usePeriodSummary(active, dashboardPeriod);

  if (!active) {
    return (
      <Screen>
        <AppText variant="h2">Dashboard</AppText>
        {resolving ? (
          <Spinner label="Loading workspace" />
        ) : (
          <EmptyState
            emoji="🏡"
            title="No workspace yet"
            hint="Create one to start tracking your money."
            action={{ label: 'Create workspace', onPress: openCreateWorkspace }}
          />
        )}
      </Screen>
    );
  }

  return (
    <Screen>
      <SyncBanner style={{ marginBottom: 12 }} />
      <DashboardHeader />
      <View style={{ marginVertical: 16 }}>
        <Segment<PeriodKey> options={periodOptions} value={dashboardPeriod} onChange={setDashboardPeriod} />
      </View>
      {status === 'loading' ? (
        <Spinner label="Loading summary" />
      ) : status === 'error' ? (
        <EmptyState
          icon="alert"
          title="Could not load your numbers"
          hint={error ?? undefined}
          action={{ label: 'Try again', onPress: retry }}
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

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { buildTheme } from '@/theme/theme';
import { BalanceHero } from '@/features/dashboard/BalanceHero';
import { CashflowChart } from '@/features/dashboard/CashflowChart';
import { CategoryBreakdown } from '@/features/dashboard/CategoryBreakdown';
import { StatTiles } from '@/features/dashboard/StatTiles';
import { Segment } from '@/components/ui/Segment';
import { Chip } from '@/components/ui/Chip';
import { PinDots } from '@/features/lock/PinPad';
import { summarize } from '@/utils/aggregate';

const now = new Date(2026, 10, 15, 14, 30);

function render(ui: React.ReactElement) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(
      <ThemeProvider preference="light">{ui}</ThemeProvider>,
    );
  });
  return renderer!;
}

function flatten(children: unknown): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.map(flatten).join('');
  }
  return '';
}

function texts(node: ReactTestRenderer.ReactTestInstance): string[] {
  return node
    .findAll(instance => instance.type === Text)
    .map(instance => flatten(instance.props.children));
}

describe('Segment', () => {
  it('renders every option and highlights the selected one', () => {
    const renderer = render(
      <Segment options={[{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]} value="b" onChange={() => {}} />,
    );
    expect(texts(renderer.root)).toEqual(['Alpha', 'Beta']);
    const selected = renderer.root.findAll(
      instance => instance.props.accessibilityRole === 'button' && instance.props.accessibilityState?.selected,
    );
    const selectedLabels = selected.flatMap(instance => texts(instance));
    expect(selectedLabels).toContain('Beta');
    expect(selectedLabels).not.toContain('Alpha');
  });
});

describe('Chip', () => {
  it('renders the emoji and label', () => {
    const renderer = render(<Chip label="Food" emoji="🍜" selected onPress={() => {}} />);
    expect(texts(renderer.root)).toEqual(['🍜', 'Food']);
  });
});

describe('PinDots', () => {
  it('renders four dots', () => {
    const renderer = render(<PinDots count={2} />);
    const dots = renderer.root.findAll(instance => typeof instance.type === 'string' && instance.props.style?.width === 14);
    expect(dots).toHaveLength(4);
  });
});

describe('dashboard pieces', () => {
  const summary = summarize(
    [
      {
        id: '1',
        workspaceId: 'ws',
        type: 'income',
        amount: 2800,
        category: 'Salary',
        note: 'Pay',
        date: new Date(2026, 10, 2),
        createdBy: 'u',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: '2',
        workspaceId: 'ws',
        type: 'expense',
        amount: 450,
        category: 'Food',
        note: 'Lunch',
        date: new Date(2026, 10, 14),
        createdBy: 'u',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    'month',
    now,
  );

  it('shows the net balance and insight in the hero', () => {
    const renderer = render(<BalanceHero summary={summary} currency="NPR" />);
    const all = texts(renderer.root).join('|');
    expect(all).toContain('Net balance, last 30 days');
    expect(all).toContain('Rs.2,350');
    expect(all).toContain('You kept 84% of your income');
  });

  it('renders a chart with axis labels for every bucket', () => {
    const renderer = render(<CashflowChart buckets={summary.buckets} currency="NPR" />);
    const all = texts(renderer.root);
    expect(all[0]).toBe('Rs.2.8K');
    expect(all).toHaveLength(1 + summary.buckets.length);
  });

  it('renders category bars with amounts', () => {
    const renderer = render(
      <CategoryBreakdown categories={summary.categories} total={summary.expense} currency="NPR" />,
    );
    const all = texts(renderer.root).join('|');
    expect(all).toContain('Spending by category');
    expect(all).toContain('🍜 Food');
    expect(all).toContain('Rs.450');
  });

  it('renders stat tiles', () => {
    const renderer = render(<StatTiles summary={summary} currency="NPR" />);
    const all = texts(renderer.root);
    expect(all).toContain('Avg per day');
    expect(all).toContain('Rs.15');
    expect(all).toContain('🍜 Food');
    expect(all).toContain('2');
  });
});

describe('buildTheme', () => {
  it('exposes the palette tokens from the design', () => {
    const light = buildTheme('light');
    const dark = buildTheme('dark');
    expect(light.colors.accent).toBe('#2447f5');
    expect(light.colors.heroBg).toBe('#0f1b3d');
    expect(dark.colors.bg).toBe('#0a0f1f');
    expect(dark.colors.accent).toBe('#8ea2ff');
    expect(light.isDark).toBe(false);
    expect(dark.isDark).toBe(true);
    expect(light.font('h1').fontSize).toBe(36);
  });
});

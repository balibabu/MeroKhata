import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { FlatList, Text, TextInput } from 'react-native';
import type { Entry } from '@/models/entry';
import type { Workspace } from '@/models/workspace';
import { EntriesScreen } from '@/features/entries/EntriesScreen';
import type { EntryPages } from '@/state/useEntryPages';
import { ThemeProvider } from '@/theme/ThemeContext';

let mockPages!: EntryPages;
const mockLoadMore = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@/state/WorkspacesProvider', () => ({
  useWorkspaces: () => ({ active: mockWorkspace }),
}));

jest.mock('@/features/shell/SheetsContext', () => ({
  useSheets: () => ({ openCreateEntry: jest.fn(), openEntryActions: jest.fn() }),
}));

jest.mock('@/features/shell/SyncBanner', () => ({
  SyncBanner: () => null,
}));

jest.mock('@/state/useEntryPages', () => ({
  useEntryPages: () => mockPages,
}));

const mockWorkspace: Workspace = {
  id: 'ws-1',
  name: 'home',
  emoji: '🏡',
  currency: 'NPR',
  ownerId: 'uid-1',
  members: [{ uid: 'uid-1', displayName: 'Tester', role: 'owner', joinedAt: new Date(0) }],
  invitedEmails: [],
  stats: { income: 0, expense: 0, balance: 0, entries: 0 },
  createdAt: new Date(0),
};

function entry(id: string, note: string, daysAgo: number): Entry {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return {
    id,
    workspaceId: 'ws-1',
    type: 'expense',
    amount: 100,
    category: 'Food',
    note,
    date,
    createdBy: 'uid-1',
    createdAt: date,
    updatedAt: date,
  };
}

function render() {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(
      <ThemeProvider preference="light">
        <EntriesScreen />
      </ThemeProvider>,
    );
  });
  return renderer;
}

function texts(renderer: ReactTestRenderer.ReactTestRenderer): string[] {
  return renderer.root.findAll(node => node.type === Text).map(node => String(node.props.children ?? '').trim());
}

function searchInput(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findAll(node => node.type === TextInput)[0];
}

function readyPages(overrides: Partial<EntryPages> = {}): EntryPages {
  return {
    entries: [entry('a', 'Lunch', 0), entry('b', 'Momo', 1)],
    status: 'ready',
    error: null,
    hasMore: true,
    loadingMore: false,
    loadMoreError: null,
    loadMore: mockLoadMore,
    retry: jest.fn(),
    retryPage: jest.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  mockLoadMore.mockClear();
});

describe('EntriesScreen with paged entries', () => {
  it('shows the loaded entries and marks the count as incomplete while more pages exist', () => {
    mockPages = readyPages();
    const renderer = render();
    const labels = texts(renderer);
    expect(labels).toContain('Entries');
    expect(labels.some(label => label.startsWith('2+ entries'))).toBe(true);
    expect(labels).toContain('Lunch');
    expect(labels).toContain('Momo');
    expect(labels).toContain('Today');
    const list = renderer.root.findByType(FlatList);
    ReactTestRenderer.act(() => list.props.onEndReached());
    expect(mockLoadMore).toHaveBeenCalledTimes(1);
    ReactTestRenderer.act(() => renderer.unmount());
  });

  it('drops the plus sign once every page is loaded', () => {
    mockPages = readyPages({ hasMore: false });
    const renderer = render();
    expect(texts(renderer).some(label => label.startsWith('2 entries'))).toBe(true);
    ReactTestRenderer.act(() => renderer.unmount());
  });

  it('tells the user while older mockPages are loading and offers a retry when one fails', () => {
    mockPages = readyPages({ loadingMore: true });
    const renderer = render();
    expect(texts(renderer)).toContain('Loading older entries…');
    ReactTestRenderer.act(() => renderer.unmount());

    mockPages = readyPages({ loadMoreError: 'Network error. Check your connection and try again.' });
    const failed = render();
    expect(texts(failed)).toContain('Older entries did not load.');
    ReactTestRenderer.act(() => failed.unmount());
  });

  it('keeps loading older mockPages while a search has few matches', () => {
    mockPages = readyPages();
    const renderer = render();
    expect(mockLoadMore).not.toHaveBeenCalled();
    ReactTestRenderer.act(() => searchInput(renderer).props.onChangeText('zzz'));
    expect(mockLoadMore).toHaveBeenCalledTimes(1);
    expect(texts(renderer)).toContain('Searching older entries…');
    ReactTestRenderer.act(() => searchInput(renderer).props.onChangeText(''));
    expect(mockLoadMore).toHaveBeenCalledTimes(1);
    ReactTestRenderer.act(() => renderer.unmount());
  });

  it('shows the empty states in order of precedence', () => {
    mockPages = readyPages({ status: 'loading', entries: [] });
    let renderer = render();
    expect(texts(renderer)).toContain('Loading entries');
    ReactTestRenderer.act(() => renderer.unmount());

    mockPages = readyPages({ status: 'error', error: 'Network error. Check your connection and try again.', entries: [] });
    renderer = render();
    expect(texts(renderer)).toContain('Could not load entries');
    ReactTestRenderer.act(() => renderer.unmount());

    mockPages = readyPages({ status: 'ready', hasMore: false, entries: [] });
    renderer = render();
    expect(texts(renderer)).toContain('No entries yet');
    ReactTestRenderer.act(() => renderer.unmount());

    mockPages = readyPages({ hasMore: false });
    renderer = render();
    ReactTestRenderer.act(() => searchInput(renderer).props.onChangeText('zzz'));
    expect(texts(renderer)).toContain('No entries match');
    ReactTestRenderer.act(() => renderer.unmount());
  });
});

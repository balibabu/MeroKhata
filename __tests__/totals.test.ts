import {
  deleteDoc,
  getDocFromCache,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  startAt,
  endAt,
  documentId,
  writeBatch,
  getFirestore,
} from '@react-native-firebase/firestore';
import { addEntry, deleteEntry, observeEntriesInRange, updateEntry } from '@/services/firestore/entries';
import {
  buildTotals,
  contributionOf,
  ensureTotals,
  observeTotals,
  toTotalsSnapshot,
  totalsPeriod,
  totalsRef,
  totalsWrites,
} from '@/services/firestore/totals';
import { deleteWorkspace } from '@/services/firestore/workspaces';
import type { Entry } from '@/models/entry';

const expense = { date: new Date(2026, 10, 20, 12), type: 'expense' as const, amount: 120, category: 'Food', note: '' };
const income = { date: new Date(2026, 10, 20, 9), type: 'income' as const, amount: 2800, category: 'Salary', note: '' };
const totalsFields = ['income', 'expense', 'entries', 'version', 'categories'];
const expenseCategoryKeys = ['Food', 'Transport', 'Shopping', 'Bills', 'Fun', 'Health', 'Education', 'Travel', 'Home', 'Other'];

function entryDoc(id: string, data: Record<string, unknown>) {
  return { id, data: () => ({ createdBy: 'u1', createdAt: new Date(2026, 10, 20), updatedAt: new Date(2026, 10, 20), ...data }) };
}

function writesFor(contributions: Parameters<typeof totalsWrites>[1]) {
  return totalsWrites('ws-1', contributions).map(write => ({ id: write.ref.id, data: write.data, merge: (write.options as { merge?: boolean }).merge }));
}

function storedAsBySet(value: unknown): unknown {
  if (value && typeof value === 'object' && 'increment' in (value as Record<string, unknown>)) {
    return (value as { increment: number }).increment;
  }
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, child]) => [key, storedAsBySet(child)]));
}

function satisfiesTotalsRules(data: Record<string, unknown>): boolean {
  const categories = data.categories as Record<string, unknown> | undefined;
  return Object.keys(data).every(key => totalsFields.includes(key)) && (!categories || Object.keys(categories).every(key => expenseCategoryKeys.includes(key)));
}

beforeEach(() => {
  (getDocs as jest.Mock).mockReset().mockResolvedValue({ docs: [], empty: true, size: 0 });
  (getDocFromCache as jest.Mock).mockReset().mockResolvedValue({ exists: () => false, data: () => undefined });
  (onSnapshot as jest.Mock).mockReset().mockImplementation(() => () => {});
  (query as jest.Mock).mockReset().mockImplementation((...args) => ({ constraints: args }));
  (runTransaction as jest.Mock).mockReset();
  (writeBatch(getFirestore()).set as jest.Mock).mockClear();
  (deleteDoc as jest.Mock).mockClear();
});

describe('totalsPeriod', () => {
  it('spans one local day for day keys', () => {
    const { start, end } = totalsPeriod('days', '2026-11-20');
    expect([start.getFullYear(), start.getMonth(), start.getDate(), start.getHours()]).toEqual([2026, 10, 20, 0]);
    expect(end.getDate()).toBe(21);
  });

  it('spans a calendar month for month keys', () => {
    const { start, end } = totalsPeriod('months', '2026-11');
    expect([start.getMonth(), start.getDate()]).toEqual([10, 1]);
    expect([end.getMonth(), end.getDate()]).toEqual([11, 1]);
  });

  it('rejects malformed keys', () => {
    expect(() => totalsPeriod('days', '20261120')).toThrow('Invalid totals key');
  });
});

describe('toTotalsSnapshot', () => {
  it('treats a missing document as unbuilt zeros', () => {
    expect(toTotalsSnapshot(undefined)).toEqual({ income: 0, expense: 0, categories: {}, entries: 0, built: false });
  });

  it('only trusts documents written by the current builder', () => {
    expect(toTotalsSnapshot({ income: 5, expense: 1, entries: 1, categories: {} }).built).toBe(false);
    expect(toTotalsSnapshot({ income: 5, expense: 1, entries: 1, categories: {}, version: 1 }).built).toBe(false);
    expect(toTotalsSnapshot({ income: 5, expense: 1, entries: 1, categories: {}, version: 2 }).built).toBe(true);
  });
});

describe('totalsWrites', () => {
  it('increments the day and month documents of an expense', () => {
    expect(writesFor([contributionOf(expense, 1)])).toEqual([
      {
        id: '2026-11-20',
        data: { expense: { increment: 120 }, entries: { increment: 1 }, categories: { Food: { increment: 120 } } },
        merge: true,
      },
      {
        id: '2026-11',
        data: { expense: { increment: 120 }, entries: { increment: 1 }, categories: { Food: { increment: 120 } } },
        merge: true,
      },
    ]);
  });

  it('keeps income out of the category breakdown', () => {
    expect(writesFor([contributionOf(income, 1)])[0].data).toEqual({
      income: { increment: 2800 },
      entries: { increment: 1 },
    });
  });

  it('normalises unknown categories to Other', () => {
    const writes = writesFor([contributionOf({ ...expense, category: 'Mystery' }, 1)]);
    expect(writes[0].data.categories).toEqual({ Other: { increment: 120 } });
  });

  it('stores fields the rules accept, because set() keeps every key literal', () => {
    const writes = totalsWrites('ws-1', [contributionOf(expense, 1), contributionOf(income, 1), contributionOf({ ...expense, category: 'Mystery' }, 1)]);
    expect(writes.length).toBe(2);
    for (const write of writes) {
      const stored = storedAsBySet(write.data) as Record<string, unknown>;
      expect(Object.keys(stored).some(key => key.includes('.'))).toBe(false);
      expect(satisfiesTotalsRules(stored)).toBe(true);
      expect(stored.categories).toEqual({ Food: 120, Other: 120 });
    }
  });

  it('nets an edit that stays on the same day into one write per level', () => {
    const writes = writesFor([contributionOf(expense, -1), contributionOf({ ...expense, amount: 180 }, 1)]);
    expect(writes.map(write => write.id)).toEqual(['2026-11-20', '2026-11']);
    expect(writes[0].data).toEqual({
      expense: { increment: 60 },
      categories: { Food: { increment: 60 } },
    });
  });

  it('writes nothing for an edit that only changes the note', () => {
    expect(writesFor([contributionOf(expense, -1), contributionOf(expense, 1)])).toEqual([]);
  });

  it('moves an entry between months with opposite signs', () => {
    const writes = writesFor([
      contributionOf(expense, -1),
      contributionOf({ ...expense, date: new Date(2026, 11, 1, 12) }, 1),
    ]);
    expect(writes.map(write => [write.id, write.data.expense])).toEqual([
      ['2026-11-20', { increment: -120 }],
      ['2026-12-01', { increment: 120 }],
      ['2026-11', { increment: -120 }],
      ['2026-12', { increment: 120 }],
    ]);
  });
});

describe('entry writes maintain the totals', () => {
  it('deleting an entry subtracts it from the day and month documents', async () => {
    const entry = { id: 'e1', workspaceId: 'ws-1', createdBy: 'u1', createdAt: expense.date, updatedAt: expense.date, ...expense } as Entry;
    const batch = writeBatch(getFirestore());
    await deleteEntry('ws-1', entry);
    const sets = (batch.set as jest.Mock).mock.calls.map(call => [call[0].id, call[1], call[2].merge]);
    expect(sets).toEqual([
      ['2026-11-20', { expense: { increment: -120 }, entries: { increment: -1 }, categories: { Food: { increment: -120 } } }, true],
      ['2026-11', { expense: { increment: -120 }, entries: { increment: -1 }, categories: { Food: { increment: -120 } } }, true],
    ]);
  });

  it('changing the type of an entry moves the amount between income and expense', async () => {
    const entry = { id: 'e1', workspaceId: 'ws-1', createdBy: 'u1', createdAt: income.date, updatedAt: income.date, ...income } as Entry;
    const batch = writeBatch(getFirestore());
    await updateEntry('ws-1', entry, { ...income, type: 'expense', category: 'Shopping', amount: 2800 });
    const month = (batch.set as jest.Mock).mock.calls.find(call => call[0].id === '2026-11');
    expect(month[1]).toEqual({
      income: { increment: -2800 },
      expense: { increment: 2800 },
      categories: { Shopping: { increment: 2800 } },
    });
  });

  it('adding an entry writes the entry, the workspace stats and both totals in one batch', async () => {
    await addEntry('ws-1', expense, 'u1');
    const batch = writeBatch(getFirestore());
    expect((batch.set as jest.Mock).mock.calls.map(call => call[0].id)).toEqual(['doc-id', '2026-11-20', '2026-11']);
    expect((batch.update as jest.Mock).mock.calls[0][0].id).toBe('ws-1');
  });
});

describe('observeEntriesInRange', () => {
  it('bounds the fallback query by date and caps it', () => {
    const onNext = jest.fn();
    observeEntriesInRange('ws-1', new Date(2026, 10, 1), onNext);
    const constraints = (query as jest.Mock).mock.calls[0].slice(1);
    expect(constraints[0]).toEqual({ where: ['date', '>=', new Date(2026, 10, 1)] });
    expect(constraints[1]).toEqual({ orderBy: ['date', 'desc'] });
    expect(constraints[2]).toEqual({ limit: 2000 });
  });

  it('leaves the date unbounded for all time', () => {
    observeEntriesInRange('ws-1', undefined, jest.fn());
    expect((query as jest.Mock).mock.calls[0].slice(1)).toEqual([{ orderBy: ['date', 'desc'] }, { limit: 2000 }]);
  });
});

describe('observeTotals', () => {
  it('listens to a key range and marks documents as built or not', () => {
    let delivered: Record<string, unknown> | undefined;
    (onSnapshot as jest.Mock).mockImplementation((_target, onNext) => {
      onNext({
        docs: [
          { id: '2026-11-14', data: () => ({ income: 1, expense: 2, entries: 3, categories: { Food: 2 }, version: 2 }) },
          { id: '2026-11-15', data: () => ({ expense: 5, entries: 1, categories: {}, version: 1 }) },
        ],
      });
      return () => {};
    });
    observeTotals('ws-1', 'days', '2026-11-14', '2026-11-15', next => {
      delivered = next;
    });
    expect(delivered).toEqual({
      '2026-11-14': { income: 1, expense: 2, categories: { Food: 2 }, entries: 3, built: true },
      '2026-11-15': { income: 0, expense: 5, categories: {}, entries: 1, built: false },
    });
    expect((query as jest.Mock).mock.calls[0]).toEqual([
      expect.objectContaining({ path: 'db/workspaces/ws-1/days' }),
      { orderBy: ['__name__'] },
      { startAt: ['2026-11-14'] },
      { endAt: ['2026-11-15'] },
    ]);
    expect(documentId).toHaveBeenCalled();
    expect(startAt).toHaveBeenCalledWith('2026-11-14');
    expect(endAt).toHaveBeenCalledWith('2026-11-15');
    expect(orderBy).toHaveBeenCalledWith('__name__');
  });
});

describe('buildTotals', () => {
  function transactionWith(existing: Record<string, unknown> | undefined) {
    const transaction = { get: jest.fn(() => Promise.resolve({ data: () => existing })), set: jest.fn() };
    (runTransaction as jest.Mock).mockImplementation((_db, update) => update(transaction));
    return transaction;
  }

  it('recomputes a day from its entries and stamps the version', async () => {
    const transaction = transactionWith(undefined);
    (getDocs as jest.Mock).mockResolvedValue({
      docs: [
        entryDoc('a', { type: 'expense', amount: 120, category: 'Food', note: '', date: new Date(2026, 10, 20, 12) }),
        entryDoc('b', { type: 'income', amount: 2800, category: 'Salary', note: '', date: new Date(2026, 10, 20, 9) }),
        entryDoc('c', { type: 'expense', amount: 40, category: 'Mystery', note: '', date: new Date(2026, 10, 20, 18) }),
      ],
    });
    await expect(buildTotals('ws-1', 'days', '2026-11-20')).resolves.toBe(true);
    expect(transaction.get).toHaveBeenCalledWith(totalsRef('ws-1', 'days', '2026-11-20'));
    const entriesQuery = (getDocs as jest.Mock).mock.calls[0][0].constraints.slice(1);
    expect(entriesQuery[0]).toEqual({ where: ['date', '>=', new Date(2026, 10, 20)] });
    expect(entriesQuery[1]).toEqual({ where: ['date', '<', new Date(2026, 10, 21)] });
    expect(transaction.set).toHaveBeenCalledWith(totalsRef('ws-1', 'days', '2026-11-20'), {
      income: 2800,
      expense: 160,
      entries: 3,
      categories: { Food: 120, Other: 40 },
      version: 2,
    });
  });

  it('leaves a document alone once it is built', async () => {
    const transaction = transactionWith({ income: 1, expense: 2, entries: 3, categories: {}, version: 2 });
    await expect(buildTotals('ws-1', 'months', '2026-11')).resolves.toBe(false);
    expect(getDocs).not.toHaveBeenCalled();
    expect(transaction.set).not.toHaveBeenCalled();
  });

  it('rebuilds a document stamped by an older builder', async () => {
    const transaction = transactionWith({ income: 0, expense: 0, entries: 0, categories: {}, version: 1 });
    (getDocs as jest.Mock).mockResolvedValue({
      docs: [entryDoc('a', { type: 'expense', amount: 120, category: 'Food', note: '', date: new Date(2026, 10, 20, 12) })],
    });
    await expect(buildTotals('ws-1', 'days', '2026-11-20')).resolves.toBe(true);
    expect(transaction.set).toHaveBeenCalledWith(totalsRef('ws-1', 'days', '2026-11-20'), {
      income: 0,
      expense: 120,
      entries: 1,
      categories: { Food: 120 },
      version: 2,
    });
  });
});

describe('ensureTotals', () => {
  it('shares one build between concurrent callers', async () => {
    const transaction = { get: jest.fn(() => Promise.resolve({ data: () => undefined })), set: jest.fn() };
    (runTransaction as jest.Mock).mockImplementation((_db, update) => update(transaction));
    const [first, second] = await Promise.all([
      ensureTotals('ws-1', 'days', '2026-11-20'),
      ensureTotals('ws-1', 'days', '2026-11-20'),
    ]);
    expect([first, second]).toEqual([true, true]);
    expect(runTransaction).toHaveBeenCalledTimes(1);
    await ensureTotals('ws-1', 'days', '2026-11-20');
    expect(runTransaction).toHaveBeenCalledTimes(2);
  });

  it('trusts a built document from the cache without a transaction', async () => {
    (getDocFromCache as jest.Mock).mockResolvedValue({ exists: () => true, data: () => ({ version: 2 }) });
    await expect(ensureTotals('ws-1', 'days', '2026-11-20')).resolves.toBe(false);
    expect(runTransaction).not.toHaveBeenCalled();
  });

  it('rebuilds a document from the cache that an older builder stamped', async () => {
    (getDocFromCache as jest.Mock).mockResolvedValue({ exists: () => true, data: () => ({ version: 1 }) });
    const transaction = { get: jest.fn(() => Promise.resolve({ data: () => ({ version: 1 }) })), set: jest.fn() };
    (runTransaction as jest.Mock).mockImplementation((_db, update) => update(transaction));
    await expect(ensureTotals('ws-1', 'days', '2026-11-20')).resolves.toBe(true);
  });

  it('stays quiet when offline and reports other failures', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    (runTransaction as jest.Mock).mockRejectedValueOnce({ code: 'firestore/unavailable' });
    await expect(ensureTotals('ws-1', 'days', '2026-11-20')).resolves.toBe(false);
    expect(warn).not.toHaveBeenCalled();
    (runTransaction as jest.Mock).mockRejectedValueOnce({ code: 'firestore/permission-denied' });
    await expect(ensureTotals('ws-1', 'days', '2026-11-20')).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('permission-denied'));
    warn.mockRestore();
  });
});

describe('deleteWorkspace', () => {
  it('removes entries, totals and the workspace document', async () => {
    await deleteWorkspace('ws-1');
    expect((getDocs as jest.Mock).mock.calls.map(call => call[0].path)).toEqual([
      'db/workspaces/ws-1/entries',
      'db/workspaces/ws-1/days',
      'db/workspaces/ws-1/months',
    ]);
    expect(deleteDoc).toHaveBeenCalledWith(expect.objectContaining({ id: 'ws-1' }));
  });
});

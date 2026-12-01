export type EntryType = 'income' | 'expense';

export interface Entry {
  id: string;
  workspaceId: string;
  type: EntryType;
  amount: number;
  category: string;
  note: string;
  date: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export type EntryInput = Pick<Entry, 'type' | 'amount' | 'category' | 'note' | 'date'>;

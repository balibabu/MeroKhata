import type { EntryType } from '../models/entry';

export interface Category {
  key: string;
  label: string;
  emoji: string;
  color: string;
  type: EntryType;
}

export const expenseCategories: Category[] = [
  { key: 'Food', label: 'Food', emoji: '🍜', color: '#f59e0b', type: 'expense' },
  { key: 'Transport', label: 'Transport', emoji: '🚕', color: '#3b82f6', type: 'expense' },
  { key: 'Shopping', label: 'Shopping', emoji: '🛍️', color: '#ec4899', type: 'expense' },
  { key: 'Bills', label: 'Bills', emoji: '💡', color: '#8b5cf6', type: 'expense' },
  { key: 'Fun', label: 'Fun', emoji: '🎬', color: '#f97316', type: 'expense' },
  { key: 'Health', label: 'Health', emoji: '💊', color: '#14b8a6', type: 'expense' },
  { key: 'Education', label: 'Education', emoji: '📚', color: '#eab308', type: 'expense' },
  { key: 'Travel', label: 'Travel', emoji: '✈️', color: '#06b6d4', type: 'expense' },
  { key: 'Home', label: 'Home', emoji: '🏠', color: '#f43f5e', type: 'expense' },
  { key: 'Other', label: 'Other', emoji: '📦', color: '#64748b', type: 'expense' },
];

export const incomeCategories: Category[] = [
  { key: 'Salary', label: 'Salary', emoji: '💼', color: '#0a8f6a', type: 'income' },
  { key: 'Freelance', label: 'Freelance', emoji: '💻', color: '#22a06b', type: 'income' },
  { key: 'Business', label: 'Business', emoji: '🏪', color: '#16a34a', type: 'income' },
  { key: 'Investment', label: 'Investment', emoji: '📈', color: '#2563eb', type: 'income' },
  { key: 'Gift', label: 'Gift', emoji: '🎁', color: '#0d9488', type: 'income' },
  { key: 'Other', label: 'Other', emoji: '📦', color: '#64748b', type: 'income' },
];

export const categories: Category[] = [...expenseCategories, ...incomeCategories];

const categoryIndex = new Map<string, Category>(
  categories.map(category => [`${category.type}:${category.key}`, category]),
);

export function getCategories(type: EntryType): Category[] {
  return categories.filter(category => category.type === type);
}

export function getCategory(key: string, type: EntryType): Category {
  return (
    categoryIndex.get(`${type}:${key}`) ??
    categoryIndex.get(`${type}:Other`) ??
    categoryIndex.get('expense:Other')!
  );
}

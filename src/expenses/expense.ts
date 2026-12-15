export const categories = ['food', 'transport', 'study', 'other'] as const;
export type Category = (typeof categories)[number];
export interface Expense {
  id: number;
  title: string;
  amount: number;
  category: Category;
  settled: boolean;
  paidBy: string;
  note: string;
}

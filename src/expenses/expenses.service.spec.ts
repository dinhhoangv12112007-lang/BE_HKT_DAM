import { ExpensesService } from './expenses.service.js';
it('keeps ids increasing after deletion', () => {
  const service = new ExpensesService();
  const input = { title: 'Sách', amount: 1, category: 'study' } as const;
  expect(service.create(input).id).toBe(1);
  service.remove(1);
  expect(service.create(input).id).toBe(2);
});

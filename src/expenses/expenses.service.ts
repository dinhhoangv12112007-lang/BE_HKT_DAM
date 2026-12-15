import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Expense } from './expense.js';
import type { CreateExpenseDto, UpdateExpenseDto } from './expense.dto.js';

@Injectable()
export class ExpensesService {
  private readonly items: Expense[] = [];
  private nextId = 1;

  list(category?: string, paidBy?: string) {
    const person = paidBy?.trim().toLowerCase();
    return this.items.filter(
      (item) =>
        (category === undefined || item.category === category) &&
        (person === undefined || item.paidBy.toLowerCase() === person),
    );
  }

  find(id: number) {
    const item = this.items.find((item) => item.id === id);
    if (!item) throw new NotFoundException('Không tìm thấy khoản chi');
    return item;
  }

  private checkTitle(title: string, excludeId?: number) {
    const key = title.toLowerCase();
    if (
      this.items.some(
        (item) => item.id !== excludeId && item.title.toLowerCase() === key,
      )
    ) {
      throw new ConflictException('Tên khoản chi đã tồn tại');
    }
  }

  create({
    title,
    amount,
    category,
    paidBy = 'Quỹ',
    note = '',
  }: CreateExpenseDto) {
    this.checkTitle(title);
    const item: Expense = {
      id: this.nextId++,
      title,
      amount,
      category,
      settled: false,
      paidBy,
      note,
    };
    this.items.push(item);
    return item;
  }

  update(id: number, changes: UpdateExpenseDto) {
    const item = this.find(id);
    if (changes.title !== undefined) {
      this.checkTitle(changes.title, id);
      item.title = changes.title;
    }
    item.amount = changes.amount ?? item.amount;
    item.category = changes.category ?? item.category;
    item.settled = changes.settled ?? item.settled;
    item.paidBy = changes.paidBy ?? item.paidBy;
    item.note = changes.note ?? item.note;
    return item;
  }

  remove(id: number) {
    const item = this.find(id);
    this.items.splice(this.items.indexOf(item), 1);
  }

  summary() {
    const people = new Map<string, { name: string; total: number }>();
    const byCategory = { food: 0, transport: 0, study: 0, other: 0 };
    let total = 0,
      unsettled = 0;
    for (const item of this.items) {
      total += item.amount;
      if (!item.settled) unsettled += item.amount;
      byCategory[item.category] += item.amount;
      const key = item.paidBy.toLowerCase();
      const person = people.get(key) ?? { name: item.paidBy, total: 0 };
      person.total += item.amount;
      people.set(key, person);
    }
    const byPerson = Object.fromEntries(
      Array.from(people.values(), (p) => [p.name, p.total]),
    );
    return { count: this.items.length, total, unsettled, byCategory, byPerson };
  }
}

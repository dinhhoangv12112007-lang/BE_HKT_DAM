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

  list(category?: string) {
    return category === undefined
      ? this.items
      : this.items.filter((item) => item.category === category);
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

  create({ title, amount, category }: CreateExpenseDto) {
    this.checkTitle(title);
    const item: Expense = {
      id: this.nextId++,
      title,
      amount,
      category,
      settled: false,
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
    return item;
  }

  remove(id: number) {
    const item = this.find(id);
    this.items.splice(this.items.indexOf(item), 1);
  }

  summary() {
    const byCategory = { food: 0, transport: 0, study: 0, other: 0 };
    let total = 0,
      unsettled = 0;
    for (const item of this.items) {
      total += item.amount;
      if (!item.settled) unsettled += item.amount;
      byCategory[item.category] += item.amount;
    }
    return { count: this.items.length, total, unsettled, byCategory };
  }
}

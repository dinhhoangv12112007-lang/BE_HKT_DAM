import { Module } from '@nestjs/common';
import { ExpensesModule } from './expenses/expenses.module.js';
@Module({ imports: [ExpensesModule] })
export class AppModule {}

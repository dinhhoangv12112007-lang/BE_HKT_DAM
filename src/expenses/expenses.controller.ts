import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CreateExpenseDto, UpdateExpenseDto } from './expense.dto.js';
import { ExpensesService } from './expenses.service.js';

@Controller('expenses')
export class ExpensesController {
  constructor(private readonly service: ExpensesService) {}
  @Get() list(
    @Query('category') category?: string,
    @Query('paidBy') paidBy?: string,
  ) {
    return this.service.list(category, paidBy);
  }
  @Get('summary') summary() {
    return this.service.summary();
  }
  @Get(':id') find(@Param('id', ParseIntPipe) id: number) {
    return this.service.find(id);
  }
  @Post() create(@Body() body: CreateExpenseDto) {
    return this.service.create(body);
  }
  @Patch(':id') update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateExpenseDto,
  ) {
    return this.service.update(id, body);
  }
  @Delete(':id') @HttpCode(204) remove(@Param('id', ParseIntPipe) id: number) {
    this.service.remove(id);
  }
}

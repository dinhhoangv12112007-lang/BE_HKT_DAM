import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  Length,
  Min,
  ValidateIf,
} from 'class-validator';
import { categories, type Category } from './expense.js';

function TrimText() {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
}

// Chỉ bỏ qua trường vắng mặt. null vẫn phải được kiểm tra.
function IfPresent() {
  return ValidateIf((_obj: unknown, value: unknown) => value !== undefined);
}

class PaymentDto {
  @IfPresent() @TrimText() @IsString() @Length(1, 50) paidBy?: string;
  @IfPresent() @IsString() note?: string;
}

export class CreateExpenseDto extends PaymentDto {
  @TrimText() @IsString() @Length(1, 100) title: string;
  @IsInt() @Min(1) amount: number;
  @IsIn(categories) category: Category;
}

export class UpdateExpenseDto extends PaymentDto {
  @IfPresent() @TrimText() @IsString() @Length(1, 100) title?: string;
  @IfPresent() @IsInt() @Min(1) amount?: number;
  @IfPresent() @IsIn(categories) category?: Category;
  @IfPresent() @IsBoolean() settled?: boolean;
}

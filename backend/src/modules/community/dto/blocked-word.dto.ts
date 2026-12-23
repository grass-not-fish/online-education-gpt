import { IsBoolean, IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class BlockedWordDto {
  @IsString() @MinLength(1) @MaxLength(100) word!: string;
}
export class UpdateBlockedWordDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100) word?: string;
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsInt() @Min(1) version!: number;
}

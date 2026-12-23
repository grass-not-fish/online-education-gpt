import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CommentDto {
  @IsString() @MinLength(1) @MaxLength(2000) content!: string;
}
export class ReplyDto extends CommentDto {
  @IsOptional() @IsUUID() targetUserId?: string;
}

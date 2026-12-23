import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PublicUserDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() email!: string;
  @ApiProperty() nickname!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) avatarFileId!: string | null;
  @ApiProperty({ enum: ['undisclosed', 'female', 'male'] }) gender!: string;
  @ApiProperty({ enum: ['user', 'admin'] }) role!: string;
}

export class AuthSessionDto {
  @ApiProperty() accessToken!: string;
  @ApiProperty({ type: PublicUserDto }) user!: PublicUserDto;
}

export class CourseSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ enum: ['video', 'audio', 'article'] }) type!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) coverFileId!: string | null;
  @ApiProperty() summary!: string;
  @ApiProperty() instructor!: string;
  @ApiProperty({ type: 'integer', description: 'Integer cents' }) originalPrice!: number;
  @ApiProperty({ type: 'integer', description: 'Integer cents' }) salePrice!: number;
  @ApiProperty({ enum: ['draft', 'published', 'downlisted'] }) status!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: Date;
}

export class CoursePageDto {
  @ApiProperty({ type: [CourseSummaryDto] }) items!: CourseSummaryDto[];
  @ApiProperty({ type: 'integer' }) page!: number;
  @ApiProperty({ type: 'integer' }) pageSize!: number;
  @ApiProperty({ type: 'integer' }) total!: number;
}

export class ChapterDirectoryItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: 'integer' }) order!: number;
}

export class CourseDetailDto extends CourseSummaryDto {
  @ApiProperty() descriptionHtml!: string;
  @ApiProperty({ type: [ChapterDirectoryItemDto] }) chapters!: ChapterDirectoryItemDto[];
  @ApiProperty({ type: 'object', additionalProperties: true }) entitlement!: object;
}

export class AdminChapterDto extends ChapterDirectoryItemDto {
  @ApiProperty({ enum: ['video', 'audio', 'article'] }) type!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) mediaFileId!: string | null;
  @ApiProperty({ type: String, nullable: true }) contentHtml!: string | null;
}

export class AdminCourseDto extends CourseSummaryDto {
  @ApiProperty() descriptionHtml!: string;
  @ApiProperty() typeLocked!: boolean;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ format: 'date-time' }) updatedAt!: Date;
  @ApiProperty({ type: [AdminChapterDto] }) chapters!: AdminChapterDto[];
}

export class AdminCourseListItemDto extends CourseSummaryDto {
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: 'integer' }) chaptersCount!: number;
  @ApiProperty({ type: String, nullable: true }) activePromotion!: string | null;
}

export class AdminCoursePageDto {
  @ApiProperty({ type: [AdminCourseListItemDto] }) items!: AdminCourseListItemDto[];
  @ApiProperty({ type: 'integer' }) page!: number;
  @ApiProperty({ type: 'integer' }) pageSize!: number;
  @ApiProperty({ type: 'integer' }) total!: number;
}

class MonetaryResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) courseId!: string;
  @ApiProperty({ enum: ['regular', 'group_buy', 'seckill'] }) purchaseKind!: string;
  @ApiProperty({ type: 'integer' }) originalPrice!: number;
  @ApiProperty({ type: 'integer' }) currentPrice!: number;
  @ApiProperty({ type: 'integer' }) discountAmount!: number;
  @ApiProperty({ type: 'integer' }) payableAmount!: number;
}

export class QuoteResponseDto extends MonetaryResponseDto {
  @ApiProperty({ format: 'date-time' }) expiresAt!: Date;
}

export class OrderResponseDto extends MonetaryResponseDto {
  @ApiProperty() orderNo!: string;
  @ApiProperty({ format: 'uuid' }) quoteId!: string;
  @ApiProperty({ enum: ['pending_payment', 'pending_group', 'paid', 'refunded', 'cancelled'] })
  status!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) expiresAt!: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) paidAt!: Date | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: Date;
}

export class AttemptQuestionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() stem!: string;
  @ApiProperty({ type: 'array', items: { type: 'object', additionalProperties: true } })
  options!: object[];
  @ApiProperty({ type: 'integer' }) score!: number;
  @ApiProperty({ type: [String] }) selectedOptionIds!: string[];
  @ApiPropertyOptional({ type: [String] }) correctOptionIds?: string[];
  @ApiPropertyOptional() explanation?: string;
  @ApiPropertyOptional({ type: 'integer' }) earnedScore?: number;
}

export class AttemptResultDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) examId!: string;
  @ApiProperty({ enum: ['in_progress', 'submitted', 'auto_submitted'] }) status!: string;
  @ApiProperty({ format: 'date-time' }) deadlineAt!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) submittedAt!: Date | null;
  @ApiProperty({ type: 'integer', nullable: true }) score!: number | null;
  @ApiProperty({ type: Boolean, nullable: true }) passed!: boolean | null;
  @ApiProperty({ type: String, nullable: true }) submitSource!: string | null;
  @ApiProperty({ type: [AttemptQuestionDto] }) questions!: AttemptQuestionDto[];
  @ApiProperty({ format: 'date-time' }) serverTime!: string;
}

import type { UploadRecord } from '../domain/upload.types';
import { ApiProperty } from '@nestjs/swagger';

export class UploadResponseDto {
  id!: string;
  status!: UploadRecord['status'];
  originalName!: string;
  sizeBytes!: number;

  static from(record: UploadRecord): UploadResponseDto {
    return {
      id: record.id,
      status: record.status,
      originalName: record.originalName,
      sizeBytes: record.sizeBytes,
    };
  }
}

export class UserImageUploadResponseDto {
  @ApiProperty({ format: 'uuid' }) fileId!: string;

  static from(record: UploadRecord): UserImageUploadResponseDto {
    return { fileId: record.id };
  }
}

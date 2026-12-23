import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../core/database/prisma.service';
import type { CreateUploadRecord, UploadRecord } from './domain/upload.types';

type StoredUpload = NonNullable<Awaited<ReturnType<PrismaService['uploadFile']['findUnique']>>>;

function mapRecord(record: StoredUpload | null): UploadRecord | null {
  return record ? { ...record, sizeBytes: Number(record.sizeBytes) } : null;
}

@Injectable()
export class UploadsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateUploadRecord) {
    return mapRecord(
      await this.prisma.uploadFile.create({
        data: { ...input, sizeBytes: BigInt(input.sizeBytes) },
      }),
    ) as UploadRecord;
  }

  async findById(id: string) {
    return mapRecord(await this.prisma.uploadFile.findUnique({ where: { id } }));
  }

  async findByRelativePath(relativePath: string) {
    return mapRecord(await this.prisma.uploadFile.findUnique({ where: { relativePath } }));
  }

  async findPendingBefore(before: Date, limit: number) {
    const records = await this.prisma.uploadFile.findMany({
      where: { status: 'pending', createdAt: { lte: before } },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    return records.map((record) => mapRecord(record) as UploadRecord);
  }

  async findOrphaned(limit: number) {
    const records = await this.prisma.uploadFile.findMany({
      where: { status: 'orphaned' },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    return records.map((record) => mapRecord(record) as UploadRecord);
  }

  async markDeleted(id: string) {
    await this.prisma.uploadFile.updateMany({
      where: { id, status: 'orphaned' },
      data: { status: 'deleted' },
    });
  }

  async markActive(id: string, metadata: { durationSeconds: number; codec: string }) {
    return mapRecord(
      await this.prisma.uploadFile.update({
        where: { id },
        data: { ...metadata, status: 'active', rejectionReason: null },
      }),
    ) as UploadRecord;
  }

  async markRejected(id: string, rejectionReason: string) {
    return mapRecord(
      await this.prisma.uploadFile.update({
        where: { id },
        data: { status: 'rejected', rejectionReason },
      }),
    ) as UploadRecord;
  }
}

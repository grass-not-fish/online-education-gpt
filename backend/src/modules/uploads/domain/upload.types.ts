import type { Readable } from 'node:stream';

export type UploadCategory = 'image' | 'media';
export type UploadVisibility = 'public' | 'protected';
export type UploadStatus = 'pending' | 'active' | 'rejected' | 'orphaned' | 'deleted';

export interface UploadRecord {
  id: string;
  ownerId: string;
  category: UploadCategory;
  relativePath: string;
  originalName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  codec: string | null;
  visibility: UploadVisibility;
  status: UploadStatus;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateUploadRecord = Omit<
  UploadRecord,
  'id' | 'durationSeconds' | 'codec' | 'rejectionReason' | 'createdAt' | 'updatedAt'
>;

export interface SavedFile {
  relativePath: string;
  absolutePath: string;
  sizeBytes: number;
  sha256: string;
  cleanupIntentId: string;
}

export interface CleanupIntent {
  id: string;
  relativePath: string;
  createdAt: string;
}

export interface SaveFileMetadata {
  extension: string;
  maxBytes: number;
  now?: Date;
}

export interface OpenedUpload {
  stream: Readable;
  absolutePath: string;
  mimeType: string;
}

export interface MediaInspectionQueue {
  enqueueInspection(id: string): unknown;
}

export interface FileCleanupQueue {
  enqueueCleanup(relativePath: string): unknown;
}

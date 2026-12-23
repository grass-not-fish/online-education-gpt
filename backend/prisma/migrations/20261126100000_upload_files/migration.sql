CREATE TYPE "UploadCategory" AS ENUM ('image', 'media');
CREATE TYPE "UploadVisibility" AS ENUM ('public', 'protected');
CREATE TYPE "UploadStatus" AS ENUM ('pending', 'active', 'rejected', 'orphaned', 'deleted');

CREATE TABLE "upload_files" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "category" "UploadCategory" NOT NULL,
    "relative_path" VARCHAR(255) NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "extension" VARCHAR(16) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "size_bytes" BIGINT NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "duration_seconds" DOUBLE PRECISION,
    "codec" VARCHAR(100),
    "visibility" "UploadVisibility" NOT NULL DEFAULT 'protected',
    "status" "UploadStatus" NOT NULL,
    "rejection_reason" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "upload_files_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "upload_files_relative_path_key" ON "upload_files"("relative_path");
CREATE INDEX "upload_files_owner_id_created_at_idx" ON "upload_files"("owner_id", "created_at");
CREATE INDEX "upload_files_status_created_at_idx" ON "upload_files"("status", "created_at");
ALTER TABLE "upload_files" ADD CONSTRAINT "upload_files_owner_id_fkey"
FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

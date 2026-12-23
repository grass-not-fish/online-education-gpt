import { uploadAdminImageRequest, uploadAdminMediaRequest, uploadUserImageRequest } from '@/api/uploads'
import { fileUrl } from '@/api/mappers'

export interface ImageUploadAdapter {
  upload(file: File): Promise<string>
}

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp'])
const MAX_IMAGE_BYTES = 2 * 1024 * 1024

export const validateImage = (file: File): void => {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) throw new Error('仅支持 PNG、JPEG 或 WebP 图片')
  if (file.size > MAX_IMAGE_BYTES) throw new Error('图片大小不能超过 2 MB')
}

export const uploadUserImage = async (file: File): Promise<string> => {
  validateImage(file)
  return uploadUserImageRequest(file)
}

export const adminImageUploadAdapter: ImageUploadAdapter = {
  async upload(file: File): Promise<string> {
    validateImage(file)
    return fileUrl(await uploadAdminImageRequest(file))
  },
}
export const uploadAdminMedia = uploadAdminMediaRequest

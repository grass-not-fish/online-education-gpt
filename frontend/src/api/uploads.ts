import { apiClient } from './client'

export const uploadUserImageRequest = async (file: File): Promise<string> => {
  const form = new FormData()
  form.append('file', file)
  const { data } = await apiClient.post<{ fileId: string }>('/me/uploads/images', form)
  return data.fileId
}

export const uploadAdminImageRequest = async (file: File): Promise<string> => {
  const form = new FormData()
  form.append('visibility', 'public')
  form.append('file', file)
  const { data } = await apiClient.post<{ id: string }>('/admin/uploads/images', form)
  return data.id
}
export const uploadAdminMediaRequest = async (file: File): Promise<string> => {
  const form = new FormData()
  form.append('file', file)
  const { data } = await apiClient.post<{ id: string }>('/admin/uploads/media', form, { timeout: 0 })
  return data.id
}

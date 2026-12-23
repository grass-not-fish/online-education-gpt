import { apiClient } from './client'
import type { AuthSessionDto, PublicUserDto } from './dto'

export const loginRequest = async (email: string, password: string): Promise<AuthSessionDto> =>
  (await apiClient.post<AuthSessionDto>('/auth/login', { email, password })).data

export const registerRequest = async (email: string, password: string, nickname: string): Promise<PublicUserDto> =>
  (await apiClient.post<PublicUserDto>('/auth/register', { email, password, nickname })).data

export const refreshRequest = async (): Promise<AuthSessionDto> =>
  (await apiClient.post<AuthSessionDto>('/auth/refresh')).data

export const meRequest = async (): Promise<PublicUserDto> =>
  (await apiClient.get<PublicUserDto>('/me')).data

export const logoutRequest = async (): Promise<void> => {
  await apiClient.post('/auth/logout')
}

export const updateProfileRequest = async (nickname: string, gender: string, avatarFileId?: string): Promise<PublicUserDto> =>
  (await apiClient.patch<PublicUserDto>('/me/profile', { nickname, gender, ...(avatarFileId ? { avatarFileId } : {}) })).data

export const changePasswordRequest = async (currentPassword: string, newPassword: string): Promise<void> => {
  await apiClient.post('/me/password', { currentPassword, newPassword })
}

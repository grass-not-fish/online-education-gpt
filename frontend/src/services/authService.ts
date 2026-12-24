import * as authApi from '@/api/auth'
import { setAccessToken } from '@/api/client'
import { hasIdleSessionExpired, recordSessionRequest, stopIdleSession } from '@/services/sessionIdle'
import type { PublicUserDto } from '@/api/dto'
import { fileUrl, fromDtoGender, toDtoGender } from '@/api/mappers'
import type { AuthSession, Gender, PublicUser, RegisterInput } from '@/types/auth'
import { isValidEmail, isValidRegistrationPassword } from '@/utils/validators'

const normalizeEmail = (value: string): string => value.trim().toLowerCase()

const toPublicUser = (dto: PublicUserDto): PublicUser => ({
  id: dto.id,
  email: dto.email,
  nickname: dto.nickname,
  avatar: fileUrl(dto.avatarFileId),
  gender: fromDtoGender(dto.gender),
  role: dto.role,
})

export interface AuthIdentity {
  session: AuthSession
  user: PublicUser
}

const identity = (user: PublicUser): AuthIdentity => ({
  session: { userId: user.id, role: user.role, signedInAt: new Date().toISOString() },
  user,
})

export const login = async (email: string, password: string): Promise<AuthIdentity> => {
  const response = await authApi.loginRequest(normalizeEmail(email), password)
  setAccessToken(response.accessToken)
  recordSessionRequest()
  return identity(toPublicUser(response.user))
}

export const register = async (input: RegisterInput): Promise<PublicUser> => {
  const email = normalizeEmail(input.email)
  const nickname = input.nickname.trim()
  if (!isValidEmail(email)) throw new Error('请输入有效邮箱')
  if (!nickname) throw new Error('请输入昵称')
  if (!isValidRegistrationPassword(input.password)) throw new Error('密码须为 8 位字母和数字组合')
  return toPublicUser(await authApi.registerRequest(email, input.password, nickname))
}

export const initializeAuth = async (): Promise<PublicUser | null> => {
  if (hasIdleSessionExpired()) {
    await logout().catch(() => undefined)
    return null
  }
  try {
    const response = await authApi.refreshRequest()
    setAccessToken(response.accessToken)
    recordSessionRequest()
    return toPublicUser(await authApi.meRequest())
  } catch {
    setAccessToken(null)
    stopIdleSession()
    return null
  }
}

export const logout = async (): Promise<void> => {
  try {
    await authApi.logoutRequest()
  } finally {
    setAccessToken(null)
    stopIdleSession()
  }
}

export interface UpdateUserProfileInput {
  nickname: string
  avatarFileId?: string
  gender: Gender
}

export const updateUserProfile = async (_userId: string, input: UpdateUserProfileInput): Promise<PublicUser> => {
  const nickname = input.nickname.trim()
  if (!nickname) throw new Error('请输入昵称')
  return toPublicUser(await authApi.updateProfileRequest(nickname, toDtoGender(input.gender), input.avatarFileId))
}

export const changePassword = async (_userId: string, currentPassword: string, newPassword: string): Promise<void> => {
  if (!isValidRegistrationPassword(newPassword)) throw new Error('新密码须为 8 位字母和数字组合')
  await authApi.changePasswordRequest(currentPassword, newPassword)
  setAccessToken(null)
}


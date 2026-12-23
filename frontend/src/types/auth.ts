/** 系统支持的用户角色。 */
export type UserRole = 'user' | 'admin'

/** 用户资料支持的性别选项。 */
export type Gender = 'female' | 'male' | 'unspecified'

/** 本地演示用户的完整资料。 */
export interface User {
  id: string
  email: string
  password: string
  nickname: string
  avatar: string
  gender: Gender
  role: UserRole
  createdAt: string
}

/** 服务端公开用户资料，仅在内存中作为登录身份使用。 */
export interface PublicUser {
  id: string
  email: string
  nickname: string
  avatar: string
  gender: Gender
  role: UserRole
}

/** 当前登录身份的最小持久化信息。 */
export interface AuthSession {
  userId: string
  role: UserRole
  signedInAt: string
}

/** 注册普通用户时需要提交的字段。 */
export interface RegisterInput {
  email: string
  password: string
  nickname: string
}

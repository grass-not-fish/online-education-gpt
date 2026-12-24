import { defineStore } from 'pinia'
import { setAccessToken } from '@/api/client'

import * as authService from '@/services/authService'
import type { UpdateUserProfileInput } from '@/services/authService'
import type { AuthSession, PublicUser, RegisterInput } from '@/types/auth'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    session: null as AuthSession | null,
    currentUser: null as PublicUser | null,
    initialized: false,
    initializing: null as Promise<void> | null,
  }),
  actions: {
    async initializeAuth(): Promise<void> {
      if (this.initialized) return
      if (this.initializing) return this.initializing
      this.initializing = (async () => {
        const user = await authService.initializeAuth()
        this.currentUser = user
        this.session = user ? { userId: user.id, role: user.role, signedInAt: new Date().toISOString() } : null
        this.initialized = true
      })().finally(() => { this.initializing = null })
      return this.initializing
    },
    async login(email: string, password: string): Promise<AuthSession> {
      const result = await authService.login(email, password)
      this.session = result.session
      this.currentUser = result.user
      this.initialized = true
      return result.session
    },
    async register(input: RegisterInput): Promise<PublicUser> {
      return authService.register(input)
    },
    async logout(): Promise<void> {
      try {
        await authService.logout()
      } finally {
        this.session = null
        this.currentUser = null
        this.initialized = true
      }
    },
    expireSession(): void {
      setAccessToken(null)
      this.session = null
      this.currentUser = null
      this.initialized = true
      void authService.logout().catch(() => undefined)
    },
    async updateProfile(input: UpdateUserProfileInput): Promise<PublicUser> {
      if (!this.session) throw new Error('请先登录')
      const user = await authService.updateUserProfile(this.session.userId, input)
      this.currentUser = user
      return user
    },
    async changePassword(currentPassword: string, newPassword: string): Promise<void> {
      if (!this.session) throw new Error('请先登录')
      await authService.changePassword(this.session.userId, currentPassword, newPassword)
      this.session = null
      this.currentUser = null
      this.initialized = true
    },
  },
})

export type AuthStore = ReturnType<typeof useAuthStore>

import type { BlockedWord } from '@/types/community'
import { createAdminBlockedWord, deleteAdminBlockedWord, enableAdminBlockedWord, listAdminBlockedWords, updateAdminBlockedWord } from '@/api/adminDomains'
import type { AdminBlockedWord } from '@/api/adminDomains'
const adminWords = new Map<string, AdminBlockedWord>()
export const listBlockedWords = async (): Promise<BlockedWord[]> =>
  (await listAdminBlockedWords()).map((word) => { adminWords.set(word.id, word); return word })
export const createBlockedWord = (value: string, key: string = crypto.randomUUID()): Promise<BlockedWord> =>
  createAdminBlockedWord(value, key).then((word) => { adminWords.set(word.id, word); return word })
export const setBlockedWordEnabled = async (id: string, enabled: boolean): Promise<BlockedWord> => {
  const current = adminWords.get(id) ?? (await listAdminBlockedWords()).find((word) => word.id === id)
  if (!current) throw new Error('屏蔽词不存在')
  const word = await enableAdminBlockedWord(id, enabled, current.version)
  adminWords.set(id, word)
  return word
}
export const deleteBlockedWord = deleteAdminBlockedWord
export const updateBlockedWord = async (id: string, value: string): Promise<BlockedWord> => {
  const current = adminWords.get(id) ?? (await listAdminBlockedWords()).find((word) => word.id === id)
  if (!current) throw new Error('屏蔽词不存在')
  const word = await updateAdminBlockedWord(id, value, current.version)
  adminWords.set(id, word)
  return word
}

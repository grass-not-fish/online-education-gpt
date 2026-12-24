<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

import EmptyState from '@/components/admin/EmptyState.vue'
import StatusTag from '@/components/admin/StatusTag.vue'
import { createBlockedWord, deleteBlockedWord, listBlockedWords, setBlockedWordEnabled, updateBlockedWord } from '@/services/blockedWordService'
import type { BlockedWord } from '@/types/community'
import { formatShanghaiTime } from '@/utils/time'

const words = ref<BlockedWord[]>([])
const newWord = ref('')
watch(newWord, () => { if (!pending.value) submitKey.value = null })
const errorMessage = ref('')
const pending = ref(false)
const submitKey = ref<string | null>(null)
const loading = ref(true)
const editingId = ref('')
const editingValue = ref('')

const load = async () => { try { words.value = await listBlockedWords() } catch (error) { errorMessage.value = error instanceof Error ? error.message : '屏蔽词读取失败' } finally { loading.value = false } }
const create = async () => {
  if (pending.value) return
  pending.value = true
  errorMessage.value = ''
  try { await createBlockedWord(newWord.value, submitKey.value ??= crypto.randomUUID()); submitKey.value = null; newWord.value = ''; await load() }
  catch (error) { errorMessage.value = error instanceof Error ? error.message : '新增失败' }
  finally { pending.value = false }
}
const toggle = async (word: BlockedWord) => { if (pending.value) return; pending.value = true; try { await setBlockedWordEnabled(word.id, !word.enabled); await load() } catch (error) { errorMessage.value = error instanceof Error ? error.message : '更新失败' } finally { pending.value = false } }
const remove = async (id: string) => { if (pending.value) return; pending.value = true; try { await deleteBlockedWord(id); await load() } catch (error) { errorMessage.value = error instanceof Error ? error.message : '删除失败' } finally { pending.value = false } }
const startEdit = (word: BlockedWord) => { editingId.value = word.id; editingValue.value = word.value }
const saveEdit = async () => { if (pending.value || !editingId.value) return; pending.value = true; errorMessage.value = ''; try { await updateBlockedWord(editingId.value, editingValue.value); editingId.value = ''; await load() } catch (error) { errorMessage.value = error instanceof Error ? error.message : '保存失败' } finally { pending.value = false } }
onMounted(load)
</script>

<template><section><header class="admin-heading"><div><p>社区管理</p><h1>屏蔽词</h1><span>修改后立即作用于帖子、一级评论和回复。</span></div></header><form class="word-form" @submit.prevent="create"><label><span class="required-field-label">新增屏蔽词</span><input v-model="newWord" required placeholder="输入需要拦截的词语" /></label><button type="submit" :disabled="pending">{{ pending ? '提交中…' : '新增' }}</button></form><p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p><p v-if="loading" role="status" class="admin-state">正在读取屏蔽词…</p><div v-else-if="words.length" class="table-wrap"><table><thead><tr><th>屏蔽词</th><th>创建时间</th><th>状态</th><th>操作</th></tr></thead><tbody><tr v-for="word in words" :key="word.id"><td><input v-if="editingId === word.id" v-model="editingValue" aria-label="编辑屏蔽词" :disabled="pending" /><strong v-else>{{ word.value }}</strong></td><td>{{ formatShanghaiTime(word.createdAt) }}</td><td><StatusTag :label="word.enabled ? '已启用' : '已停用'" :tone="word.enabled ? 'success' : 'neutral'" /></td><td><button v-if="editingId === word.id" type="button" :disabled="pending" @click="saveEdit">保存</button><button v-else type="button" :disabled="pending" @click="startEdit(word)">编辑</button><button type="button" :disabled="pending" @click="toggle(word)">{{ word.enabled ? '停用' : '启用' }}</button><button type="button" class="danger" :disabled="pending" @click="remove(word.id)">删除</button></td></tr></tbody></table></div><EmptyState v-else title="还没有屏蔽词。" description="使用上方输入框新增词语，启用后立即生效。" /></section></template>

<style scoped lang="scss">
.admin-heading{margin-bottom:22px}.admin-heading p{margin:0;color:var(--zx-blue-600);font-size:12px;font-weight:800}.admin-heading h1{margin:5px 0;color:var(--zx-navy-900)}.admin-heading span{color:var(--zx-ink-600)}.word-form{display:flex;gap:12px;align-items:end;margin-bottom:22px;padding:18px;border:1px solid var(--zx-border);border-radius:14px;background:#fff}.word-form label{display:grid;flex:1;gap:7px;font-size:13px;font-weight:700}.word-form input{padding:10px 12px;border:1px solid var(--zx-border);border-radius:8px}.word-form button{padding:10px 20px;border:0;border-radius:8px;color:#fff;background:var(--zx-blue-600);font-weight:700}.table-wrap{overflow-x:auto;border:1px solid var(--zx-border);border-radius:14px;background:#fff}table{width:100%;min-width:680px;border-collapse:collapse}th,td{padding:15px;border-bottom:1px solid var(--zx-border);text-align:left}th{color:var(--zx-ink-600);background:#f7f9fc;font-size:12px}td button{margin-right:12px;padding:6px 10px;border:1px solid #c9d5e4;border-radius:7px;color:var(--zx-blue-600);background:#fff}.danger{color:var(--zx-danger)}.admin-state{padding:40px;border:1px dashed var(--zx-border);border-radius:14px;text-align:center;background:#fff}.form-error{color:var(--zx-danger)}
</style>

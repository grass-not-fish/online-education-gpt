<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import PromotionAdminPanel from '@/components/course/PromotionAdminPanel.vue'
import type { PromotionType } from '@/types/promotion'

defineProps<{ type: PromotionType }>()

const route = useRoute()
const editId = computed(() =>
  typeof route.params.id === 'string' ? route.params.id : null,
)
</script>

<template>
  <PromotionAdminPanel :type="type" page="form" :edit-id="editId" />
</template>

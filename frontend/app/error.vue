<script setup lang="ts">
import type { NuxtError } from '#app'
import ErrorStateView from '~/components/error/ErrorStateView.vue'

const props = defineProps<{
  error: NuxtError
}>()

const statusCode = computed(() => Number(props.error?.statusCode) || 500)
const isAuthError = computed(() => statusCode.value === 401)

const handlePrimaryAction = () => {
  clearError({ redirect: isAuthError.value ? '/login' : '/dashboard' })
}

const handleReload = () => {
  clearError()
  if (typeof window !== 'undefined') {
    window.location.reload()
  }
}

useHead({
  title: `${statusCode.value} — KMS Pertamina`,
})
</script>

<template>
  <ErrorStateView
    :status-code="statusCode"
    :status-message="error?.statusMessage || ''"
    :message="error?.message || ''"
    :url="(error as any)?.url || ''"
    :stack="error?.stack || ''"
    :on-primary-action="handlePrimaryAction"
    :on-reload="handleReload"
  />
</template>

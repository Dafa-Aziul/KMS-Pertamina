<script setup lang="ts">
import ErrorStateView from '~/components/error/ErrorStateView.vue'

definePageMeta({
  layout: false,
})

useHead({
  title: '403 Akses Ditolak — KMS Pertamina',
})
</script>

<template>
  <ErrorStateView
    :status-code="403"
    status-message="Akses Ditolak"
  />
</template>

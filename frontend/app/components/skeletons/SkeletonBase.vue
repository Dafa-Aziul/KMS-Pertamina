<script setup lang="ts">
interface Props {
  as?: string
  class?: string
}

withDefaults(defineProps<Props>(), {
  as: 'div',
  class: '',
})
</script>

<template>
  <component
    :is="as"
    class="shimmer-wave rounded-lg"
    :class="class"
    aria-hidden="true"
  />
</template>

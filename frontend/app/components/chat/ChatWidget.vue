<script setup lang="ts">
import ChatbotFloatingButton from '~/components/chat/ChatbotFloatingButton.vue'
import ChatbotPanel from '~/components/chat/ChatbotPanel.vue'

const { isOpen, isGenerating, toggleChat, closeChat } = useAiChat()
</script>

<template>
  <div class="kms-ai-widget">
    <!-- Floating Action Button at Bottom-Right -->
    <ChatbotFloatingButton
      :isOpen="isOpen"
      :isGenerating="isGenerating"
      @toggle="toggleChat"
    />

    <!-- Chat Panel Sliding from Right -->
    <ChatbotPanel
      :isOpen="isOpen"
      @close="closeChat"
    />
  </div>
</template>

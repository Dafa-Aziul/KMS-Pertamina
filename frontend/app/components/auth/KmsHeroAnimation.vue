<script setup lang="ts">
// Interactive 3D KMS Hero Animation using official transparent PNG asset
const containerRef = ref<HTMLElement | null>(null)
const mouseX = ref(0)
const mouseY = ref(0)
const isHovering = ref(false)

const handleMouseMove = (e: MouseEvent) => {
  if (!containerRef.value) return
  const rect = containerRef.value.getBoundingClientRect()
  const x = (e.clientX - rect.left) / rect.width - 0.5
  const y = (e.clientY - rect.top) / rect.height - 0.5

  // Smooth subtle parallax (max 4.5 degrees for enterprise aesthetic)
  mouseX.value = x * 7
  mouseY.value = y * 7
}

const handleMouseEnter = () => {
  isHovering.value = true
}

const handleMouseLeave = () => {
  isHovering.value = false
  mouseX.value = 0
  mouseY.value = 0
}
</script>

<template>
  <div
    ref="containerRef"
    class="relative w-full max-w-[360px] sm:max-w-[520px] lg:max-w-[660px] flex items-center justify-center select-none perspective-[1200px]"
    @mousemove="handleMouseMove"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
  >
    <!-- 1. Soft Radial Glows Behind Illustration to Blend Natural Ethereal Lighting -->
    <!-- Primary Hologram Cyan Glow (Pulses softly behind the hologram area) -->
    <div
      class="absolute top-[28%] left-[42%] -translate-x-1/2 -translate-y-1/2 w-48 sm:w-72 h-48 sm:h-72 rounded-full bg-cyan-400/25 blur-3xl pointer-events-none animate-holo-glow -z-10"
    />

    <!-- Secondary Pertamina Blue Ambient Glow (Behind character body) -->
    <div
      class="absolute bottom-[16%] right-[24%] w-52 sm:w-80 h-52 sm:h-80 rounded-full bg-[#0066b3]/15 blur-3xl pointer-events-none -z-10"
    />

    <!-- 2. Animated Floating & Parallax Wrapper (Fade-in on page load) -->
    <div
      class="relative w-full flex items-center justify-center transition-transform duration-300 ease-out will-change-transform animate-hero-float animate-fade-in"
      :style="{
        transform: `rotateY(${mouseX}deg) rotateX(${-mouseY}deg) translateY(${mouseY * 0.4}px)`
      }"
    >
      <!-- Pure Transparent PNG (Zero background frame, natural cut-out) -->
      <img
        src="/images/kms-hero-transparent.png"
        alt="KMS Pertamina - Knowledge Management System"
        class="w-full h-auto max-h-[300px] sm:max-h-[460px] lg:max-h-[640px] object-contain drop-shadow-[0_20px_45px_rgba(0,102,179,0.18)] pointer-events-none select-none"
      />

      <!-- Hologram Pulse Light Sparkle on Center Screen -->
      <div
        class="absolute top-[35%] left-[46%] -translate-x-1/2 -translate-y-1/2 w-32 sm:w-48 h-24 sm:h-36 rounded-full bg-cyan-300/20 blur-xl pointer-events-none animate-pulse-sparkle"
      />
    </div>
  </div>
</template>

<style scoped>
/* Smooth 3D Floating Motion */
@keyframes heroFloat {
  0%, 100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-9px);
  }
}

/* Hologram Breathing Glow */
@keyframes holoGlow {
  0%, 100% {
    opacity: 0.35;
    transform: translate(-50%, -50%) scale(0.95);
  }
  50% {
    opacity: 0.75;
    transform: translate(-50%, -50%) scale(1.1);
  }
}

/* Holographic Screen Sparkle Pulse */
@keyframes pulseSparkle {
  0%, 100% {
    opacity: 0.2;
    transform: translate(-50%, -50%) scale(0.9);
  }
  50% {
    opacity: 0.6;
    transform: translate(-50%, -50%) scale(1.15);
  }
}

/* Page Entry Fade-In Animation */
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.animate-hero-float {
  animation: heroFloat 4.6s ease-in-out infinite;
}

.animate-holo-glow {
  animation: holoGlow 3.6s ease-in-out infinite;
}

.animate-pulse-sparkle {
  animation: pulseSparkle 2.8s ease-in-out infinite;
}

.animate-fade-in {
  animation: fadeIn 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

/* Accessibility: Respect Reduced Motion Preferences */
@media (prefers-reduced-motion: reduce) {
  .animate-hero-float,
  .animate-holo-glow,
  .animate-pulse-sparkle,
  .animate-fade-in {
    animation: none !important;
    transform: none !important;
  }
}
</style>
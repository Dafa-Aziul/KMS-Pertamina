<script setup lang="ts">
// Exact 3D high-fidelity artwork from user's D-Insights reference
// Enhanced with Premco floating animation & ambient lighting
</script>

<template>
  <div class="relative w-full max-w-[620px] flex items-center justify-center select-none py-2">
    <!-- Ambient Behind Glow -->
    <div class="absolute w-80 h-80 rounded-full bg-blue-400/15 blur-3xl pointer-events-none -z-10" />

    <!-- Premco-style Floating Illustration Container -->
    <div class="relative w-full flex items-center justify-center animate-premco-float">
      <!-- High-Resolution Clean Artwork with Smooth Edge Mask -->
      <img
        src="/images/pertamina-hero-clean.png"
        alt="D-Insights PT Pertamina Patra Niaga"
        class="w-full h-auto max-h-[500px] object-contain object-center rounded-3xl drop-shadow-[0_15px_35px_rgba(7,43,94,0.12)] select-none pointer-events-none premco-image-mask"
      />

      <!-- Subtle Holographic Light Pulse in Center -->
      <div
        class="absolute top-[28%] left-[48%] -translate-x-1/2 -translate-y-1/2 w-44 h-36 rounded-full bg-cyan-400/25 blur-2xl pointer-events-none animate-pulse-glow"
      />
    </div>
  </div>
</template>

<style scoped>
/* Exact Premco-style floating animation */
@keyframes premcoFloat {
  0%, 100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-10px);
  }
}

@keyframes pulseGlow {
  0%, 100% {
    opacity: 0.3;
    transform: translate(-50%, -50%) scale(0.95);
  }
  50% {
    opacity: 0.75;
    transform: translate(-50%, -50%) scale(1.1);
  }
}

.animate-premco-float {
  animation: premcoFloat 3.8s ease-in-out infinite;
}

.animate-pulse-glow {
  animation: pulseGlow 3s ease-in-out infinite;
}

/* Seamless blend on the left edge */
.premco-image-mask {
  -webkit-mask-image: linear-gradient(to right, transparent 0%, black 4%, black 100%);
  mask-image: linear-gradient(to right, transparent 0%, black 4%, black 100%);
}
</style>

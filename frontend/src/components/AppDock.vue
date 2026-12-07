<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import type { IconName } from '@/icons'

const items: Array<{ to: string; label: string; icon: IconName }> = [
  { to: '/', label: 'Početna', icon: 'house' },
  { to: '/explore', label: 'Provjeri', icon: 'shield-check' },
  { to: '/zapisi', label: 'Zapisi', icon: 'compass' },
  { to: '/profile', label: 'Profil', icon: 'user' },
  { to: '/postavke', label: 'Postavke', icon: 'gear' },
]
</script>

<template>
  <!-- Donja navigacija samo na mobitelu; od md nav gore preuzima navbar -->
  <nav class="dock mobile-dock border-t border-base-300 bg-base-100 md:hidden" aria-label="Mobilna navigacija">
    <RouterLink
      v-for="item in items"
      :key="item.to"
      :to="item.to"
      class="text-base-content/70"
      exact-active-class="text-primary"
    >
      <AppIcon :name="item.icon" :size="20" />
      <span class="dock-label">{{ item.label }}</span>
    </RouterLink>
  </nav>
</template>

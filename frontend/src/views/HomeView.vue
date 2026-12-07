<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import type { IconName } from '@/icons'

const actions: { to: string; title: string; description: string; icon: IconName }[] = [
  { to: '/novi', title: 'Novi zapis', description: 'Unesi izvore i generiraj sažetak koji možeš registrirati na Sepoliji.', icon: 'note-pencil' },
  { to: '/explore', title: 'Provjeri zapis', description: 'Otvori poveznicu ili ID i usporedi zapis s dokazom na lancu.', icon: 'shield-check' },
  { to: '/zapisi', title: 'Svi zapisi', description: 'Pregledaj sažetke spremljene na ovom računalu.', icon: 'compass' },
]
</script>

<template>
  <div class="page-shell py-10 sm:py-16">
    <div class="mx-auto max-w-5xl">
      <div class="mb-9 max-w-2xl sm:mb-12">
        <h1 class="text-4xl font-semibold tracking-tight sm:text-5xl">Sažeci s dokazom</h1>
        <p class="mt-4 max-w-xl text-base leading-relaxed text-base-content/75 sm:text-lg">
          Generiraj sažetak vijesti, registriraj njegov dokaz i provjeri podudara li se zapis s onim na Sepoliji.
        </p>
      </div>

      <div class="alert alert-info alert-soft alert-vertical mb-5 sm:alert-horizontal">
        <AppIcon name="info" :size="22" />
        <p>Za generiranje sažetaka potreban je OpenRouter API ključ.</p>
        <RouterLink to="/postavke" class="btn btn-sm sm:ml-auto">Postavke ključeva</RouterLink>
      </div>

      <div class="grid gap-4 sm:grid-cols-3">
        <RouterLink
          v-for="action in actions" :key="action.to" :to="action.to"
          class="card card-border bg-base-100 transition hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:min-h-56"
        >
          <div class="card-body">
            <span class="mb-3 grid size-11 place-items-center rounded-field bg-primary/10 text-primary">
              <AppIcon :name="action.icon" :size="23" />
            </span>
            <h2 class="card-title">{{ action.title }}</h2>
            <p class="text-base leading-relaxed text-base-content/75">{{ action.description }}</p>
          </div>
        </RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ProofRecord } from '@/services/proofNews'

defineProps<{ record: ProofRecord }>()
</script>

<template>
  <article class="card card-border bg-base-100">
    <div class="card-body gap-5">
      <div>
        <h2 class="card-title">Sažetak</h2>
        <p class="mt-3 whitespace-pre-wrap break-words text-base leading-relaxed">{{ record.summary }}</p>
      </div>
      <details class="rounded-box border border-base-300 p-4">
        <summary class="cursor-pointer font-semibold">Izvori i prompt</summary>
        <div class="mt-3 space-y-3">
          <ul class="space-y-3">
            <li v-for="source in record.sources" :key="source.url">
              <a :href="source.resolvedUrl" target="_blank" rel="noopener noreferrer" class="link break-all">{{ source.resolvedUrl }}</a>
              <details class="mt-1">
                <summary class="cursor-pointer text-sm">Spremljeni tekst izvora</summary>
                <p class="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words text-sm">{{ source.text }}</p>
              </details>
            </li>
          </ul>
          <p class="break-words text-sm"><strong>Prompt</strong> {{ record.prompt }}</p>
          <p class="text-sm"><strong>Model</strong> {{ record.modelReported || record.model }}</p>
        </div>
      </details>
    </div>
  </article>
</template>

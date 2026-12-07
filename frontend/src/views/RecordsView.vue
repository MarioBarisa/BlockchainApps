<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { proofApi, type RecordPage } from '@/services/proofNews'

const entries = ref<RecordPage['items']>([])
const next = ref<number | null>(null)
const loading = ref(false)
const error = ref('')
const date = new Intl.DateTimeFormat('hr', { dateStyle: 'medium', timeStyle: 'short' })

async function load(more = false) {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const page = await proofApi<RecordPage>(more && next.value ? 'generations?before=' + next.value : 'generations')
    entries.value = more ? [...entries.value, ...page.items] : page.items
    next.value = page.next
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Zapisi nisu dostupni.'
  } finally {
    loading.value = false
  }
}

onMounted(() => { void load() })
</script>

<template>
  <div class="page-shell py-8 sm:py-12">
    <div class="mx-auto max-w-4xl space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-3xl font-semibold">Svi zapisi</h1>
        <RouterLink to="/novi" class="btn btn-primary">Novi zapis</RouterLink>
      </div>
      <p v-if="error" role="alert" class="alert alert-error alert-soft">{{ error }}</p>
      <p v-if="loading && !entries.length" role="status">Učitavam zapise…</p>
      <p v-else-if="!error && !entries.length" class="text-base-content/75">Još nema spremljenih zapisa.</p>
      <ul class="grid gap-3">
        <li v-for="entry in entries" :key="entry.id">
          <RouterLink :to="'/dokaz/' + entry.id" class="card card-border bg-base-100 transition hover:border-primary focus-visible:outline-2 focus-visible:outline-primary">
            <div class="card-body">
              <time class="text-sm text-base-content/70" :datetime="new Date(entry.created).toISOString()">{{ date.format(entry.created) }}</time>
              <p class="break-words">{{ entry.summary }}</p>
            </div>
          </RouterLink>
        </li>
      </ul>
      <button v-if="next" type="button" class="btn btn-outline" :disabled="loading" @click="load(true)">Učitaj više</button>
    </div>
  </div>
</template>

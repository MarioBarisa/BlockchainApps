<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const query = ref('')
const error = ref('')
const field = ref<HTMLInputElement>()

async function openProof() {
  const match = query.value.trim().match(/(?:^|\/dokaz\/)(0x[\da-f]{64})\/?(?:[?#].*)?$/i)
  if (!match?.[1]) {
    error.value = 'Unesi ID zapisa ili poveznicu na javni dokaz.'
    await nextTick()
    field.value?.focus()
    return
  }
  await router.push({ name: 'proof', params: { id: match[1].toLowerCase() } })
}
</script>

<template>
  <div class="page-shell py-8 sm:py-12">
    <search class="mx-auto block max-w-2xl">
      <form class="card card-border bg-base-100" action="/explore" method="get" aria-labelledby="verify-title" @submit.prevent="openProof">
        <div class="card-body gap-4">
          <h1 id="verify-title" class="text-3xl font-semibold">Provjeri zapis</h1>
          <label for="proof-id" class="font-semibold">Poveznica ili ID zapisa</label>
          <input
            id="proof-id" ref="field" v-model="query" name="proof" type="search" class="input w-full"
            :aria-invalid="!!error" :aria-describedby="error ? 'proof-id-error' : undefined" required @input="error = ''"
          >
          <p v-if="error" id="proof-id-error" role="alert" class="text-error">{{ error }}</p>
          <div><button type="submit" class="btn btn-primary">Otvori dokaz</button></div>
        </div>
      </form>
    </search>
  </div>
</template>

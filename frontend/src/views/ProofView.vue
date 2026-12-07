<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { isSepoliaDeployment, proofApi, type ProofDeployment, type ProofRecord, type Verification } from '@/services/proofNews'
import ProofContent from '@/components/ProofContent.vue'

const route = useRoute()
const record = ref<ProofRecord | null>(null)
const verification = ref<Verification | null>(null)
const transactionHash = ref<string | null>(null)
const deployment = ref<ProofDeployment | null>(null)
const onSepolia = computed(() => isSepoliaDeployment(deployment.value))
const networkName = computed(() => onSepolia.value ? 'Sepolia' : deployment.value?.chainId === 31337 ? 'Hardhat localhost' : 'Mreža dokaza')
const loading = ref(false)
const error = ref('')
const copyMessage = ref('')
const date = new Intl.DateTimeFormat('hr', { dateStyle: 'medium', timeStyle: 'short' })
const labels = {
  original: 'Podudara se s dokazom',
  not_original: 'Sadržaj ne odgovara dokazu',
  not_found: 'Dokaz nije pronađen na mreži',
}

watch(() => route.params.id, async (id, _, cleanup) => {
  let current = true
  cleanup(() => { current = false })
  record.value = null
  verification.value = null
  transactionHash.value = null
  deployment.value = null
  loading.value = false
  error.value = ''
  copyMessage.value = ''
  if (typeof id !== 'string' || !/^0x[\da-f]{64}$/i.test(id)) {
    error.value = 'ID zapisa nije valjan.'
    return
  }
  loading.value = true
  try {
    const generationId = id.toLowerCase()
    const result = await proofApi<{ record: ProofRecord; transactionHash: string | null; deployment: ProofDeployment }>('generations/' + generationId)
    if (!current) return
    record.value = result.record
    deployment.value = result.deployment
    const checked = await proofApi<Verification>('verifications', { generationId, record: result.record })
    if (!current) return
    if (checked.deployment.chainId !== result.deployment.chainId || checked.deployment.registry !== result.deployment.registry) {
      error.value = 'Mreža za provjeru se promijenila. Osvježi prikaz.'
      return
    }
    verification.value = checked
    transactionHash.value = checked.result === 'original' ? result.transactionHash : null
  } catch (cause) {
    if (current) error.value = cause instanceof Error ? cause.message : 'Provjera nije dostupna.'
  } finally {
    if (current) loading.value = false
  }
}, { immediate: true })

async function copy() {
  try {
    await navigator.clipboard.writeText(window.location.href)
    copyMessage.value = 'Lokalna poveznica je kopirana.'
  } catch {
    copyMessage.value = 'Kopiraj poveznicu iz adresne trake preglednika.'
  }
}
</script>

<template>
  <div class="page-shell py-8 sm:py-12">
    <div class="mx-auto max-w-3xl space-y-5">
      <h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">ProofNews dokaz</h1>
      <p v-if="loading" role="status">Učitavam zapis i provjeravam dokaz na mreži…</p>
      <p v-if="error" role="alert" class="alert alert-error alert-soft">{{ error }}</p>
      <div
        v-if="verification" role="status" class="alert alert-soft"
        :class="verification.result === 'original' ? 'alert-success' : 'alert-warning'"
      >
        <span>{{ labels[verification.result] }}</span>
      </div>

      <template v-if="record">
        <ProofContent :record="record" />
        <details v-if="verification?.proof && deployment" class="rounded-box border border-base-300 bg-base-100 p-5">
          <summary class="cursor-pointer font-semibold">Detalji dokaza</summary>
          <dl class="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt class="font-semibold">Mreža</dt><dd>{{ networkName }} · {{ deployment.chainId }}</dd></div>
            <div><dt class="font-semibold">Vrijeme upisa</dt><dd>{{ date.format(verification.proof.registeredAt * 1000) }}</dd></div>
            <div><dt class="font-semibold">Autor</dt><dd class="break-all font-mono">{{ verification.proof.creator }}</dd></div>
            <div><dt class="font-semibold">Potpisnik</dt><dd class="break-all font-mono">{{ verification.proof.attestor }}</dd></div>
            <div class="sm:col-span-2"><dt class="font-semibold">Hash zapisa na lancu</dt><dd class="break-all font-mono">{{ verification.proof.contentHash }}</dd></div>
            <div class="sm:col-span-2"><dt class="font-semibold">ID generacije</dt><dd class="break-all font-mono">{{ record.generationId }}</dd></div>
            <div v-if="!onSepolia" class="sm:col-span-2"><dt class="font-semibold">Registar</dt><dd class="break-all font-mono">{{ deployment.registry }}</dd></div>
          </dl>
          <div v-if="onSepolia" class="mt-4 flex flex-wrap gap-3 text-sm">
            <a v-if="transactionHash" :href="'https://sepolia.etherscan.io/tx/' + transactionHash" class="link" target="_blank" rel="noopener noreferrer">Transakcija</a>
            <a :href="'https://sepolia.etherscan.io/address/' + deployment.registry" class="link" target="_blank" rel="noopener noreferrer">Registar</a>
            <a :href="'https://repo.sourcify.dev/11155111/' + deployment.token" class="link" target="_blank" rel="noopener noreferrer">Verificirani token</a>
          </div>
        </details>
        <div class="flex flex-wrap gap-3">
          <button type="button" class="btn btn-outline" @click="copy">Kopiraj lokalnu poveznicu</button>
          <RouterLink v-if="onSepolia && verification?.result === 'not_found'" :to="{ name: 'new-record', query: { id: record.generationId } }" class="btn btn-primary">Nastavi registraciju</RouterLink>
        </div>
        <p v-if="copyMessage" role="status">{{ copyMessage }}</p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWalletStore } from '@/stores/wallet'
import { useOpenRouterKeys } from '@/stores/openRouterKeys'
import { isSepoliaDeployment, ProofApiError, proofApi, type Generation, type Preview, type ProofDeployment } from '@/services/proofNews'
import ProofContent from '@/components/ProofContent.vue'

const wallet = useWalletStore()
const keys = useOpenRouterKeys()
const router = useRouter()
const route = useRoute()
const apiKey = ref('')
const selectedKey = ref('')
const sources = ref('')
const prompt = ref('')
const generation = ref<Generation | null>(null)
const error = ref('')
const phase = ref<'idle' | 'loading' | 'generating' | 'estimating' | 'wallet' | 'confirming'>('idle')
const fee = ref('')
const transactionHash = ref('')
const transactionNonce = ref<number | null>(null)
const registered = ref(false)
const trackingTimedOut = ref(false)
const heading = ref<HTMLElement>()
const errorBox = ref<HTMLElement>()
const promptField = ref<HTMLTextAreaElement>()
const promptError = ref('')
let requestId = ''
let lastInput = ''
const busy = computed(() => phase.value !== 'idle')
const onSepolia = computed(() => isSepoliaDeployment(generation.value?.deployment ?? null))
const sameWallet = computed(() => onSepolia.value && wallet.isSepolia && generation.value?.record.creator === wallet.address?.toLowerCase())

async function showError(cause: unknown) {
  error.value = cause instanceof Error ? cause.message : 'Radnja nije uspjela.'
  await nextTick()
  errorBox.value?.focus()
}

async function connectSepolia() {
  if (wallet.networkKey !== 'sepolia') await wallet.selectNetwork('sepolia')
  if (!wallet.connected) await wallet.connect()
  else if (!wallet.isSepolia) await wallet.switchNetwork()
}

async function generate() {
  if (busy.value || !wallet.address || !wallet.isSepolia) return
  if ([...prompt.value].length > 10000) {
    promptError.value = 'Prompt može imati najviše 10.000 Unicode znakova.'
    await nextTick()
    promptField.value?.focus()
    return
  }
  let key: string | undefined
  try {
    key = selectedKey.value ? keys.getKey(selectedKey.value) : apiKey.value.trim()
  } catch (cause) {
    await showError(cause)
    return
  }
  if (!key) {
    await showError(new Error('Unesi OpenRouter API ključ ili odaberi spremljeni ključ.'))
    return
  }
  const sourceUrls = sources.value.split('\n').map((url) => url.trim()).filter(Boolean)
  const input = JSON.stringify([wallet.address, sourceUrls, prompt.value])
  if (input !== lastInput || !requestId) {
    requestId = crypto.randomUUID()
    lastInput = input
  }
  error.value = ''
  phase.value = 'generating'
  apiKey.value = ''
  try {
    if (!isSepoliaDeployment(await proofApi<ProofDeployment>('deployment'))) {
      await showError(new Error('Pokreni mini API na Sepoliji.'))
      return
    }
    generation.value = await proofApi<Generation>('generations', {
      creator: wallet.address, requestId, sourceUrls, prompt: prompt.value, apiKey: key,
    })
    await nextTick()
    heading.value?.focus()
  } catch (cause) {
    if (cause instanceof ProofApiError && cause.status !== 202 && cause.status !== 0) requestId = ''
    await showError(cause)
  } finally {
    phase.value = 'idle'
  }
}

async function prepareRegistration() {
  const current = generation.value
  if (!current) return false
  const preview = await proofApi<Preview>('generations/' + current.record.generationId + '/prepare', { record: current.record })
  if (!isSepoliaDeployment(preview.deployment)) throw new Error('Pokreni mini API na Sepoliji.')
  generation.value = preview
  transactionHash.value = preview.transactionHash ?? ''
  transactionNonce.value = preview.transactionNonce ?? null
  registered.value = preview.registered
  return !preview.registered && !transactionHash.value
}

async function estimateFee() {
  if (!generation.value || busy.value || !sameWallet.value || registered.value) return
  phase.value = 'estimating'
  error.value = ''
  try {
    if (await prepareRegistration()) fee.value = await wallet.proofTransaction(generation.value.attestation, false)
  } catch (cause) {
    await showError(cause)
  } finally {
    phase.value = 'idle'
  }
}

async function confirmSubmission(stopTracking = false) {
  if (!generation.value) return
  phase.value = 'confirming'
  const id = generation.value.record.generationId
  for (let attempt = 0; attempt < (stopTracking ? 1 : 20); attempt++) {
    try {
      const confirmed = await proofApi<{ transactionHash: string | null }>('generations/' + id + '/registration', {
        transactionHash: transactionHash.value, transactionNonce: transactionNonce.value, stopTracking,
      })
      transactionHash.value = confirmed.transactionHash ?? ''
      trackingTimedOut.value = false
      registered.value = true
      void wallet.refresh()
      return
    } catch (cause) {
      if (!(cause instanceof ProofApiError) || cause.status !== 202) {
        if (cause instanceof ProofApiError && cause.status === 409) {
          transactionHash.value = ''
          transactionNonce.value = null
          trackingTimedOut.value = false
        }
        throw cause
      }
      if (!stopTracking) await new Promise((resolve) => setTimeout(resolve, 3000))
    }
  }
  trackingTimedOut.value = true
  throw new Error('Transakcija još čeka potvrdu. Ponovno provjeri status.')
}

async function register(stopTracking = false) {
  if (!generation.value || busy.value || registered.value) return
  error.value = ''
  try {
    if (!transactionHash.value && sameWallet.value) {
      phase.value = 'wallet'
      if (await prepareRegistration()) {
        const sent = await wallet.proofTransaction(generation.value.attestation, true)
        transactionHash.value = sent.hash
        transactionNonce.value = sent.nonce
      }
    }
    if (!registered.value && transactionHash.value) await confirmSubmission(stopTracking)
  } catch (cause) {
    await showError(cause)
  } finally {
    phase.value = 'idle'
  }
}

function reset() {
  generation.value = null
  requestId = ''
  fee.value = ''
  error.value = ''
  transactionHash.value = ''
  transactionNonce.value = null
  trackingTimedOut.value = false
  registered.value = false
  if (route.query.id) void router.replace({ name: 'new-record' })
  void nextTick(() => heading.value?.focus())
}

onMounted(async () => {
  const id = route.query.id
  if (typeof id !== 'string' || !/^0x[\da-f]{64}$/i.test(id)) return
  phase.value = 'loading'
  try {
    const saved = await proofApi<Preview>('generations/' + id + '?preview=1')
    generation.value = saved
    transactionHash.value = saved.transactionHash ?? ''
    transactionNonce.value = saved.transactionNonce ?? null
    registered.value = saved.registered
  } catch (cause) {
    await showError(cause)
  } finally {
    phase.value = 'idle'
  }
})
watch(() => [wallet.address, wallet.isSepolia], () => { fee.value = '' })
watch(() => keys.names, (names) => {
  if (!names.includes(selectedKey.value)) selectedKey.value = ''
})
</script>

<template>
  <div class="page-shell py-8 sm:py-12">
    <div class="mx-auto max-w-3xl space-y-5">
      <RouterLink to="/" class="link text-sm">Početna</RouterLink>
      <h1 ref="heading" tabindex="-1" class="text-3xl font-semibold tracking-tight sm:text-4xl">
        {{ generation ? 'Pregled zapisa' : 'Novi zapis' }}
      </h1>

      <div v-if="error" ref="errorBox" tabindex="-1" role="alert" class="alert alert-error alert-soft">{{ error }}</div>
      <div v-if="!wallet.isSepolia && !transactionHash" class="alert alert-info alert-soft sm:alert-horizontal">
        <span>{{ wallet.error || 'Poveži wallet na Sepoliju.' }}</span>
        <button type="button" class="btn" :disabled="wallet.connecting" @click="connectSepolia">
          {{ wallet.connected ? 'Odaberi Sepoliju' : 'Poveži wallet' }}
        </button>
      </div>

      <form
        v-if="!generation" action="/api/generations" method="post" autocomplete="off"
        class="card card-border bg-base-100" :aria-busy="busy" @submit.prevent="generate"
      >
        <fieldset class="card-body gap-5" :disabled="busy">
          <legend class="sr-only">Podaci za generiranje</legend>
          <div class="grid gap-2">
            <template v-if="keys.names.length">
              <label for="saved-openrouter-key" class="font-semibold">OpenRouter API ključ</label>
              <select id="saved-openrouter-key" v-model="selectedKey" class="select w-full" aria-describedby="key-help" @change="apiKey = ''">
                <option value="">Unesi ključ ručno</option>
                <option v-for="name in keys.names" :key="name" :value="name">{{ name }}</option>
              </select>
            </template>
            <template v-if="!selectedKey">
              <label for="openrouter-key" class="font-semibold">{{ keys.names.length ? 'Ručni unos ključa' : 'OpenRouter API ključ' }}</label>
              <input id="openrouter-key" v-model="apiKey" name="apiKey" type="password" class="input w-full" autocomplete="off" spellcheck="false" aria-describedby="key-help" required>
            </template>
            <p id="key-help" class="text-sm text-base-content/75">
              Model odabire OpenRouter Free.
              <RouterLink v-if="!keys.names.length" to="/postavke" class="link">
                {{ keys.hasVault && !keys.unlocked ? 'Otključaj spremljene ključeve' : 'Postavke ključeva' }}
              </RouterLink>
            </p>
          </div>
          <div class="grid gap-2">
            <label for="source-urls" class="font-semibold">Poveznice izvora</label>
            <textarea id="source-urls" v-model="sources" name="sourceUrls" class="textarea w-full" rows="3" maxlength="6200" spellcheck="false" aria-describedby="sources-help" required />
            <p id="sources-help" class="text-sm text-base-content/75">Unesi 1–3 javne HTTPS poveznice, svaku u svoj red.</p>
          </div>
          <div class="grid gap-2">
            <label for="summary-prompt" class="font-semibold">Prompt</label>
            <textarea
              id="summary-prompt" ref="promptField" v-model="prompt" name="prompt" class="textarea w-full" rows="4" required
              :aria-invalid="!!promptError" :aria-describedby="promptError ? 'prompt-help prompt-error' : 'prompt-help'" @input="promptError = ''"
            />
            <p id="prompt-help" class="text-sm text-base-content/75">Najviše 10.000 znakova. Sažetak, prompt i tekstovi izvora ulaze u zapis za dijeljenje.</p>
            <p v-if="promptError" id="prompt-error" role="alert" class="text-error">{{ promptError }}</p>
          </div>
          <div>
            <button type="submit" class="btn btn-primary" :disabled="!wallet.isSepolia">
              {{ phase === 'generating' ? 'Generiram sažetak…' : 'Generiraj sažetak' }}
            </button>
          </div>
        </fieldset>
      </form>

      <template v-else>
        <ProofContent :record="generation.record" />
        <div class="card card-border bg-base-100">
          <div class="card-body">
            <p v-if="registered" role="status" class="font-semibold text-success">Registracija je potvrđena. Izdano je 1 PNP.</p>
            <template v-else>
              <p v-if="onSepolia">Plaćaš samo mrežni gas u Sepolia ETH-u.</p>
              <p v-else>Lokalni dokaz registrira se na Hardhat čvoru.</p>
              <p v-if="fee" class="text-sm">Procjena gasa do {{ fee }} ETH</p>
              <p v-if="transactionHash && onSepolia" role="status" class="text-sm">Transakcija je poslana. <a class="link" :href="'https://sepolia.etherscan.io/tx/' + transactionHash" target="_blank" rel="noopener noreferrer">Prati potvrdu na Etherscanu</a>.</p>
              <p v-else-if="onSepolia && !sameWallet" class="text-sm text-warning">Za registraciju odaberi račun koji je generirao ovaj zapis.</p>
            </template>
            <p v-if="busy" role="status" class="mt-2">
              {{ phase === 'wallet' ? 'Potvrdi transakciju u walletu…' : phase === 'confirming' ? 'Čekam potvrdu na Sepoliji…' : 'Procjenjujem gas…' }}
            </p>
            <div class="card-actions mt-2">
              <button v-if="registered" type="button" class="btn btn-primary" @click="router.push('/dokaz/' + generation.record.generationId)">Otvori javni dokaz</button>
              <button v-else-if="onSepolia" type="button" class="btn btn-primary" :disabled="busy || (!sameWallet && !transactionHash)" @click="register()">
                {{ transactionHash ? 'Provjeri potvrdu' : 'Registriraj dokaz' }}
              </button>
              <button v-if="onSepolia && trackingTimedOut && transactionHash && !registered" type="button" class="btn btn-outline" :disabled="busy" @click="register(true)">Provjeri i prekini praćenje</button>
              <button v-if="sameWallet && !registered && !transactionHash" type="button" class="btn btn-outline" :disabled="busy" @click="estimateFee">Procijeni gas</button>
              <button type="button" class="btn btn-ghost" :disabled="busy" @click="reset">Novi zapis</button>
            </div>
          </div>
        </div>
      </template>
      <p v-if="phase === 'generating'" role="status" class="text-sm">Dohvaćam izvore i čekam OpenRouter…</p>
      <p v-if="phase === 'loading'" role="status" class="text-sm">Učitavam spremljeni zapis…</p>
    </div>
  </div>
</template>

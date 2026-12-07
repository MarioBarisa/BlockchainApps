<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useOpenRouterKeys } from '@/stores/openRouterKeys'

const keys = useOpenRouterKeys()
const password = ref('')
const confirmation = ref('')
const name = ref('')
const apiKey = ref('')
const busy = ref(false)
const error = ref('')
const status = ref('')
const passwordField = ref<HTMLInputElement>()
const nameField = ref<HTMLInputElement>()
const passwordMode = ref<'change' | 'reset' | null>(null)
const currentPassword = ref('')
const newPassword = ref('')
const repeatPassword = ref('')
const resetConfirmed = ref(false)
const currentPasswordField = ref<HTMLInputElement>()
const newPasswordField = ref<HTMLInputElement>()
const passwordActions = ref<HTMLElement>()
const passwordError = ref('')
const passwordStatus = ref('')

watch(() => keys.unlocked, (unlocked) => {
  if (!unlocked) apiKey.value = ''
})

async function run(action: () => Promise<void>, message: string, changingPassword = false) {
  if (busy.value) return false
  busy.value = true
  const actionError = changingPassword ? passwordError : error
  const actionStatus = changingPassword ? passwordStatus : status
  actionError.value = ''
  actionStatus.value = ''
  try {
    await action()
    actionStatus.value = message
    return true
  } catch (cause) {
    actionError.value = cause instanceof Error ? cause.message : 'Radnja nije uspjela.'
    return false
  } finally {
    busy.value = false
  }
}

async function openVault() {
  const entered = password.value
  const creating = !keys.hasVault
  if (creating && entered !== confirmation.value) {
    status.value = ''
    error.value = 'Lozinke se ne podudaraju.'
    return
  }
  password.value = ''
  confirmation.value = ''
  const opened = await run(() => creating ? keys.createVault(entered) : keys.unlock(entered), 'Pohrana je otključana.')
  await nextTick()
  if (opened) nameField.value?.focus()
  else passwordField.value?.focus()
}

async function saveKey() {
  const value = apiKey.value
  apiKey.value = ''
  if (await run(() => keys.save(name.value, value), 'Ključ je spremljen.')) name.value = ''
}

async function lockVault() {
  keys.lock()
  name.value = ''
  apiKey.value = ''
  error.value = ''
  status.value = 'Pohrana je zaključana.'
  await nextTick()
  passwordField.value?.focus()
}

async function showPasswordForm(mode: typeof passwordMode.value) {
  passwordMode.value = mode
  currentPassword.value = ''
  newPassword.value = ''
  repeatPassword.value = ''
  resetConfirmed.value = false
  passwordError.value = ''
  passwordStatus.value = ''
  await nextTick()
  if (mode === 'change') currentPasswordField.value?.focus()
  else if (mode === 'reset') newPasswordField.value?.focus()
  else passwordActions.value?.focus()
}

async function updatePassword() {
  const mode = passwordMode.value
  if (!mode || busy.value || (mode === 'reset' && !resetConfirmed.value)) return
  if (newPassword.value !== repeatPassword.value) {
    passwordError.value = 'Nove lozinke se ne podudaraju.'
    return
  }

  const current = currentPassword.value
  const next = newPassword.value
  currentPassword.value = ''
  newPassword.value = ''
  repeatPassword.value = ''
  resetConfirmed.value = false

  const changed = await run(
    () => mode === 'change' ? keys.changePassword(current, next) : keys.resetVault(next),
    mode === 'change' ? 'Lozinka je promijenjena. Spremljeni ključevi su sačuvani.' : 'Nova lozinka je postavljena. Pohrana ključeva je prazna.',
    true,
  )
  if (changed) {
    passwordMode.value = null
    password.value = ''
    confirmation.value = ''
    if (mode === 'reset') {
      name.value = ''
      apiKey.value = ''
    }
  }
  await nextTick()
  if (changed) passwordActions.value?.focus()
  else if (mode === 'change') currentPasswordField.value?.focus()
  else newPasswordField.value?.focus()
}
</script>

<template>
  <div class="page-shell py-8 sm:py-12">
    <div class="mx-auto max-w-3xl space-y-5">
      <h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">Postavke</h1>
      <section class="card card-border bg-base-100" aria-labelledby="keys-heading">
        <div class="card-body gap-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 id="keys-heading" class="card-title">OpenRouter API ključevi</h2>
            <button v-if="keys.unlocked" type="button" class="btn btn-sm" :disabled="busy" @click="lockVault">
              Zaključaj pohranu
            </button>
          </div>
          <p>Ključevi se šifriraju i spremaju u ovom pregledniku. Nakon osvježavanja pohranu otključavaš svojom lozinkom.</p>
          <p v-if="error" role="alert" class="alert alert-error alert-soft">{{ error }}</p>
          <p v-if="status" role="status" class="text-sm">{{ status }}</p>

          <p v-if="!keys.storageAvailable" class="alert alert-info alert-soft">
            Ovaj preglednik trenutačno ne podržava šifriranu pohranu. Ključ možeš ručno unijeti na Novom zapisu.
          </p>

          <form v-else-if="!keys.unlocked" method="post" autocomplete="off" @submit.prevent="openVault">
            <fieldset class="grid gap-3" :disabled="busy">
              <legend class="sr-only">{{ keys.hasVault ? 'Otključavanje pohrane' : 'Postavljanje lozinke' }}</legend>
              <div class="grid gap-1">
                <label for="vault-password" class="font-semibold">{{ keys.hasVault ? 'Lozinka pohrane' : 'Nova lozinka pohrane' }}</label>
                <input
                  id="vault-password" ref="passwordField" v-model="password" type="password" class="input w-full" required
                  :minlength="keys.hasVault ? undefined : 12" :autocomplete="keys.hasVault ? 'current-password' : 'new-password'"
                  :aria-describedby="keys.hasVault ? undefined : 'vault-password-help'"
                >
                <p v-if="!keys.hasVault" id="vault-password-help" class="text-sm text-base-content/75">Upotrijebi najmanje 12 znakova.</p>
              </div>
              <div v-if="!keys.hasVault" class="grid gap-1">
                <label for="vault-confirmation" class="font-semibold">Ponovi lozinku</label>
                <input id="vault-confirmation" v-model="confirmation" type="password" class="input w-full" autocomplete="new-password" required>
              </div>
              <button type="submit" class="btn btn-primary justify-self-start">{{ keys.hasVault ? 'Otključaj pohranu' : 'Stvori pohranu' }}</button>
            </fieldset>
          </form>

          <template v-else>
            <ul v-if="keys.names.length" class="divide-y divide-base-300 rounded-box border border-base-300">
              <li v-for="entry in keys.names" :key="entry" class="flex items-center justify-between gap-3 p-3">
                <span class="min-w-0 wrap-anywhere">{{ entry }}</span>
                <button
                  type="button" class="btn btn-sm" :aria-label="`Ukloni ključ ${entry}`" :disabled="busy"
                  @click="run(() => keys.remove(entry), 'Ključ je uklonjen.')"
                >
                  Ukloni
                </button>
              </li>
            </ul>
            <form method="post" autocomplete="off" @submit.prevent="saveKey">
              <fieldset class="grid gap-3" :disabled="busy">
                <legend class="sr-only">Dodaj novi ključ</legend>
                <div class="grid gap-1">
                  <label for="key-name" class="font-semibold">Naziv ključa</label>
                  <input id="key-name" ref="nameField" v-model="name" class="input w-full" maxlength="60" placeholder="Npr. Dev key" required>
                </div>
                <div class="grid gap-1">
                  <label for="key-value" class="font-semibold">OpenRouter API ključ</label>
                  <input
                    id="key-value" v-model="apiKey" class="input w-full" type="password" autocomplete="off"
                    autocapitalize="off" spellcheck="false" maxlength="186" required
                  >
                </div>
                <div class="flex flex-wrap items-center gap-3">
                  <button type="submit" class="btn btn-primary">Spremi ključ</button>
                  <RouterLink to="/novi" class="link">Novi zapis</RouterLink>
                </div>
              </fieldset>
            </form>
          </template>
        </div>
      </section>

      <section v-if="keys.storageAvailable && keys.hasVault" class="card card-border bg-base-100" aria-labelledby="password-heading">
        <div class="card-body gap-4">
          <h2 id="password-heading" ref="passwordActions" tabindex="-1" class="card-title">Lozinka pohrane</h2>
          <p v-if="passwordError" role="alert" class="alert alert-error alert-soft">{{ passwordError }}</p>
          <p v-if="passwordStatus" role="status" class="text-sm">{{ passwordStatus }}</p>
          <div v-if="!passwordMode" class="flex flex-wrap gap-2">
            <button type="button" class="btn" :disabled="busy" @click="showPasswordForm('change')">Promijeni lozinku</button>
            <button type="button" class="btn btn-ghost" :disabled="busy" @click="showPasswordForm('reset')">Zaboravljena lozinka</button>
          </div>

          <form v-else method="post" autocomplete="off" @submit.prevent="updatePassword">
            <fieldset class="grid gap-3" :disabled="busy">
              <legend class="sr-only">{{ passwordMode === 'change' ? 'Promjena lozinke' : 'Reset lozinke' }}</legend>
              <p v-if="passwordMode === 'reset'" id="vault-reset-help" class="alert alert-warning alert-soft">
                Reset trajno briše sve OpenRouter ključeve spremljene u ovom pregledniku.
              </p>
              <div v-if="passwordMode === 'change'" class="grid gap-1">
                <label for="current-vault-password" class="font-semibold">Trenutna lozinka</label>
                <input id="current-vault-password" ref="currentPasswordField" v-model="currentPassword" class="input w-full" type="password" autocomplete="current-password" required>
              </div>
              <div class="grid gap-1">
                <label for="new-vault-password" class="font-semibold">Nova lozinka</label>
                <input
                  id="new-vault-password" ref="newPasswordField" v-model="newPassword" class="input w-full"
                  type="password" autocomplete="new-password" minlength="12" aria-describedby="new-vault-password-help" required
                >
                <p id="new-vault-password-help" class="text-sm text-base-content/75">Upotrijebi najmanje 12 znakova.</p>
              </div>
              <div class="grid gap-1">
                <label for="repeat-vault-password" class="font-semibold">Ponovi novu lozinku</label>
                <input id="repeat-vault-password" v-model="repeatPassword" class="input w-full" type="password" autocomplete="new-password" required>
              </div>
              <label v-if="passwordMode === 'reset'" class="flex items-center gap-2">
                <input v-model="resetConfirmed" type="checkbox" class="checkbox checkbox-sm" aria-describedby="vault-reset-help" required>
                Potvrđujem brisanje spremljenih ključeva.
              </label>
              <div class="flex flex-wrap gap-2">
                <button v-if="passwordMode === 'change'" type="submit" class="btn btn-primary">Spremi novu lozinku</button>
                <button v-else type="submit" class="btn btn-error">Obriši ključeve i postavi novu lozinku</button>
                <button type="button" class="btn btn-ghost" @click="showPasswordForm(null)">Odustani</button>
              </div>
            </fieldset>
          </form>
        </div>
      </section>
    </div>
  </div>
</template>
